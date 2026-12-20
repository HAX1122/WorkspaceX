import crypto from 'node:crypto';

/**
 * Official Ed25519 SPKI Public Key for WorkspaceX 2.0 Extra-Slot License Verification.
 * The matching private signing key lives exclusively on Hatem Alharbi's server (hatm.site).
 * Verification runs 100% offline with zero network dependency.
 */
export const WORKSPACEX_LICENSE_PUBLIC_KEY_B64 =
  'MCowBQYDK2VwAyEA11o4r0qDggMha2DWk2mceJ+B7P+cabxEn42s3ARffTM=';

export const DISCORD_PURCHASE_URL = 'https://www.hatm.site/projects/workspacex#upgrade';

export interface VerifiedLicensePayload {
  valid: boolean;
  keyId?: string;
  slots?: number;
  codePreview?: string;
  normalizedCode?: string;
  error?: string;
}

/**
 * Verify a WorkspaceX extra-workspace license key offline using Ed25519.
 * Format: WSX2-<SLOTS_2DIGIT>-<KEY_ID_6HEX>-<BASE64URL_ED25519_SIG>
 */
export function verifyWorkspaceXLicenseCode(
  rawInput: string,
  publicKeySpkiB64 = WORKSPACEX_LICENSE_PUBLIC_KEY_B64
): VerifiedLicensePayload {
  const cleaned = (rawInput || '').replace(/\s+/g, '').trim();
  if (!cleaned) {
    return { valid: false, error: 'EMPTY_CODE' };
  }

  const firstDash = cleaned.indexOf('-');
  const secondDash = firstDash >= 0 ? cleaned.indexOf('-', firstDash + 1) : -1;
  const thirdDash = secondDash >= 0 ? cleaned.indexOf('-', secondDash + 1) : -1;
  if (firstDash < 0 || secondDash < 0 || thirdDash < 0) {
    return { valid: false, error: 'INVALID_FORMAT' };
  }

  const prefix = cleaned.slice(0, firstDash).toUpperCase();
  const slotsPart = cleaned.slice(firstDash + 1, secondDash);
  const keyId = cleaned.slice(secondDash + 1, thirdDash).toUpperCase();
  const sigPart = cleaned.slice(thirdDash + 1);

  if (prefix !== 'WSX2' || !/^\d{2}$/.test(slotsPart) || !/^[0-9A-F]{6}$/.test(keyId) || !sigPart) {
    return { valid: false, error: 'INVALID_FORMAT' };
  }

  const slots = Number.parseInt(slotsPart, 10);
  if (!Number.isFinite(slots) || slots < 1 || slots > 99) {
    return { valid: false, error: 'INVALID_SLOTS' };
  }

  try {
    const sigBuf = Buffer.from(sigPart, 'base64url');
    if (sigBuf.length !== 64) {
      return { valid: false, error: 'INVALID_SIGNATURE' };
    }
    const pubKey = crypto.createPublicKey({
      key: Buffer.from(publicKeySpkiB64, 'base64'),
      format: 'der',
      type: 'spki',
    });
    const payload = Buffer.from(`WSX2:${slotsPart}:${keyId}`, 'utf8');
    const verified = crypto.verify(null, payload, pubKey, sigBuf);
    if (!verified) {
      return { valid: false, error: 'INVALID_SIGNATURE' };
    }
    const normalizedCode = `WSX2-${slotsPart}-${keyId}-${sigPart}`;
    return {
      valid: true,
      keyId,
      slots,
      codePreview: `WSX2-${slotsPart}-${keyId}-••••`,
      normalizedCode,
    };
  } catch {
    return { valid: false, error: 'INVALID_SIGNATURE' };
  }
}

/**
 * Helper used in tests (and mirrors the signing algorithm on hatm.site admin generator).
 */
export function signWorkspaceXLicenseCode(
  slots: number,
  privateKeyPkcs8B64: string,
  customKeyId?: string
): { code: string; keyId: string; slots: number } {
  const clamped = Math.max(1, Math.min(99, Math.round(slots)));
  const slotsPart = String(clamped).padStart(2, '0');
  const keyId = (customKeyId || crypto.randomBytes(3).toString('hex')).toUpperCase().slice(0, 6);
  const privKey = crypto.createPrivateKey({
    key: Buffer.from(privateKeyPkcs8B64, 'base64'),
    format: 'der',
    type: 'pkcs8',
  });
  const payload = Buffer.from(`WSX2:${slotsPart}:${keyId}`, 'utf8');
  const sig = crypto.sign(null, payload, privKey).toString('base64url');
  return {
    code: `WSX2-${slotsPart}-${keyId}-${sig}`,
    keyId,
    slots: clamped,
  };
}

import React, { useState } from 'react';
import { Check, CheckCircle2, Copy, ExternalLink, KeyRound, Layers, Sparkles } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { getApi, hasElectronBridge } from '@/lib/ipc';
import { Badge, Button, Modal } from './ui';

export function UpgradeLicenseModal() {
  const {
    licenseStatus,
    upgradeModalOpen,
    closeUpgradeModal,
    redeemLicenseCode,
    isRtl,
  } = useApp();

  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedDiscord, setCopiedDiscord] = useState(false);

  const copyDiscord = () => {
    void navigator.clipboard.writeText('h29');
    setCopiedDiscord(true);
    setTimeout(() => setCopiedDiscord(false), 2200);
  };

  const openPurchaseLink = () => {
    if (hasElectronBridge()) {
      void getApi().openExternal(licenseStatus.discordPurchaseUrl);
    }
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await redeemLicenseCode(code.trim());
      if (res.ok) {
        setCode('');
        setSuccessMsg(
          isRtl
            ? `تم التفعيل بنجاح! تمت إضافة +${res.slots} مساحة عمل لحسابك.`
            : `Activated! Added +${res.slots} workspace slot(s) to your installation.`
        );
      } else {
        const mapError = (err?: string) => {
          if (err === 'ALREADY_REDEEMED') {
            return isRtl ? 'تم استخدام هذا الكود مسبقًا على جهازك.' : 'This activation code was already redeemed.';
          }
          if (err === 'INVALID_FORMAT' || err === 'EMPTY_CODE') {
            return isRtl
              ? 'صيغة الكود غير صحيحة. تأكد من نسخه كاملًا (يبدأ بـ WSX2-).'
              : 'Invalid code format. Make sure you pasted the full WSX2-... key.';
          }
          return isRtl
            ? 'تعذر التحقق من الكود. تأكد من صحة الكود وحاول مجددًا.'
            : 'Could not verify this code. Please double-check and try again.';
        };
        setErrorMsg(mapError(res.error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const pct = Math.min(100, Math.round((licenseStatus.usedWorkspaces / Math.max(1, licenseStatus.totalLimit)) * 100));

  return (
    <Modal
      open={upgradeModalOpen}
      onClose={() => {
        setErrorMsg(null);
        setSuccessMsg(null);
        closeUpgradeModal();
      }}
      title={isRtl ? 'إدارة مساحات العمل والتفعيل' : 'Workspace Slots & Activation'}
    >
      <div className="space-y-5">
        {/* Quota Summary Card */}
        <div className="p-4 rounded-2xl bg-[var(--bg-inset)] border border-[var(--border-default)] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[var(--bg-active)] border border-[var(--border-strong)] flex items-center justify-center">
                <Layers className="w-4 h-4 text-[var(--text-primary)]" />
              </div>
              <div>
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  {isRtl ? 'مساحات العمل المتاحة' : 'Available Workspace Slots'}
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  {isRtl
                    ? `النسخة المجانية تشمل ${licenseStatus.freeLimit} مساحات عمل${licenseStatus.extraSlots > 0 ? ` (+${licenseStatus.extraSlots} إضافية)` : ''}`
                    : `Free edition includes ${licenseStatus.freeLimit} workspaces${licenseStatus.extraSlots > 0 ? ` (+${licenseStatus.extraSlots} unlocked)` : ''}`}
                </div>
              </div>
            </div>
            <Badge tone={licenseStatus.canCreateMore ? 'success' : 'warning'}>
              <span className="font-mono-tech">
                {licenseStatus.usedWorkspaces} / {licenseStatus.totalLimit}
              </span>
            </Badge>
          </div>

          <div className="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
            <div
              style={{ width: `${pct}%` }}
              className={`h-full transition-all duration-300 ${
                licenseStatus.canCreateMore ? 'bg-[var(--text-primary)]' : 'bg-[#F0B24A]'
              }`}
            />
          </div>
        </div>

        {/* Purchase via Discord Info */}
        <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
                <Sparkles className="w-4 h-4" />
                <span>{isRtl ? 'تحتاج مساحات عمل إضافية؟' : 'Need more workspaces?'}</span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {isRtl
                  ? `كل مساحة عمل إضافية بـ ${licenseStatus.pricePerSlotSar} ريال فقط (دفع لمرة واحدة — تعمل مدى الحياة بدون إنترنت). تواصل مع حاتم في الديسكورد على الحساب @h29 لاستلام كود التفعيل فورًا.`
                  : `Each extra workspace slot is ${licenseStatus.pricePerSlotSar} SAR (one-time payment, lifetime offline activation). Message Hatem on Discord (@h29) to receive your signed code instantly.`}
              </p>
            </div>
            <span className="shrink-0 font-mono-tech text-xs font-bold px-2.5 py-1 rounded-lg bg-[var(--brand-primary)] text-[var(--text-on-brand)]">
              {isRtl ? `${licenseStatus.pricePerSlotSar} ر.س` : `${licenseStatus.pricePerSlotSar} SAR`}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" className="flex-1" onClick={copyDiscord}>
              {copiedDiscord ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedDiscord
                ? isRtl
                  ? 'تم نسخ @h29!'
                  : 'Copied @h29!'
                : isRtl
                  ? 'نسخ حساب ديسكورد: @h29'
                  : 'Copy Discord: @h29'}
            </Button>
            <Button variant="secondary" onClick={openPurchaseLink}>
              <ExternalLink className="w-3.5 h-3.5" />
              hatm.site
            </Button>
          </div>
        </div>

        {/* Offline Activation Code Form */}
        <form onSubmit={(e) => void handleRedeem(e)} className="space-y-2.5">
          <label className="block text-xs font-semibold text-[var(--text-secondary)]">
            {isRtl ? 'لديك كود تفعيل؟ ألصقه هنا (يعمل دون إنترنت 100%):' : 'Have an activation code? Paste it below (100% offline):'}
          </label>
          <div className="flex gap-2">
            <input
              dir="ltr"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="WSX2-01-A9F4C2-..."
              className="wx-input flex-1 px-3 py-2 text-xs font-mono-tech"
            />
            <Button type="submit" disabled={submitting || !code.trim()}>
              <KeyRound className="w-3.5 h-3.5" />
              {submitting ? (isRtl ? 'جارٍ التحقق...' : 'Verifying...') : isRtl ? 'تفعيل' : 'Activate'}
            </Button>
          </div>

          {errorMsg && (
            <div className="text-xs text-[#F26D6D] bg-[#F26D6D]/10 border border-[#F26D6D]/25 rounded-xl px-3 py-2">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="text-xs text-[#3DD68C] bg-[#3DD68C]/10 border border-[#3DD68C]/25 rounded-xl px-3 py-2 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
        </form>

        {/* Redeemed Codes History */}
        {licenseStatus.redeemedKeys.length > 0 && (
          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
            <div className="text-[11px] font-semibold text-[var(--text-muted)]">
              {isRtl ? 'الأكواد المفعّلة على هذا الجهاز:' : 'Activated keys on this PC:'}
            </div>
            <div className="space-y-1.5 max-h-28 overflow-y-auto">
              {licenseStatus.redeemedKeys.map((k) => (
                <div
                  key={k.keyId}
                  className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-subtle)]"
                >
                  <span dir="ltr" className="font-mono-tech text-[var(--text-secondary)]">
                    {k.codePreview}
                  </span>
                  <span className="font-mono-tech text-[#3DD68C] font-semibold">
                    +{k.slots} {isRtl ? 'مساحة' : 'slot(s)'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

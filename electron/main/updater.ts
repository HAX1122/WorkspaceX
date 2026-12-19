import { UpdateCheckResult } from '../../shared/types';

export function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export async function checkForUpdates(currentVersion: string, githubRepo: string): Promise<UpdateCheckResult> {
  const checkedAt = new Date().toISOString();
  const cleanRepo = githubRepo.replace(/[^a-zA-Z0-9._/-]/g, '');
  const fallbackUrl = `https://github.com/${cleanRepo}/releases`;

  try {
    const res = await fetch(`https://api.github.com/repos/${cleanRepo}/releases/latest`, {
      headers: {
        'User-Agent': `WorkspaceX/${currentVersion}`,
        Accept: 'application/vnd.github+json',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return {
        currentVersion,
        latestVersion: currentVersion,
        hasUpdate: false,
        releaseUrl: fallbackUrl,
        releaseNotes: '',
        checkedAt,
        error: `GitHub returned HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      tag_name?: string;
      html_url?: string;
      body?: string;
    };

    const latestVersion = (data.tag_name || currentVersion).replace(/^v/i, '');
    const releaseUrl =
      data.html_url && data.html_url.startsWith('https://github.com/') ? data.html_url : fallbackUrl;

    return {
      currentVersion,
      latestVersion,
      hasUpdate: compareSemver(latestVersion, currentVersion) > 0,
      releaseUrl,
      releaseNotes: data.body || '',
      checkedAt,
    };
  } catch (err) {
    return {
      currentVersion,
      latestVersion: currentVersion,
      hasUpdate: false,
      releaseUrl: fallbackUrl,
      releaseNotes: '',
      checkedAt,
      error: (err as Error).message,
    };
  }
}

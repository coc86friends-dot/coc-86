export const APP_UPDATE_EVENT = 'coc86:app-update';
export const APP_UPDATE_STORAGE_KEY = 'coc86_pending_app_update';
export const APP_UPDATE_NOTIFIED_KEY = 'coc86_notified_app_update_id';

export const APP_UPDATE_MESSAGE_BN =
  'নতুন আপডেট হয়েছে। সাইড মেনু থেকে ক্যাশ ক্লিয়ার করুন';
export const APP_UPDATE_MESSAGE_EN =
  'A new update is available. Please clear cache from the side menu.';

export interface AppUpdateInfo {
  buildId: string;
  detectedAt: number;
}

export function getCurrentBuildId(): string {
  try {
    if (typeof __APP_BUILD_ID__ !== 'undefined' && __APP_BUILD_ID__) {
      return String(__APP_BUILD_ID__);
    }
  } catch {
    // fallback if unbundled
  }
  return 'dev';
}

export function readStoredAppUpdate(): AppUpdateInfo | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(APP_UPDATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppUpdateInfo>;
    if (!parsed || typeof parsed.buildId !== 'string' || !parsed.buildId) {
      return null;
    }
    const current = getCurrentBuildId();
    // If the running bundle now matches the previously pending build, clear stale flag
    if (parsed.buildId === current) {
      localStorage.removeItem(APP_UPDATE_STORAGE_KEY);
      return null;
    }
    return {
      buildId: parsed.buildId,
      detectedAt:
        typeof parsed.detectedAt === 'number' && parsed.detectedAt > 0
          ? parsed.detectedAt
          : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveStoredAppUpdate(info: AppUpdateInfo): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(APP_UPDATE_STORAGE_KEY, JSON.stringify(info));
  } catch {
    // ignore storage errors
  }
}

export function clearStoredAppUpdate(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(APP_UPDATE_STORAGE_KEY);
    localStorage.removeItem(APP_UPDATE_NOTIFIED_KEY);
  } catch {
    // ignore storage errors
  }
}

export function hasNotifiedUpdateBuild(buildId: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(APP_UPDATE_NOTIFIED_KEY) === buildId;
  } catch {
    return false;
  }
}

export function markNotifiedUpdateBuild(buildId: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(APP_UPDATE_NOTIFIED_KEY, buildId);
  } catch {
    // ignore storage errors
  }
}

export function dispatchAppUpdate(buildId?: string): AppUpdateInfo {
  const existing = readStoredAppUpdate();
  const nextBuildId = buildId && buildId !== getCurrentBuildId()
    ? buildId
    : existing?.buildId || `sw-${Date.now()}`;
  const info: AppUpdateInfo = {
    buildId: nextBuildId,
    detectedAt: existing?.buildId === nextBuildId ? existing.detectedAt : Date.now(),
  };
  saveStoredAppUpdate(info);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<AppUpdateInfo>(APP_UPDATE_EVENT, { detail: info }));
  }
  return info;
}

export async function checkServerVersion(): Promise<AppUpdateInfo | null> {
  if (typeof window === 'undefined' || !navigator.onLine) return readStoredAppUpdate();
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!res.ok) return readStoredAppUpdate();
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return readStoredAppUpdate();
    const data = (await res.json()) as { buildId?: string };
    const remoteBuildId = typeof data?.buildId === 'string' ? data.buildId.trim() : '';
    const currentBuildId = getCurrentBuildId();
    if (!remoteBuildId || remoteBuildId === currentBuildId) {
      return readStoredAppUpdate();
    }
    return dispatchAppUpdate(remoteBuildId);
  } catch {
    return readStoredAppUpdate();
  }
}

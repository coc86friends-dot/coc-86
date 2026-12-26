import { useEffect, useState } from 'react';
import { clearStoredAppUpdate } from '../utils/appUpdate';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __coc86DeferredPrompt?: BeforeInstallPromptEvent | null;
  }
}

const detectStandalone = (): boolean => {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
};

const detectIOS = (): boolean => {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  return (
    /iPhone|iPad|iPod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1)
  );
};

let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
let globalIsInstalled = false;
let globalListenersInitialized = false;
const pwaSubscribers = new Set<() => void>();

const notifySubscribers = () => {
  pwaSubscribers.forEach((cb) => cb());
};

export function initGlobalPWAInstallListener(): void {
  if (typeof window === 'undefined' || globalListenersInitialized) return;
  globalListenersInitialized = true;
  globalIsInstalled = detectStandalone();

  if (window.__coc86DeferredPrompt) {
    globalDeferredPrompt = window.__coc86DeferredPrompt;
  }

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    const promptEvent = e as BeforeInstallPromptEvent;
    globalDeferredPrompt = promptEvent;
    window.__coc86DeferredPrompt = promptEvent;
    notifySubscribers();
  });

  window.addEventListener('appinstalled', () => {
    globalIsInstalled = true;
    globalDeferredPrompt = null;
    window.__coc86DeferredPrompt = null;
    notifySubscribers();
  });

  const mediaQuery = window.matchMedia('(display-mode: standalone)');
  const handleDisplayModeChange = (e: MediaQueryListEvent) => {
    if (e.matches || detectStandalone()) {
      globalIsInstalled = true;
      globalDeferredPrompt = null;
      window.__coc86DeferredPrompt = null;
      notifySubscribers();
    }
  };
  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', handleDisplayModeChange);
  } else if (typeof mediaQuery.addListener === 'function') {
    mediaQuery.addListener(handleDisplayModeChange);
  }
}

// Register immediately on module load so beforeinstallprompt is captured before React mounts
initGlobalPWAInstallListener();

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => globalDeferredPrompt
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() =>
    globalIsInstalled || detectStandalone()
  );
  const [isIOS] = useState<boolean>(() => detectIOS());

  useEffect(() => {
    initGlobalPWAInstallListener();

    const syncState = () => {
      const standaloneNow = globalIsInstalled || detectStandalone();
      setIsInstalled(standaloneNow);
      setDeferredPrompt(standaloneNow ? null : globalDeferredPrompt);
    };

    syncState();
    pwaSubscribers.add(syncState);

    return () => {
      pwaSubscribers.delete(syncState);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    const promptEvent = globalDeferredPrompt || (typeof window !== 'undefined' ? window.__coc86DeferredPrompt || null : null);
    if (!promptEvent) return false;

    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      globalDeferredPrompt = null;
      if (typeof window !== 'undefined') {
        window.__coc86DeferredPrompt = null;
      }
      if (outcome === 'accepted') {
        globalIsInstalled = true;
        notifySubscribers();
        return true;
      }
      notifySubscribers();
      return false;
    } catch {
      globalDeferredPrompt = null;
      if (typeof window !== 'undefined') {
        window.__coc86DeferredPrompt = null;
      }
      notifySubscribers();
      return false;
    }
  };

  return {
    isInstallable: !isInstalled && !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export async function clearAppCacheAndReload(): Promise<void> {
  clearStoredAppUpdate();
  if ('caches' in window) {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
  }
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((reg) => reg.unregister()));
  }
  window.location.reload();
}

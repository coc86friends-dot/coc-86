/**
 * Safe PWA App Icon Badging & Service Worker System Notification helpers.
 * Never throws on unsupported browsers or restricted mobile WebViews.
 */

type BadgingNavigator = Navigator & {
  setAppBadge?: (contents?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

type ExtendedNotificationOptions = NotificationOptions & {
  vibrate?: number[];
  data?: { url?: string; action?: string };
};

export const PWA_NOTIFICATION_ICON = '/pwa-192x192.png';
export const DEFAULT_ALERT_VIBRATE = [200, 100, 200];

/**
 * Updates or clears the home-screen app icon badge count safely.
 */
export function syncAppBadge(unreadCount: number): void {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as BadgingNavigator;
  const safeCount = Number.isFinite(unreadCount) ? Math.max(0, Math.floor(unreadCount)) : 0;

  try {
    if (safeCount > 0) {
      if ('setAppBadge' in nav && typeof nav.setAppBadge === 'function') {
        void nav.setAppBadge(safeCount).catch(() => {
          // Ignore unsupported platform/permission rejections
        });
      }
    } else if ('clearAppBadge' in nav && typeof nav.clearAppBadge === 'function') {
      void nav.clearAppBadge().catch(() => {
        // Ignore unsupported platform/permission rejections
      });
    }
  } catch {
    // Never throw on browsers without Badging API support
  }
}

export interface SystemNotificationPayload {
  title: string;
  body: string;
  tag?: string;
  url?: string;
  vibrate?: number[];
  onFallbackClick?: () => void;
}

/**
 * Displays a notification in the device's system notification tray via the
 * active Service Worker registration (required on Android Chrome).
 */
export function showSystemNotification({
  title,
  body,
  tag = 'coc86-alert',
  url = '/',
  vibrate = DEFAULT_ALERT_VIBRATE,
  onFallbackClick,
}: SystemNotificationPayload): void {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return;
  }

  const options: ExtendedNotificationOptions = {
    body,
    icon: PWA_NOTIFICATION_ICON,
    badge: PWA_NOTIFICATION_ICON,
    vibrate,
    tag,
    data: { url },
  };

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.ready
      .then((registration) => {
        if (registration && typeof registration.showNotification === 'function') {
          return registration.showNotification(title, options);
        }
        return undefined;
      })
      .catch(() => {
        // Silently ignore if SW registration is unavailable
      });
    return;
  }

  try {
    const n = new Notification(title, {
      body,
      icon: PWA_NOTIFICATION_ICON,
      badge: PWA_NOTIFICATION_ICON,
      tag,
    });
    if (onFallbackClick) {
      n.onclick = () => {
        window.focus();
        onFallbackClick();
        n.close();
      };
    }
  } catch {
    // Ignore browsers that forbid direct Notification constructor calls
  }
}

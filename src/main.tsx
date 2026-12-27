import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { dispatchAppUpdate } from './utils/appUpdate';
import './index.css';

// Render immediately without ever waiting on Service Worker registration
createRoot(document.getElementById('root')!).render(<App />);

// Register Service Worker non-blockingly in production only (safe in Incognito/private mode)
if (import.meta.env.PROD && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    try {
      const hadController = Boolean(navigator.serviceWorker.controller);

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController) return;
        dispatchAppUpdate();
      });

      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then((registration) => {
          if (registration.waiting && navigator.serviceWorker.controller) {
            registration.waiting.postMessage({ type: 'SKIP_WAITING' });
            dispatchAppUpdate();
          }
          registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                newWorker.postMessage({ type: 'SKIP_WAITING' });
                dispatchAppUpdate();
              }
            });
          });
          registration.update().catch(() => {
            // ignore offline update check failures
          });
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              registration.update().catch(() => {
                // ignore offline update check failures
              });
            }
          });
        })
        .catch(() => {
          // Safe ignore in Incognito / restricted browser contexts
        });
    } catch {
      // Safe ignore if Service Worker API throws synchronously
    }
  });
}

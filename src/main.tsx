import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {dispatchAppUpdate} from './utils/appUpdate';
import './index.css';

if ('serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    dispatchAppUpdate();
  });

  registerSW({
    immediate: true,
    onNeedRefresh() {
      dispatchAppUpdate();
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      if (registration.waiting && navigator.serviceWorker.controller) {
        dispatchAppUpdate();
      }
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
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
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);

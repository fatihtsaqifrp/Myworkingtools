import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './workspace.css';
import './playful.css';
import './occasions.css';
import App from './App';
import { protectStartup } from './utils/recovery';
import { APP_VERSION } from './app-version';

console.info(`[fatihworkingtools] version ${APP_VERSION}`);

if (import.meta.env.PROD) {
  const { registerSW } = await import('virtual:pwa-register');
  registerSW({
    immediate: true,
    onRegisteredSW: (_url, registration) => {
      if (!registration) return;
      const checkForUpdate = () => { void registration.update().catch(() => undefined); };
      checkForUpdate();
      window.addEventListener('online', checkForUpdate);
      window.setInterval(checkForUpdate, 60 * 60 * 1000);
    },
  });
}

// Never allow unavailable storage to prevent opening the app.
await Promise.race([protectStartup(), new Promise(resolve=>setTimeout(resolve,4000))]);
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);


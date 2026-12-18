import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { initAntiTamper } from './utils/antiTamper';
import { initFirebaseAnalytics } from './utils/firebaseClient';

initAntiTamper();
void initFirebaseAnalytics();
if (import.meta.env.PROD) {
  try {
    registerSW({ immediate: true });
  } catch {
    // Ignore restricted Service Worker environments on static hosts
  }
} else if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => regs.forEach((r) => void r.unregister()))
    .catch(() => {});
}

createRoot(document.getElementById('root')!).render(<App />);

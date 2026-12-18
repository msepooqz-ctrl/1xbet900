import React from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { initAntiTamper } from './utils/antiTamper';
import { initFirebaseAnalytics } from './utils/firebaseClient';

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-dvh w-full bg-[#09203f] text-white flex flex-col items-center justify-center p-6 text-center"
        >
          <h1 className="text-xl font-extrabold mb-2">1XBET</h1>
          <p className="text-sm text-white/80 mb-4">
            حدث خطأ غير متوقع أثناء تحميل الصفحة، يرجى إعادة المحاولة.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-xl bg-[#0095ff] px-5 py-2.5 text-sm font-bold text-white"
          >
            إعادة تحميل الصفحة
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

try {
  initAntiTamper();
} catch {
  // Ignore non-fatal guard initialization issues
}

try {
  void initFirebaseAnalytics();
} catch {
  // Ignore analytics init failures
}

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

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  );
}

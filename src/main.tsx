import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      // One-time recovery for clients stuck on an old cached PWA shell.
      const recoveryKey = 'lumi_cache_recovered_v3';
      if (!sessionStorage.getItem(recoveryKey)) {
        const regs = await navigator.serviceWorker.getRegistrations();
        if (regs.length > 0) {
          await Promise.all(regs.map((r) => r.unregister()));
          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          }
          sessionStorage.setItem(recoveryKey, '1');
          window.location.reload();
          return;
        }
        sessionStorage.setItem(recoveryKey, '1');
      }

      await navigator.serviceWorker.register('/sw.js');
    } catch (err) {
      console.warn('SW setup failed:', err);
    }
  });
}

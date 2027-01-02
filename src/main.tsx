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
      const reg = await navigator.serviceWorker.register('/sw.js');
      await reg.update().catch(() => {});

      // If a new SW takes control, reload once to get the fresh shell.
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });

      // One-time recovery for clients stuck on an old cached shell.
      if (navigator.serviceWorker.controller && sessionStorage.getItem('lumi_sw_refreshed_v2') !== '1') {
        sessionStorage.setItem('lumi_sw_refreshed_v2', '1');
        // Ask waiting SW to activate if present; controllerchange will reload.
        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
    } catch (err) {
      console.warn('SW registration failed:', err);
    }
  });
}

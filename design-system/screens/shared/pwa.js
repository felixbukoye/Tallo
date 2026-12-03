/* Tallo PWA: register the service worker so the app is installable and keeps a
   basic offline shell. Failures are silent — installability is progressive
   enhancement for a prototype. */
(() => {
  'use strict';
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    try {
      navigator.serviceWorker.register('/sw.js').catch(() => { /* prototype stays usable without it */ });
    } catch (error) { /* prototype stays usable without it */ }
  });
})();

export default defineNuxtPlugin(() => {
  if (import.meta.dev || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* offline service worker optional */
    });
  });
});

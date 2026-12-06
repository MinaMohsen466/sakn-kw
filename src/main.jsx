import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App.jsx';
createRoot(document.getElementById('root')).render(<App />);
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  // pick up new versions: check on open and whenever the app comes back to the front,
  // and reload once when a new service worker takes over
  const had = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('/sw.js').then((r) => {
    r.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); });
  });
}

// Hide the launch screen from index.html as soon as the app has painted: no artificial wait.
{
  const el = document.getElementById('splash');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    el?.classList.add('out');
    setTimeout(() => el?.remove(), 300);
  }));
}

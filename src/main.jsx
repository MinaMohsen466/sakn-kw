import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App.jsx';
createRoot(document.getElementById('root')).render(<App />);
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js');

// Fade out the launch screen from index.html once the app has rendered.
// Long enough to be seen on a fresh launch, quick on later reloads in the same session.
{
  const el = document.getElementById('splash');
  const seen = sessionStorage.getItem('splashSeen');
  sessionStorage.setItem('splashSeen', '1');
  const wait = seen ? 500 : Math.max(1500, 2400 - performance.now());
  setTimeout(() => { el?.classList.add('out'); setTimeout(() => el?.remove(), 650); }, wait);
}

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import './locales/i18n';

const navigationEntry = performance.getEntriesByType('navigation')[0] as
  | PerformanceNavigationTiming
  | undefined;
const isHistoryNavigation = navigationEntry?.type === 'back_forward';

if (!window.location.hash && !isHistoryNavigation) {
  window.history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  const enableScrollRestoration = () => {
    window.history.scrollRestoration = 'auto';
    window.removeEventListener('scroll', enableOnScroll);
  };
  const enableOnScroll = () => {
    if (window.scrollY > 0) {
      enableScrollRestoration();
    }
  };

  window.addEventListener('scroll', enableOnScroll, { passive: true });
  window.addEventListener(
    'popstate',
    enableScrollRestoration,
    { once: true },
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

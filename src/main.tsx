import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

const isStandaloneFile =
  typeof window !== 'undefined' &&
  (window.location.protocol === 'file:' ||
    Boolean((window as Window & { __SINGLEFILE_HTML__?: boolean }).__SINGLEFILE_HTML__));

if (!isStandaloneFile) {
  registerSW({immediate: true});
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

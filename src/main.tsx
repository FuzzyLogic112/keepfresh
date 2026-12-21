import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { initNativeBridge } from './utils/nativeBridge';

(window as unknown as { __KEEPFRESH_BOOTED__?: boolean }).__KEEPFRESH_BOOTED__ = true;
initNativeBridge();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

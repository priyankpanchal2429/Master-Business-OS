import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './app/App';
import './index.css';
import { registerVitePreloadErrorHandler } from './utils/lazyWithRetry';

// Register global recovery for Vite dynamic chunk failures
registerVitePreloadErrorHandler();

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>
);

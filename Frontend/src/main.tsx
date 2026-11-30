import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './app/App';
import './index.css';
import { registerVitePreloadErrorHandler } from './utils/lazyWithRetry';
import { applyThemePreference, getInitialDarkMode } from './utils/theme';

// Apply saved theme (or default Light Mode) immediately before React renders
applyThemePreference(getInitialDarkMode());

// Register global recovery for Vite dynamic chunk failures
registerVitePreloadErrorHandler();

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>
);

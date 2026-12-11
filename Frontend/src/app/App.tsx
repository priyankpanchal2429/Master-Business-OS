import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../features/auth/AuthContext';
import { ToastProvider } from '../components/ui/Toast';
import { DataCacheProvider } from '../contexts/DataCacheContext';
import { BusinessYearProvider } from '../contexts/BusinessYearContext';
import { RouteAwareErrorBoundary } from '../components/ErrorBoundary';
import { AppRoutes } from './routes';


import api from '../services/api';

const App: React.FC = () => {
    // Warm up backend immediately on app load
    React.useEffect(() => {
        api.get('/health').catch(() => null);
    }, []);

    return (
        <BrowserRouter useTransitions={false}>
            <ToastProvider>
                <DataCacheProvider>
                    <AuthProvider>
                        <BusinessYearProvider>
                            <RouteAwareErrorBoundary>
                                <AppRoutes />
                            </RouteAwareErrorBoundary>
                        </BusinessYearProvider>
                    </AuthProvider>
                </DataCacheProvider>
            </ToastProvider>
        </BrowserRouter>
    );
};

export default App;

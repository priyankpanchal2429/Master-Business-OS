import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../features/auth/AuthContext';
import { ToastProvider } from '../components/ui/Toast';
import { DataCacheProvider } from '../contexts/DataCacheContext';
import { AppRoutes } from './routes';


const App: React.FC = () => {
    return (
        <BrowserRouter>
            <ToastProvider>
                <DataCacheProvider>
                    <AuthProvider>
                        <AppRoutes />
                    </AuthProvider>
                </DataCacheProvider>
            </ToastProvider>
        </BrowserRouter>
    );
};

export default App;

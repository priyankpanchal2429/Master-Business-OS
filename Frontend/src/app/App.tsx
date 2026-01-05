import React from 'react';
import { BrowserRouter } from 'react-router-dom';
<<<<<<< Updated upstream
import { AppRoutes } from './routes';

const App: React.FC = () => {
    return (
        <BrowserRouter>
            <AppRoutes />
        </BrowserRouter>
    );
}
=======
import { AuthProvider } from '../features/auth/AuthContext';
import { AppRoutes } from './routes';


const App: React.FC = () => {
    return (
        <BrowserRouter>
            <AuthProvider>
                <AppRoutes />
            </AuthProvider>
        </BrowserRouter>
    );
};
>>>>>>> Stashed changes

export default App;

import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service';

export const login = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { email, password } = req.body;

        // Call Service
        const data = await AuthService.login(email, password);

        res.status(200).json({
            success: true,
            data
        });
    } catch (error: any) {
        // 401 for bad credentials, 500 for system
        if (error.message === 'Invalid email or password' || error.message === 'User account is inactive') {
            res.status(401).json({ success: false, error: error.message });
        } else {
            next(error);
        }
    }
};

export const logout = (req: Request, res: Response) => {
    // Stateless JWT: Client discards token.
    res.status(200).json({ success: true, message: 'Logged out' });
};

export const getMe = (req: Request, res: Response) => {
    // Test protected route
    res.status(200).json({ success: true, user: req.user });
};

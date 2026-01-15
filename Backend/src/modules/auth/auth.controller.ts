import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service';

export const login = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { email, password } = req.body;
        const data = await AuthService.login(email, password);
        res.status(200).json({ success: true, data });
    } catch (error: any) {
        if (error.message === 'Invalid email or password' || error.message === 'User account is inactive') {
            res.status(401).json({ success: false, error: error.message });
        } else {
            next(error);
        }
    }
};

export const signup = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const data = await AuthService.signup(req.body);
        res.status(201).json({ success: true, data });
    } catch (error: any) {
        if (error.message === 'Email already exists') {
            res.status(409).json({ success: false, error: error.message });
        } else {
            next(error);
        }
    }
};

export const refresh = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { refreshToken } = req.body;
        if (!refreshToken) {
            return res.status(400).json({ success: false, error: 'Refresh Token required' });
        }
        const data = await AuthService.refreshToken(refreshToken);
        res.status(200).json({ success: true, data });
    } catch (error: any) {
        if (error.message === 'Invalid refresh token') {
            return res.status(401).json({ success: false, error: 'Invalid or expired session' });
        }
        next(error);
    }
};

export const logout = (req: Request, res: Response) => {
    res.status(200).json({ success: true, message: 'Logged out' });
};

export const getMe = (req: Request, res: Response) => {
    res.status(200).json({ success: true, user: req.user });
};

export const forgotPassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { email } = req.body;
        await AuthService.forgotPassword(email);
        res.status(200).json({ success: true, message: 'If user exists, a reset link has been sent.' });
    } catch (error) {
        next(error);
    }
};

export const resetPassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { token, newPassword } = req.body;
        await AuthService.resetPassword(token, newPassword);
        res.status(200).json({ success: true, message: 'Password reset successful' });
    } catch (error: any) {
        if (error.message === 'Invalid or expired token') {
            res.status(400).json({ success: false, error: error.message });
        } else {
            next(error);
        }
    }
};

export const googleLogin = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { token } = req.body; // Identity Token from Frontend
        const data = await AuthService.googleLogin(token);
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

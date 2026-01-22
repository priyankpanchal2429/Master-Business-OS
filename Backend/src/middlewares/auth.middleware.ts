import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import User from '../models/User';

// Extend Express Request
declare global {
    namespace Express {
        interface Request {
            user?: {
                id: string;
                email: string;
            };
        }
    }
}

export const protect = async (req: Request, res: Response, next: NextFunction) => {
    let token;

    // 1. Extract from Header
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
        return res.status(401).json({ error: 'Not authorized, no token' });
    }

    // 2. Verify
    try {
        const decoded = jwt.verify(token, config.jwt.secret) as any;

        // 3. Database Check (Security Hardening)
        const user = await User.findById(decoded.id).select('email status deleted_at');

        if (!user) {
            return res.status(401).json({ error: 'Not authorized, user not found' });
        }

        if (user.status !== 'ACTIVE' || user.deleted_at) {
            return res.status(401).json({ error: 'Not authorized, account suspended' });
        }

        // Keep the payload consistent
        req.user = { id: user.id, email: user.email };
        next();
    } catch (error) {
        return res.status(401).json({ error: 'Not authorized, token failed' });
    }
};


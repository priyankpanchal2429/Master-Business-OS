import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { config } from '../../config/env';
import { EmailService } from '../../services/email.service';
import User from '../../models/User';
import AuditLog from '../../models/AuditLog';

export class AuthService {
    // Helper: Generate JWT
    private static generateToken(user: any) {
        return jwt.sign(
            { id: user._id, role: user.role, email: user.email },
            config.jwt.secret,
            { expiresIn: config.jwt.expiresIn as any }
        );
    }

    // Helper: Generate Refresh Token
    private static generateRefreshToken(user: any) {
        return jwt.sign(
            { id: user._id },
            config.jwt.secret,
            { expiresIn: config.jwt.refreshExpiresIn as any }
        );
    }

    /**
     * Authenticate user and return token + profile.
     */
    static async login(email: string, password: string): Promise<any> {
        try {
            // First attempt: standard login query
            const user = await User.findOne({ email });

            // 1. Check User Existence
            if (!user) {
                throw new Error('Invalid email or password');
            }

            if (user.deleted_at) { // If Soft Deleted
                throw new Error('Invalid email or password');
            }

            // 2. Check Status
            if (user.status && user.status !== 'ACTIVE') {
                throw new Error('User account is inactive');
            }

            // 3. Verify Password
            const dbPass = user.password_hash;
            if (!dbPass) throw new Error('Invalid email or password');

            const isMatch = await bcrypt.compare(password, dbPass);
            if (!isMatch) {
                throw new Error('Invalid email or password');
            }

            // 4. Update Last Login
            user.last_login = new Date();
            await user.save();

            // 5. Generate Tokens
            const token = this.generateToken(user);
            const refreshToken = this.generateRefreshToken(user);

            // 6. Audit Log
            await AuditLog.create({
                actor_user_id: user._id,
                target_collection: 'users',
                target_record_id: user._id.toString(),
                action_type: 'LOGIN',
                new_values: { ip: 'unknown' }
            });

            // 7. Return safe user object
            return {
                token,
                refreshToken,
                user: {
                    id: user._id,
                    email: user.email,
                    role: user.role,
                    first_name: user.name || 'User',
                    last_name: ''
                }
            };
        } catch (err) {
            throw err;
        }
    }

    static async signup(payload: any): Promise<any> {
        const { email, password, name } = payload;

        // Check exists
        const exists = await User.findOne({ email });
        if (exists) {
            throw new Error('Email already exists');
        }

        // Hash Password
        const password_hash = await bcrypt.hash(password, 10);

        // Check compatibility: First user should be OWNER
        const userCount = await User.countDocuments();
        const role = userCount === 0 ? 'OWNER' : 'STAFF';

        // Create User
        const user = await User.create({
            email,
            password_hash,
            name,
            role,
            status: 'ACTIVE'
        });

        // Generate Tokens (Auto Login)
        const token = this.generateToken(user);
        const refreshToken = this.generateRefreshToken(user);

        return {
            token,
            refreshToken,
            user: {
                id: user._id,
                email: user.email,
                role: user.role,
                first_name: user.name,
                last_name: ''
            }
        };
    }

    /**
     * Refresh Access Token
     */
    static async refreshToken(refreshToken: string): Promise<any> {
        try {
            // 1. Verify Token
            const decoded: any = jwt.verify(refreshToken, config.jwt.secret);

            // 2. Check User existence and status
            const user = await User.findById(decoded.id);
            if (!user || user.deleted_at || (user.status && user.status !== 'ACTIVE')) {
                throw new Error('Invalid refresh token');
            }

            // 3. Generate New Access Token
            const newToken = this.generateToken(user);

            // 4. Return new token (and optionally rotate refresh token, but simpler for now: keep same)
            return {
                token: newToken,
                user: {
                    id: user._id,
                    email: user.email,
                    role: user.role,
                    first_name: user.name || 'User',
                    last_name: ''
                }
            };
        } catch (error) {
            throw new Error('Invalid refresh token');
        }
    }

    static async forgotPassword(email: string): Promise<void> {
        // 1. Find User
        const user = await User.findOne({ email });
        if (!user) return; // Silent fail security

        // 2. Generate Reset Token
        const resetToken = crypto.randomBytes(32).toString('hex');
        const hash = crypto.createHash('sha256').update(resetToken).digest('hex');
        // Expires in 1 hour
        const expires = new Date(Date.now() + 60 * 60 * 1000);

        // 3. Save to DB
        user.reset_token = hash;
        user.reset_token_expires = expires;
        await user.save();

        // 4. Send Email (Mock)
        await EmailService.sendPasswordReset(email, resetToken);
    }

    static async resetPassword(token: string, newPass: string): Promise<void> {
        // 1. Hash token to compare
        const hash = crypto.createHash('sha256').update(token).digest('hex');

        // 2. Find user with valid token
        const user = await User.findOne({
            reset_token: hash,
            reset_token_expires: { $gt: new Date() }
        });

        if (!user) {
            throw new Error('Invalid or expired token');
        }

        // 3. Hash New Password
        const password_hash = await bcrypt.hash(newPass, 10);

        // 4. Update User & Clear Token
        user.password_hash = password_hash;
        user.reset_token = undefined;
        user.reset_token_expires = undefined;
        await user.save();
    }

    static async googleLogin(token: string): Promise<any> {
        throw new Error('Google Login requires backend verification library (pending)');
    }
}


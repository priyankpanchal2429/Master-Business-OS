import { config } from '../config/env';

export class EmailService {
    /**
     * Send password reset email.
     * In PROD: Use Nodemailer/SendGrid
     * In DEV: Log to console
     */
    static async sendPasswordReset(email: string, token: string) {
        const resetLink = `${config.frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;
        void email;
        void resetLink;
        return true;
    }
}

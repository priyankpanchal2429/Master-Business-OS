export class EmailService {
    /**
     * Send password reset email.
     * In PROD: Use Nodemailer/SendGrid
     * In DEV: Log to console
     */
    static async sendPasswordReset(email: string, token: string) {
        // Construct Reset URL (Frontend URL)
        // Assume frontend runs on same host or configured URL
        const resetLink = `http://localhost:5173/reset-password?token=${token}`;

        console.log('==================================================');
        console.log(`📧 [EMAIL MOCK] To: ${email}`);
        console.log(`Subject: Password Reset Request`);
        console.log(`Body: Click here to reset your password: ${resetLink}`);
        console.log('==================================================');

        return true;
    }
}

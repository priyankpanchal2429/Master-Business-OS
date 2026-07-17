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

                // console.log cleared
                // console.log cleared
                // console.log cleared
                // console.log cleared
                // console.log cleared

        return true;
    }
}

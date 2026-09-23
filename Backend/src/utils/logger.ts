/**
 * Application Logger Utility
 * Provides structured logging with timestamps, log levels, and environment-aware output.
 */
export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

class Logger {
    private isProduction: boolean = process.env.NODE_ENV === 'production';

    private formatMessage(level: LogLevel, message: string, ...args: any[]): string {
        const timestamp = new Date().toISOString();
        const formattedArgs = args.length > 0
            ? ' ' + args.map(arg => {
                if (arg instanceof Error) {
                    return arg.stack || arg.message;
                }
                return typeof arg === 'object' ? JSON.stringify(arg) : String(arg);
            }).join(' ')
            : '';
        return `[${timestamp}] [${level}] ${message}${formattedArgs}\n`;
    }

    public debug(message: string, ...args: any[]): void {
        if (!this.isProduction) {
            process.stdout.write(this.formatMessage('DEBUG', message, ...args));
        }
    }

    public info(message: string, ...args: any[]): void {
        process.stdout.write(this.formatMessage('INFO', message, ...args));
    }

    public warn(message: string, ...args: any[]): void {
        process.stderr.write(this.formatMessage('WARN', message, ...args));
    }

    public error(message: string, ...args: any[]): void {
        process.stderr.write(this.formatMessage('ERROR', message, ...args));
    }
}

export const logger = new Logger();
export default logger;

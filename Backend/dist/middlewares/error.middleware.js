"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = exports.AppError = void 0;
class AppError extends Error {
    constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }
}
exports.AppError = AppError;
const errorHandler = (err, req, res, next) => {
    const statusCode = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';
    // Log error (in production, use a logger like Winston/Pino)
    if (statusCode === 500) {
        console.error('CRITICAL ERROR:', err);
    }
    res.status(statusCode).json({
        status: 'error',
        statusCode,
        message: statusCode === 500 ? 'Internal Server Error' : message,
    });
};
exports.errorHandler = errorHandler;

/**
 * Master Business OS - Structured Operational Error System
 * Follows SOLID principles for clean, decoupled error handling.
 */

export class AppError extends Error {
    public readonly statusCode: number;
    public readonly isOperational: boolean;
    public readonly code: string;
    public readonly details?: unknown;

    constructor(message: string, statusCode = 500, code = 'INTERNAL_ERROR', details?: unknown) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.isOperational = true;
        this.details = details;

        // Restore prototype chain
        Object.setPrototypeOf(this, new.target.prototype);

        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, this.constructor);
        }
    }
}

export class BadRequestError extends AppError {
    constructor(message = 'Bad Request', code = 'BAD_REQUEST', details?: unknown) {
        super(message, 400, code, details);
    }
}

export class UnauthorizedError extends AppError {
    constructor(message = 'Unauthorized access', code = 'UNAUTHORIZED', details?: unknown) {
        super(message, 401, code, details);
    }
}

export class ForbiddenError extends AppError {
    constructor(message = 'Forbidden action', code = 'FORBIDDEN', details?: unknown) {
        super(message, 403, code, details);
    }
}

export class NotFoundError extends AppError {
    constructor(message = 'Requested resource not found', code = 'NOT_FOUND', details?: unknown) {
        super(message, 404, code, details);
    }
}

export class ConflictError extends AppError {
    constructor(message = 'Resource conflict', code = 'CONFLICT', details?: unknown) {
        super(message, 409, code, details);
    }
}

export class ValidationError extends AppError {
    constructor(message = 'Validation failed', details?: unknown) {
        super(message, 422, 'VALIDATION_ERROR', details);
    }
}

export class BusinessYearLockedError extends ForbiddenError {
    constructor(yearName = 'Operating Year') {
        super(
            `Modifications are permanently locked for frozen year: ${yearName}`,
            'BUSINESS_YEAR_LOCKED'
        );
    }
}

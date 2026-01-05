"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.auditGuard = void 0;
/**
 * Audit Guard
 * Ensures that any request attempting to mutate data (POST, PUT, DELETE, PATCH)
 * has an authenticated user attached to the request.
 * This is a safety net to ensure we never write to the DB without an Actor.
 */
const auditGuard = (req, res, next) => {
    // Allow read-only methods
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        return next();
    }
    // Check for User
    if (!req.user || !req.user.id) {
        console.error(`[AUDIT SECURITY] Blocked unaudited write attempt to ${req.originalUrl}`);
        return res.status(401).json({
            error: 'Security Violation: Write operations require an authenticated actor.'
        });
    }
    next();
};
exports.auditGuard = auditGuard;

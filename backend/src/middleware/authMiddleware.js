import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.SESSION_SECRET || 'clubhub_super_secret_jwt_key_2026';

/**
 * ============================================================================
 * AUTHENTICATION MIDDLEWARE: authenticateToken
 * ============================================================================
 * Verifies the JWT token from the Authorization header: 'Bearer <token>'
 * Attaches the decoded user { userId, username, role } to req.user.
 */
export function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Extract token part

    if (!token) {
        return res.status(401).json({
            code: 'AUTH_REQUIRED',
            message: 'Access denied. No authentication token provided.',
        });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded; // { userId, username, role }
        if (req.user && req.user.userId && !req.user.user_id) {
            req.user.user_id = req.user.userId;
        }
        next();
    } catch (err) {
        return res.status(403).json({
            code: 'INVALID_TOKEN',
            message: 'Session expired or token is invalid. Please log in again.',
        });
    }
}

export function optionalAuthenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (token) {
        try {
            const decoded = jwt.verify(token, JWT_SECRET);
            req.user = decoded;
            if (req.user && req.user.userId && !req.user.user_id) {
                req.user.user_id = req.user.userId;
            }
        } catch (err) {
            // Token invalid or expired, continue as unauthenticated guest
        }
    }
    next();
}

/**
 * ============================================================================
 * ROLE-BASED ACCESS CONTROL (RBAC) MIDDLEWARES
 * Task 3 Requirement: Role check on every protected route.
 * A member cannot call an admin route; a coach cannot call member routes, etc.
 * ============================================================================
 */

/**
 * Generic helper: Ensures user has at least one of the allowed roles.
 * Usage: router.use(requireRole('admin', 'coach'))
 */
export function requireRole(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                code: 'AUTH_REQUIRED',
                message: 'Authentication required.',
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                code: 'FORBIDDEN',
                message: `Access denied. Role '${req.user.role}' is not authorized. Allowed roles: ${allowedRoles.join(', ')}.`,
            });
        }

        next();
    };
}

// 1. Admin only
export const requireAdmin = requireRole('admin');

// 2. Coach only
export const requireCoach = requireRole('coach');

// 3. Member only
export const requireMember = requireRole('member');

// 4. Admin or Coach
export const requireAdminOrCoach = requireRole('admin', 'coach');

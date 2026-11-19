import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.SESSION_SECRET || 'clubhub_super_secret_jwt_key_2026';

/**
 * ============================================================================
 * AUTH MIDDLEWARE: authenticateToken
 * ============================================================================
 * Reads the 'Authorization: Bearer <token>' header from incoming HTTP requests.
 * Decodes and verifies the JWT. If valid, attaches req.user for controllers to use.
 */
export function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Extract token after 'Bearer'

    if (!token) {
        return res.status(401).json({
            code: 'AUTH_REQUIRED',
            message: 'Access denied. No authentication token provided.',
        });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded; // Contains { userId, username, role }
        next(); // Proceed to the next controller function
    } catch (err) {
        return res.status(403).json({
            code: 'INVALID_TOKEN',
            message: 'Session expired or token is invalid. Please log in again.',
        });
    }
}

/**
 * ============================================================================
 * ROLE MIDDLEWARE: requireAdmin
 * ============================================================================
 * Ensures that the authenticated user has the 'admin' role.
 */
export function requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({
            code: 'FORBIDDEN',
            message: 'Admin privileges are required to perform this action.',
        });
    }
    next();
}

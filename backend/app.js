import express from 'express';
import cors from 'cors';
import authRoutes from './src/modules/auth/authRoutes.js';
import adminRoutes from './src/modules/admin/adminRoutes.js';
import { isDbConnected } from './src/config/db.js';

const app = express();

/**
 * ============================================================================
 * GLOBAL MIDDLEWARES
 * ============================================================================
 */
// 1. CORS: Allows requests from the React frontend (running on Vite, e.g. port 5173)
app.use(cors({
    origin: '*', // In development, allow frontend requests
    credentials: true,
}));

// 2. Body Parsers: Converts incoming JSON request bodies into req.body objects
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

/**
 * ============================================================================
 * API ROUTES
 * ============================================================================
 */
// Health & status check endpoint
app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'ok',
        service: 'ClubHub Backend API',
        time: new Date().toISOString(),
        databaseConnected: isDbConnected(),
    });
});

// Authentication routes (Register, Login)
app.use('/api/auth', authRoutes);

// Admin-only routes (Accept coaches, create admins)
app.use('/api/admin', adminRoutes);

// 404 handler for unknown routes
app.use((req, res) => {
    res.status(404).json({
        code: 'NOT_FOUND',
        message: `Route ${req.method} ${req.url} does not exist.`,
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected server error occurred.',
    });
});

export default app;

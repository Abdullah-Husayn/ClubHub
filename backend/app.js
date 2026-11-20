import express from 'express';
import cors from 'cors';
import authRoutes from './src/modules/auth/authRoutes.js';
import adminRoutes from './src/modules/admin/adminRoutes.js';
import courtRoutes from './src/modules/courts/courtRoutes.js';
import membershipRoutes from './src/modules/membership/membershipRoutes.js';
import walletRoutes from './src/modules/wallet/walletRoutes.js';
import bookingRoutes from './src/modules/booking/bookingRoutes.js';
import maintenanceRoutes from './src/modules/maintenance/maintenanceRoutes.js';
import coachRoutes from './src/modules/coach/coachRoutes.js';
import { isDbConnected } from './src/config/db.js';

const app = express();

/**
 * ============================================================================
 * GLOBAL MIDDLEWARES
 * ============================================================================
 */
app.use(cors({
    origin: '*',
    credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

/**
 * ============================================================================
 * API ROUTES
 * ============================================================================
 */
// Health & status check
app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'ok',
        service: 'ClubHub Backend API',
        time: new Date().toISOString(),
        databaseConnected: isDbConnected(),
    });
});

// Task 3: Auth & Admin
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);

// Task 4: Sports and Courts
app.use('/api/courts', courtRoutes);

// Task 5: Membership plans & subscriptions
app.use('/api/memberships', membershipRoutes);

// Task 6: Wallet operations
app.use('/api/wallet', walletRoutes);

// Task 7: Bookings (search, book, cancel)
app.use('/api/bookings', bookingRoutes);

// Task 8: Court Maintenance blocks
app.use('/api/maintenance', maintenanceRoutes);

// Coach Dashboard APIs
app.use('/api/coach', coachRoutes);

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

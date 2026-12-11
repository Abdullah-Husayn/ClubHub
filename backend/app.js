import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './src/modules/auth/authRoutes.js';
import adminRoutes from './src/modules/admin/adminRoutes.js';
import courtRoutes from './src/modules/courts/courtRoutes.js';
import membershipRoutes from './src/modules/membership/membershipRoutes.js';
import walletRoutes from './src/modules/wallet/walletRoutes.js';
import bookingRoutes from './src/modules/booking/bookingRoutes.js';
import maintenanceRoutes from './src/modules/maintenance/maintenanceRoutes.js';
import coachRoutes from './src/modules/coach/coachRoutes.js';
import memberRoutes from './src/modules/member/memberRoutes.js';
import holdRoutes from './src/modules/holds/holdRoutes.js';
import tournamentRoutes from './src/modules/tournaments/tournamentRoutes.js';
<<<<<<< HEAD
import teamRoutes from './src/modules/tournaments/teamRoutes.js';
import refereeRoutes from './src/modules/tournaments/refereeRoutes.js';
=======
import { memberTeamRoutes, memberTournamentRoutes } from './src/modules/teams/teamRoutes.js';
>>>>>>> feature/admin-tournament-management
import { isDbConnected } from './src/config/db.js';
import { authenticateToken } from './src/middleware/authMiddleware.js';
import { getUserProfileFromDb } from './src/data/userDao.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

/**
 * ============================================================================
 * GLOBAL MIDDLEWARES & STATIC FILES
 * ============================================================================
 */
app.use(cors({
    origin: '*',
    credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend testing UI from /public
app.use(express.static(path.join(__dirname, 'public')));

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

// Member Dashboard APIs
app.use('/api/member', memberRoutes);

// Slot Holds (Book a Court feature)
app.use('/api/holds', holdRoutes);

<<<<<<< HEAD
// Tournaments, Teams, and Referees
app.use('/api/tournaments', tournamentRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/referees', refereeRoutes);
=======
// Tournament administration and team lifecycle APIs (role-protected)
app.use('/api/admin', tournamentRoutes);
app.use('/api/teams', memberTeamRoutes);
app.use('/api/member/tournaments', memberTournamentRoutes);
>>>>>>> feature/admin-tournament-management

// Current Authenticated User (GET /api/me)
app.get('/api/me', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.userId;
        const profile = await getUserProfileFromDb(userId);
        if (!profile) {
            return res.status(404).json({ code: 'NOT_FOUND', message: 'User profile not found.' });
        }
        return res.status(200).json({
            user_id: profile.user_id,
            name: `${profile.first_name || ''} ${profile.last_name || ''}`.trim() || profile.user_name,
            first_name: profile.first_name,
            last_name: profile.last_name,
            email: profile.email,
            phone: profile.phone,
            role: profile.role,
            wallet_balance: profile.wallet_balance,
        });
    } catch (err) {
        console.error('Error in /api/me:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to fetch user profile.' });
    }
});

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

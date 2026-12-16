import express from 'express';
import { getPendingCoaches, acceptCoach, createAdmin, deleteAdmin, getAdminNotifications, getAdminReports, getAdminTeam, markAdminNotificationsRead } from './adminController.js';
import { authenticateToken, requireAdmin } from '../../middleware/authMiddleware.js';
import { adminTeamRoutes } from '../teams/teamRoutes.js';
import {
    addAdminReferee,
    createTournamentMatch,
    deleteTournament,
    getTournamentWorkspace,
    recordTournamentMatchResult,
    saveTournament,
    restoreTournament,
    updateAdminRefereeAvailability,
} from './adminTournamentController.js';

const router = express.Router();

/**
 * ============================================================================
 * ADMIN ROUTES
 * Prefix: /api/admin
 * Protected by: authenticateToken + requireAdmin
 * ============================================================================
 */

// Both middlewares run in order: 1) Verify JWT, 2) Check if user is Admin
router.use(authenticateToken, requireAdmin);

// View coaches pending review
router.get('/pending-coaches', getPendingCoaches);

// Approve a coach
router.post('/accept-coach', acceptCoach);

// Add / view / remove Admins through the app
router.post('/create-admin', createAdmin);
router.get('/admins', getAdminTeam);
router.delete('/admins/:adminId', deleteAdmin);
router.get('/reports', getAdminReports);
router.get('/notifications', getAdminNotifications);
router.patch('/notifications/read', markAdminNotificationsRead);

// Admin tournament workspace. The matching procedures are deployed by
// `npm run deploy-tournament-db`.
router.get('/tournaments', getTournamentWorkspace);
router.post('/tournaments', saveTournament);
router.put('/tournaments/:tournamentId', saveTournament);
router.delete('/tournaments/:tournamentId', deleteTournament);
router.patch('/tournaments/:tournamentId/restore', restoreTournament);
router.post('/tournaments/:tournamentId/matches', createTournamentMatch);
router.patch('/tournaments/matches/:matchId/result', recordTournamentMatchResult);
router.post('/referees', addAdminReferee);
router.patch('/referees/:refereeId/availability', updateAdminRefereeAvailability);
router.use('/teams', adminTeamRoutes);

export default router;

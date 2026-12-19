import express from 'express';
import { getPendingCoaches, acceptCoach, createAdmin, deleteAdmin, getAdminNotifications, getAdminReports, getAdminTeam, markAdminNotificationsRead } from './adminController.js';
import { authenticateToken, requireAdmin } from '../../middleware/authMiddleware.js';
import {
    addAdminReferee,
    cancelTournament,
    deleteTournament,
    getTournamentWorkspace,
    publishTournament,
    recordTournamentMatchResult,
    saveTournament,
    startMatch,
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

// Admin single-elimination tournament workspace
router.get('/tournaments', getTournamentWorkspace);
router.post('/tournaments', saveTournament);
router.put('/tournaments/:tournamentId', saveTournament);
router.post('/tournaments/:tournamentId/publish', publishTournament);
router.post('/tournaments/:tournamentId/cancel', cancelTournament);
router.delete('/tournaments/:tournamentId', deleteTournament);
router.post('/tournaments/matches/:matchId/start', startMatch);
router.patch('/tournaments/matches/:matchId/result', recordTournamentMatchResult);
router.post('/referees', addAdminReferee);
router.patch('/referees/:refereeId/availability', updateAdminRefereeAvailability);

export default router;

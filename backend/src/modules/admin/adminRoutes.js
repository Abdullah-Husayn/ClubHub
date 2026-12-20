import express from 'express';
import { getPendingCoaches, acceptCoach, createAdmin, deleteAdmin, updateAdmin, getAdminNotifications, getAdminReports, getAdminTeam, markAdminNotificationsRead } from './adminController.js';
import { authenticateToken, requireAdmin } from '../../middleware/authMiddleware.js';
import { remove as deleteReferee, update as updateReferee } from '../tournaments/refereeController.js';
import {
    addAdminReferee,
    cancelTournament,
    deleteTournament,
    getTournamentWorkspace,
    saveTournament,
    simulateMatch,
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
router.put('/admins/:adminId', updateAdmin);
router.delete('/admins/:adminId', deleteAdmin);
router.get('/reports', getAdminReports);
router.get('/notifications', getAdminNotifications);
router.patch('/notifications/read', markAdminNotificationsRead);

// Admin single-elimination tournament workspace. Procedures are deployed by `npm run setup-db`.
router.get('/tournaments', getTournamentWorkspace);
router.post('/tournaments', saveTournament);
router.put('/tournaments/:tournamentId', saveTournament);
router.post('/tournaments/:tournamentId/cancel', cancelTournament);
router.delete('/tournaments/:tournamentId', deleteTournament);
router.post('/tournaments/matches/:matchId/simulate', simulateMatch);
router.post('/referees', addAdminReferee);
router.put('/referees/:refereeId', updateReferee);
router.delete('/referees/:refereeId', deleteReferee);
router.patch('/referees/:refereeId/availability', updateAdminRefereeAvailability);

export default router;

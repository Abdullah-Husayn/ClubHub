import express from 'express';
<<<<<<< HEAD
import { authenticateToken, requireAdmin, requireMember } from '../../middleware/authMiddleware.js';
import {
    createTournament,
    detail,
    list,
    recordMatchResult,
    register,
    scheduleMatch,
    updateTournamentStatus,
} from './tournamentController.js';

const router = express.Router();

router.get('/', list);
router.post('/', authenticateToken, requireAdmin, createTournament);
router.patch('/matches/:matchId', authenticateToken, requireAdmin, recordMatchResult);
router.get('/:tournamentId', detail);
router.patch('/:tournamentId/status', authenticateToken, requireAdmin, updateTournamentStatus);
router.post('/:tournamentId/registrations', authenticateToken, requireMember, register);
router.post('/:tournamentId/matches', authenticateToken, requireAdmin, scheduleMatch);

=======
import {
    getWorkspace, saveTournament,
    addMatch, saveMatchResult, addReferee, changeRefereeAvailability,
} from './tournamentController.js';
import { authenticateToken, requireAdmin } from '../../middleware/authMiddleware.js';
import { adminTeamRoutes } from '../teams/teamRoutes.js';

const router = express.Router();
router.use(authenticateToken, requireAdmin);
router.get('/tournaments', getWorkspace);
router.get('/teams', getWorkspace);
router.get('/tournaments/matches', getWorkspace);
router.get('/referees', getWorkspace);
router.post('/tournaments', saveTournament);
router.put('/tournaments/:tournamentId', saveTournament);
router.post('/tournaments/:tournamentId/matches', addMatch);
router.patch('/tournaments/matches/:matchId/result', saveMatchResult);
router.post('/referees', addReferee);
router.patch('/referees/:refereeId/availability', changeRefereeAvailability);
router.use('/teams', adminTeamRoutes);
>>>>>>> feature/admin-tournament-management
export default router;

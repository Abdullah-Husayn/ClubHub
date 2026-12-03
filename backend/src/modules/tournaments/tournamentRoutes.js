import express from 'express';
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

export default router;

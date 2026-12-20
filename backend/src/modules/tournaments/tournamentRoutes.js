import express from 'express';
import { authenticateToken, requireAdmin } from '../../middleware/authMiddleware.js';
import {
    createTournament,
    detail,
    list,
    simulateMatch,
    updateTournamentStatus,
} from './tournamentController.js';

const router = express.Router();

router.get('/', list);
router.post('/', authenticateToken, requireAdmin, createTournament);
router.post('/matches/:matchId/simulate', authenticateToken, requireAdmin, simulateMatch);
router.get('/:tournamentId', detail);
router.patch('/:tournamentId/status', authenticateToken, requireAdmin, updateTournamentStatus);

export default router;

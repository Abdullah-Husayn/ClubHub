import express from 'express';
import { authenticateToken, requireMember } from '../../middleware/authMiddleware.js';
import { allTeams, createTeam, joinTeam, leaveTeam, myTeams, teamDetail } from './tournamentController.js';

const router = express.Router();

router.use(authenticateToken);
router.get('/', allTeams);
router.get('/mine', requireMember, myTeams);
router.get('/:teamId', teamDetail);
router.post('/', requireMember, createTeam);
router.post('/:teamId/members', requireMember, joinTeam);
router.delete('/:teamId/members/me', requireMember, leaveTeam);

export default router;

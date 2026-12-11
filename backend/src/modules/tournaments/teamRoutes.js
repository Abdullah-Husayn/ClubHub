import express from 'express';
import { authenticateToken, requireMember } from '../../middleware/authMiddleware.js';
import {
    allTeams,
    createTeam,
    decideTeamJoinRequest,
    joinTeam,
    leaveTeam,
    listTeamJoinRequests,
    myTeams,
    removeTeamMember,
    teamDetail,
} from './tournamentController.js';

const router = express.Router();

router.use(authenticateToken);
router.get('/', allTeams);
router.get('/mine', requireMember, myTeams);
router.get('/:teamId/join-requests', requireMember, listTeamJoinRequests);
router.patch('/:teamId/join-requests/:requestId', requireMember, decideTeamJoinRequest);
router.get('/:teamId', teamDetail);
router.post('/', requireMember, createTeam);
router.post('/:teamId/members', requireMember, joinTeam);
router.delete('/:teamId/members/me', requireMember, leaveTeam);
router.delete('/:teamId/members/:memberId', requireMember, removeTeamMember);

export default router;

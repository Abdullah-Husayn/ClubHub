import express from 'express';
import { getMemberTeamDashboard, requestTeamJoin, decideTeamJoin, leaveMemberTeam } from './teamController.js';
import { authenticateToken, requireMember } from '../../middleware/authMiddleware.js';

export const memberTeamRoutes = express.Router();
memberTeamRoutes.use(authenticateToken, requireMember);
memberTeamRoutes.get('/', getMemberTeamDashboard);
memberTeamRoutes.post('/:teamId/join', requestTeamJoin);
memberTeamRoutes.post('/join-requests/:requestId/decision', decideTeamJoin);
memberTeamRoutes.delete('/:teamId/members/me', leaveMemberTeam);

import express from 'express';
import {
    getMemberTeamDashboard, createMemberTeam, requestTeamJoin, decideTeamJoin,
    getPendingTeams, decideTeamApproval, registerTeamForTournament, leaveMemberTeam,
} from './teamController.js';
import { authenticateToken, requireAdmin, requireMember } from '../../middleware/authMiddleware.js';

export const memberTeamRoutes = express.Router();
memberTeamRoutes.use(authenticateToken, requireMember);
memberTeamRoutes.get('/', getMemberTeamDashboard);
memberTeamRoutes.post('/', createMemberTeam);
memberTeamRoutes.post('/:teamId/join', requestTeamJoin);
memberTeamRoutes.post('/join-requests/:requestId/decision', decideTeamJoin);
memberTeamRoutes.delete('/:teamId/members/me', leaveMemberTeam);

export const memberTournamentRoutes = express.Router();
memberTournamentRoutes.use(authenticateToken, requireMember);
memberTournamentRoutes.post('/:tournamentId/teams', registerTeamForTournament);

export const adminTeamRoutes = express.Router();
adminTeamRoutes.use(authenticateToken, requireAdmin);
adminTeamRoutes.get('/pending', getPendingTeams);
adminTeamRoutes.patch('/:teamId/decision', decideTeamApproval);

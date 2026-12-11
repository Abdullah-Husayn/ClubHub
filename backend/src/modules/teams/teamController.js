import * as dao from '../../data/teamDao.js';

const idIsValid = (id) => Number.isInteger(Number(id)) && Number(id) > 0;
const errorMessage = (error) => {
    const number = Number(error.number);
    const teamRuleMessages = {
        51120: [404, 'TEAM_NOT_FOUND', 'Team not found.'],
        51121: [404, 'NOT_TEAM_MEMBER', 'You are not a member of this team.'],
        51122: [409, 'LEADER_CANNOT_LEAVE_WITH_MEMBERS', 'The team leader cannot leave while other members remain.'],
        51123: [409, 'TEAM_HAS_MATCH_HISTORY', 'This team cannot be deleted because it has tournament match history.'],
    };
    if (teamRuleMessages[number]) { const [status, code, message] = teamRuleMessages[number]; return { status, code, message }; }
    if (number >= 51101 && number <= 51119) return { status: 409, code: 'TEAM_RULE', message: error.message };
    if (error.code === 'DB_UNAVAILABLE') return { status: 503, code: 'DB_UNAVAILABLE', message: 'The database is temporarily unavailable.' };
    if ([207, 208, 2812].includes(number)) {
        return {
            status: 503,
            code: 'TOURNAMENT_DB_UPDATE_REQUIRED',
            message: 'Team and tournament database updates are not installed yet. Run the tournament database deployment command, then refresh.',
        };
    }
    return { status: 500, code: 'SERVER_ERROR', message: 'The team service is temporarily unavailable. Refresh the page. If this continues, check the backend and database setup.' };
};
const sendError = (res, error) => { const issue = errorMessage(error); return res.status(issue.status).json(issue); };
const badInput = (res, message) => res.status(400).json({ code: 'VALIDATION_ERROR', message });

export async function getMemberTeamDashboard(req, res) {
    try { return res.json(await dao.getTeamDashboard(req.user.userId)); }
    catch (error) { return sendError(res, error); }
}
export async function createMemberTeam(req, res) {
    const { name, sportId, maxMembers } = req.body;
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 100 || !idIsValid(sportId) ||
        !Number.isInteger(Number(maxMembers)) || Number(maxMembers) < 2 || Number(maxMembers) > 50) {
        return badInput(res, 'Enter a team name, choose a sport, and set a team size between 2 and 50.');
    }
    try {
        const team = await dao.createTeam({ memberId: req.user.userId, name: name.trim(), sportId: Number(sportId), maxMembers: Number(maxMembers) });
        return res.status(201).json({ team, message: 'Team request sent to the club admin for approval.' });
    } catch (error) { return sendError(res, error); }
}
export async function requestTeamJoin(req, res) {
    if (!idIsValid(req.params.teamId)) return badInput(res, 'Choose a valid team.');
    try {
        const request = await dao.requestJoin({ memberId: req.user.userId, teamId: Number(req.params.teamId) });
        return res.status(201).json({ request, message: 'Your request is waiting for the team head.' });
    } catch (error) { return sendError(res, error); }
}
export async function decideTeamJoin(req, res) {
    const { decision } = req.body;
    if (!idIsValid(req.params.requestId) || !['approved', 'rejected'].includes(decision)) return badInput(res, 'Choose approve or reject for a valid request.');
    try {
        const request = await dao.decideJoinRequest({ headMemberId: req.user.userId, requestId: Number(req.params.requestId), decision });
        return res.json({ request });
    } catch (error) { return sendError(res, error); }
}
export async function leaveMemberTeam(req, res) {
    if (!idIsValid(req.params.teamId)) return badInput(res, 'Choose a valid team.');
    try {
        const result = await dao.leaveTeam({ memberId: req.user.userId, teamId: Number(req.params.teamId) });
        return res.json({ result });
    } catch (error) { return sendError(res, error); }
}
export async function getPendingTeams(req, res) {
    try { const teams = await dao.getPendingTeams(); return res.json({ teams }); }
    catch (error) { return sendError(res, error); }
}
export async function decideTeamApproval(req, res) {
    const { decision } = req.body;
    if (!idIsValid(req.params.teamId) || !['active', 'rejected'].includes(decision)) return badInput(res, 'Choose approve or reject for a valid team.');
    try {
        const team = await dao.decideTeam({ adminId: req.user.userId, teamId: Number(req.params.teamId), decision });
        return res.json({ team });
    } catch (error) { return sendError(res, error); }
}
export async function registerTeamForTournament(req, res) {
    if (!idIsValid(req.params.tournamentId) || !idIsValid(req.body.teamId)) return badInput(res, 'Choose a valid tournament and team.');
    try {
        const registration = await dao.registerTeamForTournament({ memberId: req.user.userId, tournamentId: Number(req.params.tournamentId), teamId: Number(req.body.teamId) });
        return res.status(201).json({ registration, message: 'Your complete team is registered for the tournament.' });
    } catch (error) { return sendError(res, error); }
}

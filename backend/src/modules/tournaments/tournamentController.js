import {
    addRosterMember as addRosterMemberInDb,
    cancelTournament as cancelTournamentInDb,
    createTournamentTeam as createTournamentTeamInDb,
    createTournament as createTournamentInDb,
    decideTeamJoinRequest as decideTeamJoinRequestInDb,
    getTeam,
    getTournament,
    joinTeam as joinTeamInDb,
    leaveTeam as leaveTeamInDb,
    listAllTeams,
    listMemberTeams,
    listTeamJoinRequests as listTeamJoinRequestsInDb,
    listTournaments,
    lookupMembersForTeam as lookupMembersForTeamInDb,
    requestJoinTournamentTeam as requestJoinTournamentTeamInDb,
    removeTeamMember as removeTeamMemberInDb,
    simulateTournamentMatch as simulateTournamentMatchInDb,
} from '../../data/tournamentDao.js';

const statuses = new Set(['open', 'full', 'in_progress', 'completed', 'cancelled']);
const ALLOWED_CAPACITIES = new Set([2, 4, 8, 16]);
const positiveId = value => /^\d+$/.test(String(value)) && Number(value) > 0;

function mapDomainError(error, mapping) {
    const match = Object.entries(mapping).find(([key]) => error.message?.includes(key));
    return match ? match[1] : null;
}

// ----------------------------------------------------------------------------
// TOURNAMENTS
// ----------------------------------------------------------------------------

export async function list(req, res) {
    const status = req.query.status || null;
    if (status && !statuses.has(status)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Invalid tournament status.' });
    }
    try {
        const tournaments = await listTournaments({ status });
        return res.json({ count: tournaments.length, tournaments });
    } catch (error) {
        console.error('Tournament list failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not retrieve tournaments.' });
    }
}

export async function detail(req, res) {
    if (!positiveId(req.params.tournamentId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Tournament ID must be a positive integer.' });
    }
    try {
        const tournament = await getTournament(Number(req.params.tournamentId));
        if (!tournament) {
            return res.status(404).json({ code: 'TOURNAMENT_NOT_FOUND', message: 'Tournament not found.' });
        }
        return res.json({ tournament });
    } catch (error) {
        console.error('Tournament detail failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not retrieve tournament details.' });
    }
}

export async function createTournament(req, res) {
    const body = req.body || {};
    const {
        sportId,
        name,
        entryFee = 0,
        maxTeams,
        teamSize = 5,
        prize = 0,
    } = body;

    if (
        !positiveId(sportId) ||
        typeof name !== 'string' ||
        !name.trim() ||
        name.trim().length > 150 ||
        !Number.isFinite(Number(entryFee)) ||
        Number(entryFee) < 0 || Number(entryFee) > 99999999.99 ||
        !ALLOWED_CAPACITIES.has(Number(maxTeams)) ||
        !Number.isInteger(Number(teamSize)) ||
        Number(teamSize) < 1 || Number(teamSize) > 11 ||
        !Number.isFinite(Number(prize)) ||
        Number(prize) < 0 || Number(prize) > 99999999.99
    ) {
        return res.status(400).json({
            code: 'VALIDATION_ERROR',
            message: 'Provide valid name, sport, capacity (2, 4, 8, or 16), team size (1–11), entry fee, and prize.',
        });
    }

    try {
        const tournament = await createTournamentInDb({
            adminUserId: req.user.userId,
            sportId: Number(sportId),
            name: name.trim(),
            entryFee: Number(entryFee),
            maxTeams: Number(maxTeams),
            teamSize: Number(teamSize),
            prize: Number(prize),
        });
        return res.status(201).json({ tournament });
    } catch (error) {
        const mapped = mapDomainError(error, {
            UNAUTHORIZED_ADMIN: [403, 'FORBIDDEN', 'Admin privileges required.'],
            TOURNAMENT_NAME_TAKEN: [409, 'TOURNAMENT_NAME_TAKEN', 'That tournament name is already in use.'],
            SPORT_NOT_FOUND: [404, 'SPORT_NOT_FOUND', 'Sport not found.'],
            INVALID_TOURNAMENT_CAPACITY: [400, 'INVALID_CAPACITY', 'Team capacity must be 2, 4, 8, or 16.'],
            INVALID_TEAM_SIZE: [400, 'INVALID_TEAM_SIZE', 'Team size must be between 1 and 11.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Tournament creation failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not create tournament.' });
    }
}

export async function updateTournamentStatus(req, res) {
    const { tournamentId } = req.params;
    const { status } = req.body || {};
    if (!positiveId(tournamentId) || status !== 'cancelled') {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Use the admin tournament workspace lifecycle actions to publish, schedule, complete, or cancel tournaments.' });
    }
    try {
        const result = await cancelTournamentInDb({ adminUserId: req.user.userId, tournamentId: Number(tournamentId) });
        return res.json({ result });
    } catch (error) {
        const mapped = mapDomainError(error, {
            TOURNAMENT_NOT_FOUND: [404, 'TOURNAMENT_NOT_FOUND', 'Tournament not found.'],
            TOURNAMENT_ALREADY_CANCELLED: [409, 'TOURNAMENT_ALREADY_CANCELLED', 'Tournament is already cancelled.'],
            TOURNAMENT_ALREADY_COMPLETED: [409, 'TOURNAMENT_ALREADY_COMPLETED', 'Completed tournaments cannot be cancelled.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Tournament cancellation failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not cancel tournament.' });
    }
}

export async function simulateMatch(req, res) {
    const { matchId } = req.params;
    const { courtId, refereeId, team1Score, team2Score } = req.body || {};
    if (!positiveId(matchId) || !positiveId(courtId) || !positiveId(refereeId) || !Number.isInteger(Number(team1Score)) || !Number.isInteger(Number(team2Score))) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Provide valid matchId, courtId, refereeId, team1Score, and team2Score.' });
    }
    if (Number(team1Score) === Number(team2Score)) {
        return res.status(400).json({ code: 'TIED_SCORE_NOT_ALLOWED', message: 'Ties are not allowed. Every match must have a winner.' });
    }
    try {
        const match = await simulateTournamentMatchInDb({
            adminUserId: req.user.userId,
            matchId: Number(matchId),
            courtId: Number(courtId),
            refereeId: Number(refereeId),
            team1Score: Number(team1Score),
            team2Score: Number(team2Score),
        });
        return res.json({ match });
    } catch (error) {
        console.error('Match simulation failed:', error.message);
        return res.status(error.status || 400).json({ code: error.code || 'MATCH_SIMULATE_FAILED', message: error.message || 'Could not simulate match.' });
    }
}

// ----------------------------------------------------------------------------
// TEAMS & ROSTERS
// ----------------------------------------------------------------------------

export async function allTeams(req, res) {
    try {
        const teams = await listAllTeams(req.user?.userId || null);
        return res.json({ count: teams.length, teams });
    } catch (error) {
        console.error('All teams list failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not retrieve teams.' });
    }
}

export async function myTeams(req, res) {
    try {
        const teams = await listMemberTeams(req.user.userId);
        return res.json({ count: teams.length, teams });
    } catch (error) {
        console.error('My teams list failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not retrieve your teams.' });
    }
}

export async function lookupMembers(req, res) {
    const query = String(req.query.q || '').trim();
    const tournamentId = req.query.tournamentId ? Number(req.query.tournamentId) : null;
    if (tournamentId && !positiveId(tournamentId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Invalid tournament.' });
    }
    try {
        const members = await lookupMembersForTeamInDb({
            query,
            tournamentId,
            excludeMemberId: req.user.userId,
        });
        return res.json({ count: members.length, members });
    } catch (error) {
        console.error('Member lookup failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not search members.' });
    }
}

export async function teamDetail(req, res) {
    if (!positiveId(req.params.teamId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Team ID must be a positive integer.' });
    }
    try {
        const team = await getTeam(Number(req.params.teamId));
        if (!team) {
            return res.status(404).json({ code: 'TEAM_NOT_FOUND', message: 'Team not found.' });
        }
        return res.json({ team });
    } catch (error) {
        console.error('Team detail failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not retrieve team details.' });
    }
}

export async function createTournamentScopedTeam(req, res) {
    const tournamentId = Number(req.params.tournamentId);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawRoster = Array.isArray(req.body?.rosterMemberIds) ? req.body.rosterMemberIds : [];
    const rosterMemberIds = [...new Set(rawRoster.map(Number).filter(id => Number.isInteger(id) && id > 0 && id !== req.user.userId))];

    if (!positiveId(tournamentId) || !name || name.length > 100) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Enter a team name of up to 100 characters.' });
    }
    try {
        const team = await createTournamentTeamInDb({
            tournamentId,
            memberId: req.user.userId,
            name,
            rosterMemberIds,
        });
        return res.status(201).json({ team });
    } catch (error) {
        const mapped = mapDomainError(error, {
            MEMBER_NOT_FOUND: [403, 'MEMBER_NOT_FOUND', 'Only member accounts can register a team.'],
            TOURNAMENT_NOT_FOUND: [404, 'TOURNAMENT_NOT_FOUND', 'Tournament not found.'],
            TOURNAMENT_CLOSED: [409, 'TOURNAMENT_CLOSED', 'Registration is closed for this tournament.'],
            MEMBER_ALREADY_ON_TOURNAMENT_TEAM: [409, 'MEMBER_ALREADY_ON_TOURNAMENT_TEAM', 'One of the selected members (or you) is already on a team in this tournament.'],
            TOURNAMENT_JOIN_REQUEST_PENDING: [409, 'TOURNAMENT_JOIN_REQUEST_PENDING', 'You already have a team join request waiting in this tournament.'],
            TOURNAMENT_TEAM_LIMIT_REACHED: [409, 'TOURNAMENT_TEAM_LIMIT_REACHED', 'This tournament is already full.'],
            ROSTER_SIZE_MISMATCH: [400, 'ROSTER_SIZE_MISMATCH', 'Your team roster must exactly match the tournament team size before registering.'],
            ROSTER_EXCEEDS_TEAM_SIZE: [400, 'ROSTER_EXCEEDS_TEAM_SIZE', 'Your roster exceeds the tournament team size.'],
            ROSTER_MEMBER_INVALID: [400, 'ROSTER_MEMBER_INVALID', 'One or more selected roster members are not valid member accounts.'],
            INVALID_ROSTER_MEMBER: [400, 'ROSTER_MEMBER_INVALID', 'One or more selected roster members are not valid member accounts.'],
            ROSTER_MEMBER_NOT_FOUND: [400, 'ROSTER_MEMBER_INVALID', 'One or more selected roster members are not valid member accounts.'],
            DUPLICATE_ROSTER_MEMBER: [400, 'DUPLICATE_ROSTER_MEMBER', 'Choose each teammate only once and do not select yourself.'],
            INSUFFICIENT_WALLET_BALANCE: [402, 'INSUFFICIENT_WALLET_BALANCE', 'Your wallet balance is too low to pay the team entry fee.'],
            HEAD_ADMIN_NOT_FOUND: [503, 'HEAD_ADMIN_NOT_FOUND', 'The head admin account is not configured to receive entry fees.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        if ([2601, 2627].includes(Number(error.number))) {
            return res.status(409).json({ code: 'TEAM_NAME_TAKEN', message: 'A team with this name already exists in this tournament. Choose another name.' });
        }
        console.error('Tournament team creation failed:', {
            message: error.message,
            number: error.number,
            procedure: error.procName,
            state: error.state,
        });
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not register team.' });
    }
}

export async function addMemberToRoster(req, res) {
    const teamId = Number(req.params.teamId);
    const memberId = Number(req.body?.memberId);
    if (!positiveId(teamId) || !positiveId(memberId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Select a valid team and member.' });
    }
    try {
        const result = await addRosterMemberInDb({
            teamId,
            leaderMemberId: req.user.userId,
            memberId,
        });
        return res.status(201).json(result);
    } catch (error) {
        const mapped = mapDomainError(error, {
            TEAM_NOT_FOUND: [404, 'TEAM_NOT_FOUND', 'Team not found.'],
            TEAM_LEADER_REQUIRED: [403, 'TEAM_LEADER_REQUIRED', 'Only the team leader can manage the roster.'],
            TOURNAMENT_CLOSED: [409, 'TOURNAMENT_CLOSED', 'Registration is closed; roster changes are locked.'],
            MEMBER_NOT_FOUND: [404, 'MEMBER_NOT_FOUND', 'Selected member account not found.'],
            ALREADY_TEAM_MEMBER: [409, 'ALREADY_TEAM_MEMBER', 'This member is already on your team.'],
            MEMBER_ALREADY_ON_TOURNAMENT_TEAM: [409, 'MEMBER_ALREADY_ON_TOURNAMENT_TEAM', 'This member already belongs to another team in this tournament.'],
            TEAM_CAPACITY_FULL: [409, 'TEAM_CAPACITY_FULL', 'Your team roster is already full.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Add roster member failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not add member to roster.' });
    }
}

export async function requestJoinTournamentTeam(req, res) {
    const tournamentId = Number(req.params.tournamentId);
    const teamId = Number(req.params.teamId);
    if (!positiveId(tournamentId) || !positiveId(teamId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a valid tournament and team.' });
    }
    try {
        const request = await requestJoinTournamentTeamInDb({ tournamentId, teamId, memberId: req.user.userId });
        return res.status(201).json({ request });
    } catch (error) {
        const mapped = mapDomainError(error, {
            TOURNAMENT_NOT_FOUND: [404, 'TOURNAMENT_NOT_FOUND', 'Tournament not found.'],
            TOURNAMENT_CLOSED: [409, 'TOURNAMENT_CLOSED', 'Registration is closed for this tournament.'],
            TOURNAMENT_TEAM_NOT_FOUND: [404, 'TOURNAMENT_TEAM_NOT_FOUND', 'That team is not part of this tournament.'],
            ALREADY_TEAM_MEMBER: [409, 'ALREADY_TEAM_MEMBER', 'You are already on this team.'],
            MEMBER_ALREADY_ON_TOURNAMENT_TEAM: [409, 'MEMBER_ALREADY_ON_TOURNAMENT_TEAM', 'You already belong to a team in this tournament.'],
            TOURNAMENT_TEAM_FULL: [409, 'TOURNAMENT_TEAM_FULL', 'This team is full.'],
            JOIN_REQUEST_PENDING: [409, 'JOIN_REQUEST_PENDING', 'Your request is already waiting for the team leader.'],
            TOURNAMENT_JOIN_REQUEST_PENDING: [409, 'TOURNAMENT_JOIN_REQUEST_PENDING', 'You already have a team join request waiting in this tournament.'],
            MEMBER_NOT_FOUND: [403, 'MEMBER_NOT_FOUND', 'Only member accounts can join a team.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Tournament team join request failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not request to join this team.' });
    }
}

export async function joinTeam(req, res) {
    if (!positiveId(req.params.teamId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Team ID must be a positive integer.' });
    }
    try {
        const result = await joinTeamInDb({ teamId: Number(req.params.teamId), memberId: req.user.userId });
        if (result.status === 'pending') return res.status(202).json({ request: result });
        return res.status(201).json({ membership: result });
    } catch (error) {
        const mapped = mapDomainError(error, {
            TEAM_NOT_FOUND: [404, 'TEAM_NOT_FOUND', 'Team not found.'],
            ALREADY_TEAM_MEMBER: [409, 'ALREADY_TEAM_MEMBER', 'You already belong to this team.'],
            JOIN_REQUEST_PENDING: [409, 'JOIN_REQUEST_PENDING', 'Your request to join this team is already waiting for the leader.'],
            MEMBER_NOT_FOUND: [403, 'MEMBER_NOT_FOUND', 'Only member accounts can join teams.'],
            MEMBER_ALREADY_ON_TOURNAMENT_TEAM: [409, 'MEMBER_ALREADY_ON_TOURNAMENT_TEAM', 'You already belong to a team in this tournament.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Team join failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not join team.' });
    }
}

export async function listTeamJoinRequests(req, res) {
    if (!positiveId(req.params.teamId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Team ID must be a positive integer.' });
    }
    try {
        const requests = await listTeamJoinRequestsInDb({
            teamId: Number(req.params.teamId),
            leaderMemberId: req.user.userId,
        });
        return res.json({ count: requests.length, requests });
    } catch (error) {
        const mapped = mapDomainError(error, {
            TEAM_NOT_FOUND: [404, 'TEAM_NOT_FOUND', 'Team not found.'],
            TEAM_LEADER_REQUIRED: [403, 'TEAM_LEADER_REQUIRED', 'Only this team’s leader can review join requests.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Team join requests failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not retrieve team join requests.' });
    }
}

export async function decideTeamJoinRequest(req, res) {
    if (!positiveId(req.params.teamId) || !positiveId(req.params.requestId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Team and join request IDs must be positive integers.' });
    }
    const decision = req.body?.decision;
    if (!['approved', 'rejected'].includes(decision)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Decision must be approved or rejected.' });
    }
    try {
        const request = await decideTeamJoinRequestInDb({
            teamId: Number(req.params.teamId),
            requestId: Number(req.params.requestId),
            leaderMemberId: req.user.userId,
            decision,
        });
        return res.json({ request });
    } catch (error) {
        const mapped = mapDomainError(error, {
            TEAM_NOT_FOUND: [404, 'TEAM_NOT_FOUND', 'Team not found.'],
            TEAM_LEADER_REQUIRED: [403, 'TEAM_LEADER_REQUIRED', 'Only this team’s leader can review join requests.'],
            JOIN_REQUEST_NOT_PENDING: [409, 'JOIN_REQUEST_NOT_PENDING', 'This join request has already been reviewed.'],
            ALREADY_TEAM_MEMBER: [409, 'ALREADY_TEAM_MEMBER', 'This member already belongs to the team.'],
            MEMBER_ALREADY_ON_TOURNAMENT_TEAM: [409, 'MEMBER_ALREADY_ON_TOURNAMENT_TEAM', 'This member already belongs to a team in this tournament.'],
            TEAM_CAPACITY_FULL: [409, 'TEAM_CAPACITY_FULL', 'This team has reached its member limit.'],
            TOURNAMENT_CLOSED: [409, 'TOURNAMENT_CLOSED', 'This tournament is no longer accepting team changes.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Team join request decision failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not review team join request.' });
    }
}

export async function leaveTeam(req, res) {
    if (!positiveId(req.params.teamId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Team ID must be a positive integer.' });
    }
    try {
        const result = await leaveTeamInDb({ teamId: Number(req.params.teamId), memberId: req.user.userId });
        return res.json(result);
    } catch (error) {
        const mapped = mapDomainError(error, {
            TEAM_NOT_FOUND: [404, 'TEAM_NOT_FOUND', 'Team not found.'],
            NOT_TEAM_MEMBER: [404, 'NOT_TEAM_MEMBER', 'You are not a member of this team.'],
            TEAM_HAS_MEMBERS: [409, 'TEAM_HAS_MEMBERS', 'Remove all other team members before leaving as the leader.'],
            LEADER_CANNOT_LEAVE_WITH_MEMBERS: [409, 'LEADER_CANNOT_LEAVE_WITH_MEMBERS', 'Team creator cannot leave while other members are still on the team.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Team leave failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not leave team.' });
    }
}

export async function removeTeamMember(req, res) {
    if (!positiveId(req.params.teamId) || !positiveId(req.params.memberId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Team and member IDs must be positive integers.' });
    }
    try {
        const result = await removeTeamMemberInDb({
            teamId: Number(req.params.teamId),
            leaderMemberId: req.user.userId,
            memberId: Number(req.params.memberId),
        });
        return res.json(result);
    } catch (error) {
        const mapped = mapDomainError(error, {
            TEAM_NOT_FOUND: [404, 'TEAM_NOT_FOUND', 'Team not found or no longer has a leader.'],
            TEAM_LEADER_REQUIRED: [403, 'TEAM_LEADER_REQUIRED', 'Only this team’s leader can remove a member.'],
            NOT_TEAM_MEMBER: [404, 'NOT_TEAM_MEMBER', 'That user is not a member of this team.'],
            LEADER_CANNOT_BE_REMOVED: [409, 'LEADER_CANNOT_BE_REMOVED', 'The leader cannot remove themselves; use Leave team instead.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Team member removal failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not remove team member.' });
    }
}

<<<<<<< HEAD
import {
    createTeam as createTeamInDb,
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
    recordMatchResult as recordMatchResultInDb,
    registerTeam,
    scheduleMatch as scheduleMatchInDb,
    updateTournamentStatus as updateTournamentStatusInDb,
} from '../../data/tournamentDao.js';

const statuses = new Set(['upcoming', 'in_progress', 'completed', 'cancelled']);
const matchStatuses = new Set(['scheduled', 'in_progress', 'completed', 'cancelled']);
const formatsMap = {
    single_elimination: 'Single Elimination',
    'Single Elimination': 'Single Elimination',
    round_robin: 'Round Robin',
    'Round Robin': 'Round Robin',
    league: 'League',
    League: 'League',
};

const positiveId = value => /^\d+$/.test(String(value)) && Number(value) > 0;
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
const validTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value);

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
    const { sportId, name, startDate, endDate, format, entryFee = 0, maxTeams, prize = 0 } = body;
    const normalizedFormat = formatsMap[format];

    if (
        !positiveId(sportId) ||
        typeof name !== 'string' ||
        !name.trim() ||
        name.trim().length > 150 ||
        !validDate(startDate) ||
        !validDate(endDate) ||
        endDate < startDate ||
        !normalizedFormat ||
        !Number.isFinite(Number(entryFee)) ||
        Number(entryFee) < 0 ||
        !Number.isInteger(Number(maxTeams)) ||
        Number(maxTeams) < 2 ||
        !Number.isFinite(Number(prize)) ||
        Number(prize) < 0
    ) {
        return res.status(400).json({
            code: 'VALIDATION_ERROR',
            message: 'Provide valid sportId, name, dates (endDate >= startDate), format (Single Elimination / Round Robin / League), non-negative entryFee & prize, and maxTeams >= 2.',
        });
    }

    try {
        const tournament = await createTournamentInDb({
            adminUserId: req.user.userId,
            sportId: Number(sportId),
            name: name.trim(),
            startDate,
            endDate,
            format: normalizedFormat,
            entryFee: Number(entryFee),
            maxTeams: Number(maxTeams),
            prize: Number(prize),
        });
        return res.status(201).json({ tournament });
    } catch (error) {
        const mapped = mapDomainError(error, {
            UNAUTHORIZED_ADMIN: [403, 'FORBIDDEN', 'Admin privileges required.'],
            TOURNAMENT_NAME_TAKEN: [409, 'TOURNAMENT_NAME_TAKEN', 'That tournament name is already in use.'],
            SPORT_NOT_FOUND: [404, 'SPORT_NOT_FOUND', 'Sport not found.'],
            INVALID_DATE_RANGE: [400, 'VALIDATION_ERROR', 'End date must be on or after start date.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Tournament creation failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not create tournament.' });
    }
}

export async function updateTournamentStatus(req, res) {
    const { tournamentId } = req.params;
    const { status, winnerTeamId = null } = req.body || {};
    if (!positiveId(tournamentId) || !statuses.has(status) || (winnerTeamId !== null && winnerTeamId !== '' && !positiveId(winnerTeamId))) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Valid tournamentId, status, and optional winnerTeamId are required.' });
    }

    try {
        const tournament = await updateTournamentStatusInDb({
            adminUserId: req.user.userId,
            tournamentId: Number(tournamentId),
            status,
            winnerTeamId: winnerTeamId ? Number(winnerTeamId) : null,
        });
        return res.json({ tournament });
    } catch (error) {
        const mapped = mapDomainError(error, {
            UNAUTHORIZED_ADMIN: [403, 'FORBIDDEN', 'Admin privileges required.'],
            TOURNAMENT_NOT_FOUND: [404, 'TOURNAMENT_NOT_FOUND', 'Tournament not found.'],
            WINNER_TEAM_NOT_REGISTERED: [400, 'WINNER_TEAM_NOT_REGISTERED', 'Winner team must be registered in this tournament.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Tournament status update failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not update tournament status.' });
    }
}

export async function register(req, res) {
    const { tournamentId } = req.params;
    const { teamId } = req.body || {};
    if (!positiveId(tournamentId) || !positiveId(teamId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Valid tournamentId and teamId are required.' });
    }
    try {
        const registration = await registerTeam({
            tournamentId: Number(tournamentId),
            teamId: Number(teamId),
            memberId: req.user.userId,
        });
        return res.status(201).json({ registration });
    } catch (error) {
        const mapped = mapDomainError(error, {
            TOURNAMENT_NOT_FOUND: [404, 'TOURNAMENT_NOT_FOUND', 'Tournament not found.'],
            TOURNAMENT_CLOSED: [409, 'TOURNAMENT_CLOSED', 'Tournament is not open for registration (must be upcoming).'],
            TEAM_NOT_FOUND: [404, 'TEAM_NOT_FOUND', 'Team not found.'],
            TEAM_ACCESS_DENIED: [403, 'TEAM_ACCESS_DENIED', 'Only the team creator (or a member of a club-seeded team) can register this team.'],
            ALREADY_REGISTERED: [409, 'ALREADY_REGISTERED', 'This team is already registered in this tournament.'],
            TOURNAMENT_FULL: [409, 'TOURNAMENT_FULL', 'Tournament has reached its maximum team limit.'],
            INSUFFICIENT_WALLET_BALANCE: [402, 'INSUFFICIENT_WALLET_BALANCE', 'Insufficient wallet balance to pay the tournament entry fee.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Tournament registration failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not register team.' });
    }
}

export async function scheduleMatch(req, res) {
    const { tournamentId } = req.params;
    const {
        courtId,
        team1Id,
        team2Id,
        round,
        matchDate,
        startTime,
        endTime,
        refereeId,
    } = req.body || {};

    if (
        !positiveId(tournamentId) ||
        !positiveId(courtId) ||
        !positiveId(team1Id) ||
        !positiveId(team2Id) ||
        typeof round !== 'string' ||
        !round.trim() ||
        !validDate(matchDate) ||
        !validTime(startTime) ||
        !validTime(endTime) ||
        !positiveId(refereeId)
    ) {
        return res.status(400).json({
            code: 'VALIDATION_ERROR',
            message: 'Provide valid courtId, team1Id, team2Id, round, matchDate, startTime, endTime, and a specific refereeId.',
        });
    }

    try {
        const match = await scheduleMatchInDb({
            adminUserId: req.user.userId,
            tournamentId: Number(tournamentId),
            courtId: Number(courtId),
            team1Id: Number(team1Id),
            team2Id: Number(team2Id),
            round: round.trim(),
            matchDate,
            startTime,
            endTime,
            refereeId: Number(refereeId),
        });
        return res.status(201).json({ match });
    } catch (error) {
        const mapped = mapDomainError(error, {
            UNAUTHORIZED_ADMIN: [403, 'FORBIDDEN', 'Admin privileges required.'],
            TOURNAMENT_NOT_FOUND: [404, 'TOURNAMENT_NOT_FOUND', 'Tournament not found.'],
            TOURNAMENT_NOT_ACTIVE: [409, 'TOURNAMENT_NOT_ACTIVE', 'Cannot schedule matches for a completed or cancelled tournament.'],
            SAME_TEAM_NOT_ALLOWED: [400, 'SAME_TEAM_NOT_ALLOWED', 'Team 1 and Team 2 must be different teams.'],
            INVALID_TIME_RANGE: [400, 'INVALID_TIME_RANGE', 'Match end time must be after start time.'],
            MATCH_DATE_OUT_OF_RANGE: [400, 'MATCH_DATE_OUT_OF_RANGE', 'Match date must fall within the tournament start and end dates.'],
            TEAM_NOT_REGISTERED: [400, 'TEAM_NOT_REGISTERED', 'Both teams must be registered in this tournament before scheduling a match.'],
            COURT_NOT_FOUND: [404, 'COURT_NOT_FOUND', 'Court not found.'],
            COURT_NOT_AVAILABLE: [409, 'COURT_NOT_AVAILABLE', 'Selected court is currently not available.'],
            COURT_SPORT_MISMATCH: [400, 'COURT_SPORT_MISMATCH', 'Selected court must match the tournament sport.'],
            COURT_UNDER_MAINTENANCE: [409, 'COURT_UNDER_MAINTENANCE', 'Court is blocked for maintenance during that time.'],
            SLOT_ALREADY_BOOKED: [409, 'SLOT_ALREADY_BOOKED', 'Court already has a confirmed booking during that time.'],
            SLOT_BLOCKED_TRAINING: [409, 'SLOT_BLOCKED_TRAINING', 'Court has a scheduled training session during that time.'],
            SLOT_BLOCKED_MATCH: [409, 'SLOT_BLOCKED_MATCH', 'Court already has another match scheduled during that time.'],
            SLOT_ALREADY_HELD: [409, 'SLOT_ALREADY_HELD', 'Court has an active booking hold during that time.'],
            REFEREE_NOT_FOUND: [404, 'REFEREE_NOT_FOUND', 'Referee not found.'],
            REFEREE_UNAVAILABLE: [409, 'REFEREE_UNAVAILABLE', 'Selected referee is currently marked unavailable.'],
            REFEREE_SPORT_MISMATCH: [400, 'REFEREE_SPORT_MISMATCH', 'Referee must specialize in the tournament sport.'],
            REFEREE_CONFLICT: [409, 'REFEREE_CONFLICT', 'Selected referee already officiates another booking or match during that time.'],
            REFEREE_REQUIRED: [400, 'REFEREE_REQUIRED', 'Every tournament match must have a referee selected by the admin.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Match scheduling failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not schedule match.' });
    }
}

export async function recordMatchResult(req, res) {
    const { matchId } = req.params;
    const { result = null, winnerTeamId = null, status = 'completed' } = req.body || {};

    if (!positiveId(matchId) || !matchStatuses.has(status) || (winnerTeamId !== null && winnerTeamId !== '' && !positiveId(winnerTeamId))) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Valid matchId, status, and optional winnerTeamId are required.' });
    }

    try {
        const match = await recordMatchResultInDb({
            adminUserId: req.user.userId,
            matchId: Number(matchId),
            result: typeof result === 'string' ? result.trim() : null,
            winnerTeamId: winnerTeamId ? Number(winnerTeamId) : null,
            status,
        });
        return res.json({ match });
    } catch (error) {
        const mapped = mapDomainError(error, {
            UNAUTHORIZED_ADMIN: [403, 'FORBIDDEN', 'Admin privileges required.'],
            MATCH_NOT_FOUND: [404, 'MATCH_NOT_FOUND', 'Match not found.'],
            INVALID_MATCH_WINNER: [400, 'INVALID_MATCH_WINNER', 'Winner must be one of the two teams playing in this match.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Match result update failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not update match result.' });
    }
}

// ----------------------------------------------------------------------------
// TEAMS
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

export async function createTeam(req, res) {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name || name.length > 100) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Team name is required and must be at most 100 characters.' });
    }
    try {
        const team = await createTeamInDb({ name, memberId: req.user.userId });
        return res.status(201).json({ team });
    } catch (error) {
        const mapped = mapDomainError(error, {
            TEAM_NAME_TAKEN: [409, 'TEAM_NAME_TAKEN', 'That team name is already in use.'],
            MEMBER_NOT_FOUND: [403, 'MEMBER_NOT_FOUND', 'Only member accounts can create teams.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Team creation failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not create team.' });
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
            LEADER_CANNOT_LEAVE_WITH_MEMBERS: [409, 'LEADER_CANNOT_LEAVE_WITH_MEMBERS', 'Team creator cannot leave while other members are still on the team.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Team leave failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not leave team.' });
    }
=======
import * as dao from '../../data/tournamentDao.js';

const positiveId = (value) => Number.isInteger(Number(value)) && Number(value) > 0;
const fail = (res, status, code, message) => res.status(status).json({ code, message });
const serverFail = (res, error) => {
    const errorNumber = Number(error.number || error.code);
    const known = errorNumber >= 51001 && errorNumber <= 51018;
    return fail(res, known ? 400 : 500, known ? 'VALIDATION_ERROR' : 'SERVER_ERROR', known ? error.message : 'Tournament data could not be saved.');
};

export async function getWorkspace(req, res) {
    try { return res.json(await dao.getTournamentWorkspace()); }
    catch (error) { return serverFail(res, error); }
}
export async function saveTournament(req, res) {
    const b = req.body;
    const creating = !req.params.tournamentId;
    if ((creating && (!b.name?.trim() || !positiveId(b.sportId) || !b.startDate || !b.endDate || !b.format || b.entryFee === undefined || b.maxTeams === undefined || b.prize === undefined)) ||
        (b.name !== undefined && (typeof b.name !== 'string' || !b.name.trim())) ||
        (b.sportId !== undefined && !positiveId(b.sportId)) ||
        (b.startDate !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(b.startDate)) ||
        (b.endDate !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(b.endDate)) ||
        (b.startDate && b.endDate && b.endDate < b.startDate) ||
        (b.format !== undefined && !['Single Elimination','Double Elimination','Round Robin'].includes(b.format)) ||
        (b.entryFee !== undefined && (!Number.isFinite(Number(b.entryFee)) || Number(b.entryFee) < 0)) ||
        (b.maxTeams !== undefined && (!Number.isInteger(Number(b.maxTeams)) || Number(b.maxTeams) < 2)) ||
        (b.prize !== undefined && (!Number.isFinite(Number(b.prize)) || Number(b.prize) < 0)) ||
        (b.winnerTeamId !== undefined && b.winnerTeamId !== null && !positiveId(b.winnerTeamId)) ||
        (b.status && !['upcoming','in_progress','completed','cancelled'].includes(b.status))) {
        return fail(res, 400, 'VALIDATION_ERROR', 'Enter a name, sport, valid dates, non-negative fees, and a team limit of at least two.');
    }
    try {
        if (req.params.tournamentId && !positiveId(req.params.tournamentId)) return fail(res, 400, 'VALIDATION_ERROR', 'Choose a valid tournament.');
        const tournament = await dao.saveTournament({ ...b, tournamentId: req.params.tournamentId || null, name: b.name?.trim(), entryFee: b.entryFee === undefined ? undefined : Number(b.entryFee), maxTeams: b.maxTeams === undefined ? undefined : Number(b.maxTeams), prize: b.prize === undefined ? undefined : Number(b.prize) });
        return res.status(req.params.tournamentId ? 200 : 201).json({ tournament });
    } catch (error) { return serverFail(res, error); }
}
export async function addMatch(req, res) {
    const b = req.body;
    if (!positiveId(req.params.tournamentId) || !positiveId(b.team1Id) || !positiveId(b.team2Id) || !positiveId(b.courtId) ||
        (b.refereeId && !positiveId(b.refereeId)) || !b.round?.trim() || !b.matchDate || !b.startTime || !b.endTime) {
        return fail(res, 400, 'VALIDATION_ERROR', 'Complete the match details and select valid teams, court, and time.');
    }
    try { return res.status(201).json({ match: await dao.createMatch({ ...b, tournamentId: Number(req.params.tournamentId), round: b.round.trim() }) }); }
    catch (error) { return serverFail(res, error); }
}
export async function saveMatchResult(req, res) {
    const b = req.body;
    if (!positiveId(req.params.matchId) || !b.result?.trim() || (b.winnerTeamId && !positiveId(b.winnerTeamId)) || !['completed','in_progress','cancelled'].includes(b.status)) {
        return fail(res, 400, 'VALIDATION_ERROR', 'Enter a result and choose a valid match status and winner.');
    }
    try { return res.json({ match: await dao.recordMatch(Number(req.params.matchId), { ...b, result: b.result.trim(), winnerTeamId: b.winnerTeamId ? Number(b.winnerTeamId) : null }) }); }
    catch (error) { return serverFail(res, error); }
}
export async function addReferee(req, res) {
    const b = req.body;
    if (!b.firstName?.trim() || !b.lastName?.trim() || !b.phone?.trim() || !positiveId(b.sportId) || !Number.isFinite(Number(b.salary)) || Number(b.salary) < 0) {
        return fail(res, 400, 'VALIDATION_ERROR', 'Complete the referee details with a valid sport and salary.');
    }
    try { return res.status(201).json({ referee: await dao.createReferee({ ...b, salary: Number(b.salary) }) }); }
    catch (error) { return serverFail(res, error); }
}
export async function changeRefereeAvailability(req, res) {
    if (!positiveId(req.params.refereeId) || typeof req.body.isAvailable !== 'boolean') return fail(res, 400, 'VALIDATION_ERROR', 'Choose a valid availability status.');
    try { return res.json({ referee: await dao.setRefereeAvailability(Number(req.params.refereeId), req.body.isAvailable) }); }
    catch (error) { return serverFail(res, error); }
>>>>>>> feature/admin-tournament-management
}

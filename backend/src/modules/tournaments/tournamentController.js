import {
    createTeam as createTeamInDb,
    createTournamentTeam as createTournamentTeamInDb,
    createTournament as createTournamentInDb,
    deleteAdminTournament as deleteTournamentInDb,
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
    requestJoinTournamentTeam as requestJoinTournamentTeamInDb,
    removeTeamMember as removeTeamMemberInDb,
    scheduleMatch as scheduleMatchInDb,
    updateTournamentStatus as updateTournamentStatusInDb,
} from '../../data/tournamentDao.js';

const statuses = new Set(['upcoming', 'in_progress', 'completed', 'cancelled']);
const matchStatuses = new Set(['scheduled', 'in_progress', 'completed', 'cancelled']);
const formatsMap = {
    single_elimination: 'Single Elimination',
    'Single Elimination': 'Single Elimination',
    double_elimination: 'Double Elimination',
    'Double Elimination': 'Double Elimination',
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
    const { sportId, name, startDate, endDate, format, entryFee = 0, maxTeams, teamSize = 5, prize = 0 } = body;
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
        Number(entryFee) < 0 || Number(entryFee) > 99999999.99 ||
        !Number.isInteger(Number(maxTeams)) ||
        Number(maxTeams) < 2 ||
        !Number.isInteger(Number(teamSize)) ||
        Number(teamSize) < 2 || Number(teamSize) > 50 ||
        !Number.isFinite(Number(prize)) ||
        Number(prize) < 0 || Number(prize) > 99999999.99
    ) {
        return res.status(400).json({
            code: 'VALIDATION_ERROR',
            message: 'Provide valid sportId, name, dates (endDate >= startDate), format (Single Elimination / Double Elimination / Round Robin / League), entryFee and prize between 0 and 99,999,999.99 EGP, and maxTeams >= 2.',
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
            teamSize: Number(teamSize),
            prize: Number(prize),
        });
        return res.status(201).json({ tournament });
    } catch (error) {
        const mapped = mapDomainError(error, {
            UNAUTHORIZED_ADMIN: [403, 'FORBIDDEN', 'Admin privileges required.'],
            TOURNAMENT_NAME_TAKEN: [409, 'TOURNAMENT_NAME_TAKEN', 'That tournament name is already in use.'],
            SPORT_NOT_FOUND: [404, 'SPORT_NOT_FOUND', 'Sport not found.'],
            INVALID_DATE_RANGE: [400, 'VALIDATION_ERROR', 'End date must be on or after start date.'],
            INVALID_TOURNAMENT_PARAMS: [400, 'VALIDATION_ERROR', 'Team limit, team size, entry fee, or prize is outside the allowed range.'],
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

    if (status === 'cancelled') {
        try {
            const result = await deleteTournamentInDb(Number(tournamentId));
            return res.json({ result });
        } catch (error) {
            const mapped = mapDomainError(error, {
                TOURNAMENT_NOT_FOUND: [404, 'TOURNAMENT_NOT_FOUND', 'Tournament not found.'],
                'A registered team has no leader account to refund.': [409, 'REFUND_LEADER_MISSING', 'A team has no leader account to refund.'],
            });
            if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
            console.error('Tournament cancellation failed:', error.message);
            return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not cancel tournament.' });
        }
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
            TOURNAMENT_NOT_STARTED: [400, 'TOURNAMENT_NOT_STARTED', 'Tournament winner cannot be selected before the tournament start date.'],
            WINNER_TEAM_NOT_REGISTERED: [400, 'WINNER_TEAM_NOT_REGISTERED', 'Winner team must be registered in this tournament.'],
            USE_ADMIN_TOURNAMENT_WORKSPACE: [409, 'USE_ADMIN_TOURNAMENT_WORKSPACE', 'Record a tournament winner in the admin tournament workspace so the prize and team archive are handled together.'],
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
            TOURNAMENT_CLOSED: [409, 'TOURNAMENT_CLOSED', 'Tournament is not accepting registrations. Registration closes after its end date or once a winner is recorded.'],
            TEAM_NOT_FOUND: [404, 'TEAM_NOT_FOUND', 'Team not found.'],
            TEAM_SPORT_MISMATCH: [400, 'TEAM_SPORT_MISMATCH', 'Choose a team that matches the tournament sport.'],
            TEAM_ACCESS_DENIED: [403, 'TEAM_ACCESS_DENIED', 'Only the team creator (or a member of a club-seeded team) can register this team.'],
            ALREADY_REGISTERED: [409, 'ALREADY_REGISTERED', 'This team is already registered in this tournament.'],
            TOURNAMENT_FULL: [409, 'TOURNAMENT_FULL', 'Tournament has reached its maximum team limit.'],
            TEAM_NOT_FULL: [409, 'TEAM_NOT_FULL', 'Fill all team places before registering it in the tournament.'],
            TEAM_NOT_ACCEPTING_MEMBERS: [409, 'TEAM_NOT_ACCEPTING_MEMBERS', 'This team is no longer active.'],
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
            MATCH_DATE_IN_PAST: [400, 'MATCH_DATE_IN_PAST', 'A match cannot be scheduled in the past.'],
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
    const sportId = Number(req.body?.sportId);
    if (!name || name.length > 100) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Team name is required and must be at most 100 characters.' });
    }
    if (!positiveId(sportId)) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a valid sport.' });
    try {
        const team = await createTeamInDb({ name, sportId, memberId: req.user.userId });
        return res.status(201).json({ team });
    } catch (error) {
        const mapped = mapDomainError(error, {
            TEAM_NAME_TAKEN: [409, 'TEAM_NAME_TAKEN', 'That team name is already in use.'],
            MEMBER_NOT_FOUND: [403, 'MEMBER_NOT_FOUND', 'Only member accounts can create teams.'],
            SPORT_NOT_FOUND: [404, 'SPORT_NOT_FOUND', 'Choose an existing sport.'],
            SPORT_TEAM_MEMBERSHIP_EXISTS: [409, 'SPORT_TEAM_MEMBERSHIP_EXISTS', 'Leave your current team in this sport before creating or joining another one.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        console.error('Team creation failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not create team.' });
    }
}

export async function createTournamentScopedTeam(req, res) {
    const tournamentId = Number(req.params.tournamentId);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!positiveId(tournamentId) || !name || name.length > 100) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Enter a team name of up to 100 characters.' });
    }
    try {
        const team = await createTournamentTeamInDb({ tournamentId, memberId: req.user.userId, name });
        return res.status(201).json({ team });
    } catch (error) {
        const mapped = mapDomainError(error, {
            MEMBER_NOT_FOUND: [403, 'MEMBER_NOT_FOUND', 'Only member accounts can create a team.'],
            TOURNAMENT_NOT_FOUND: [404, 'TOURNAMENT_NOT_FOUND', 'Tournament not found.'],
            TOURNAMENT_CLOSED: [409, 'TOURNAMENT_CLOSED', 'This tournament is not accepting teams. Registration closes after its end date or once a winner is recorded.'],
            MEMBER_ALREADY_ON_TOURNAMENT_TEAM: [409, 'MEMBER_ALREADY_ON_TOURNAMENT_TEAM', 'You already belong to a team in this tournament.'],
            TOURNAMENT_JOIN_REQUEST_PENDING: [409, 'TOURNAMENT_JOIN_REQUEST_PENDING', 'You already have a team join request waiting in this tournament.'],
            TOURNAMENT_TEAM_LIMIT_REACHED: [409, 'TOURNAMENT_TEAM_LIMIT_REACHED', 'This tournament has reached its team limit.'],
            INSUFFICIENT_WALLET_BALANCE: [402, 'INSUFFICIENT_WALLET_BALANCE', 'Your wallet balance is too low to pay the tournament entry fee.'],
        });
        if (mapped) return res.status(mapped[0]).json({ code: mapped[1], message: mapped[2] });
        if ([2601, 2627].includes(Number(error.number))) {
            return res.status(409).json({ code: 'TEAM_NAME_TAKEN', message: 'A team with this name already exists in this tournament. Choose another name.' });
        }
        if ([207, 208, 2812].includes(Number(error.number))) {
            return res.status(503).json({ code: 'TOURNAMENT_DB_UPDATE_REQUIRED', message: 'Tournament database updates are missing. Run the tournament database deployment command and retry.' });
        }
        console.error('Tournament team creation failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not create a team for this tournament.' });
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
            TOURNAMENT_CLOSED: [409, 'TOURNAMENT_CLOSED', 'This tournament is not accepting team members. Registration closes after its end date or once a winner is recorded.'],
            TOURNAMENT_TEAM_NOT_FOUND: [404, 'TOURNAMENT_TEAM_NOT_FOUND', 'That team is not part of this tournament.'],
            TEAM_NOT_ACCEPTING_MEMBERS: [409, 'TEAM_NOT_ACCEPTING_MEMBERS', 'This team is not accepting new members.'],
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
            SPORT_TEAM_MEMBERSHIP_EXISTS: [409, 'SPORT_TEAM_MEMBERSHIP_EXISTS', 'Leave your current team in this sport before joining another one.'],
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
            SPORT_TEAM_MEMBERSHIP_EXISTS: [409, 'SPORT_TEAM_MEMBERSHIP_EXISTS', 'This member already belongs to a team in this sport.'],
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
        const ruleErrors = {
            51120: [404, 'TEAM_NOT_FOUND', 'Team not found.'],
            51121: [404, 'NOT_TEAM_MEMBER', 'You are not a member of this team.'],
            51122: [409, 'TEAM_HAS_MEMBERS', 'Remove all other team members before leaving as the leader.'],
            51223: [409, 'TEAM_HAS_MEMBERS', 'Remove all other team members before leaving as the leader.'],
            51123: [409, 'TEAM_HAS_MATCH_HISTORY', 'This team cannot be deleted because it has tournament match history.'],
        };
        if (ruleErrors[Number(error.number)]) {
            const [status, code, message] = ruleErrors[Number(error.number)];
            return res.status(status).json({ code, message });
        }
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

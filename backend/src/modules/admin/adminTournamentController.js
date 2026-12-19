import {
    cancelTournament as cancelTournamentInDb,
    createAdminReferee,
    getAdminTournamentWorkspace,
    publishTournament as publishTournamentInDb,
    recordMatchResult,
    saveAdminTournament,
    setAdminRefereeAvailability,
    startTournamentMatch,
} from '../../data/tournamentDao.js';

const positiveId = value => /^\d+$/.test(String(value)) && Number(value) > 0;
const numberOrNull = value => value === '' || value === undefined || value === null ? null : Number(value);
const ALLOWED_CAPACITIES = new Set([2, 4, 8, 16]);

const ERROR_MAP = {
    UNAUTHORIZED_ADMIN: [403, 'FORBIDDEN', 'Admin privileges required.'],
    TOURNAMENT_NOT_FOUND: [404, 'TOURNAMENT_NOT_FOUND', 'Tournament not found.'],
    SPORT_NOT_FOUND: [404, 'SPORT_NOT_FOUND', 'Selected sport was not found.'],
    TOURNAMENT_NAME_TAKEN: [409, 'TOURNAMENT_NAME_TAKEN', 'That tournament name is already in use.'],
    INVALID_CAPACITY: [400, 'INVALID_CAPACITY', 'Team capacity must be exactly 2, 4, 8, or 16.'],
    INVALID_TOURNAMENT_CAPACITY: [400, 'INVALID_CAPACITY', 'Team capacity must be exactly 2, 4, 8, or 16.'],
    INVALID_TEAM_SIZE: [400, 'INVALID_TEAM_SIZE', 'Members per team must be an integer between 1 and 11.'],
    TOURNAMENT_NOT_EDITABLE: [409, 'TOURNAMENT_NOT_EDITABLE', 'This tournament can no longer be edited.'],
    CANNOT_EDIT_LOCKED_TOURNAMENT_FIELDS: [409, 'CANNOT_EDIT_LOCKED_TOURNAMENT_FIELDS', 'Sport, team capacity, team size, entry fee, and prize cannot change after registration opens.'],
    ONLY_DRAFT_CAN_PUBLISH: [409, 'TOURNAMENT_NOT_DRAFT', 'Only draft tournaments can be published.'],
    INSUFFICIENT_ADMIN_WALLET_FOR_PRIZE: [402, 'INSUFFICIENT_ADMIN_WALLET_FOR_PRIZE', 'Your admin wallet balance is too low to reserve the tournament prize.'],
    TOURNAMENT_ALREADY_CANCELLED: [409, 'TOURNAMENT_ALREADY_CANCELLED', 'This tournament is already cancelled.'],
    COMPLETED_TOURNAMENT_CANNOT_BE_CANCELLED: [409, 'TOURNAMENT_ALREADY_COMPLETED', 'Completed tournaments cannot be cancelled.'],
    ADMIN_WALLET_INSUFFICIENT_FOR_REFUND: [409, 'ADMIN_WALLET_INSUFFICIENT_FOR_REFUND', 'Admin wallet balance is insufficient to refund all paid team entry fees.'],
    TOURNAMENT_NOT_READY_FOR_MATCH: [409, 'TOURNAMENT_NOT_READY_FOR_MATCH', 'Wait until the tournament is full and its bracket is locked before starting matches.'],
    MATCH_NOT_FOUND: [404, 'MATCH_NOT_FOUND', 'Match slot not found.'],
    REFEREE_REQUIRED: [400, 'REFEREE_REQUIRED', 'Select a referee to start this match.'],
    COURT_REQUIRED: [400, 'COURT_REQUIRED', 'Select a court to start this match.'],
    COURT_NOT_FOUND: [404, 'COURT_NOT_FOUND', 'Selected court was not found.'],
    COURT_UNAVAILABLE: [409, 'COURT_UNAVAILABLE', 'Selected court is currently unavailable.'],
    COURT_SPORT_MISMATCH: [400, 'COURT_SPORT_MISMATCH', 'Selected court does not match the tournament sport.'],
    COURT_CONFLICT: [409, 'COURT_CONFLICT', 'Selected court is already hosting an active match.'],
    REFEREE_NOT_FOUND: [404, 'REFEREE_NOT_FOUND', 'Selected referee was not found.'],
    REFEREE_UNAVAILABLE: [409, 'REFEREE_UNAVAILABLE', 'Selected referee is currently unavailable.'],
    REFEREE_SPORT_MISMATCH: [400, 'REFEREE_SPORT_MISMATCH', 'Selected referee does not match the tournament sport.'],
    REFEREE_CONFLICT: [409, 'REFEREE_CONFLICT', 'Selected referee is already officiating an active match.'],
    MATCH_PARTICIPANTS_TBD: [409, 'MATCH_PARTICIPANTS_TBD', 'Both teams for this bracket slot must be decided before starting.'],
    MATCH_ALREADY_STARTED: [409, 'MATCH_ALREADY_STARTED', 'This match has already started.'],
    MATCH_MUST_BE_STARTED_FIRST: [409, 'MATCH_NOT_IN_PROGRESS', 'Start this match before recording scores.'],
    MATCH_RESULT_LOCKED: [409, 'MATCH_RESULT_LOCKED', 'This match result has already been submitted and cannot be changed.'],
    INVALID_SCORE: [400, 'INVALID_SCORE', 'Enter valid non-negative integer scores for both teams.'],
    TIED_SCORE_NOT_ALLOWED: [400, 'TIED_SCORE_NOT_ALLOWED', 'Ties are not allowed. Every match must have a winner.'],
    TOURNAMENT_NOT_FULL: [409, 'TOURNAMENT_NOT_FULL', 'Cannot start a tournament with fewer than its required paid teams.'],
};

const sendFailure = (res, error, fallbackMessage) => {
    const dbNumber = Number(error.number);
    const msg = String(error.message || '');
    for (const [key, [status, code, userMessage]] of Object.entries(ERROR_MAP)) {
        if (msg.includes(key)) {
            return res.status(status).json({ code, message: userMessage });
        }
    }
    if (dbNumber === 51300) return res.status(403).json({ code: 'FORBIDDEN', message: 'Admin privileges required.' });
    if ([207, 208, 2812].includes(dbNumber)) {
        return res.status(503).json({
            code: 'TOURNAMENT_DB_UPDATE_REQUIRED',
            message: 'Tournament database procedures are missing or outdated. Run the tournament database deployment command.',
        });
    }
    console.error(`${fallbackMessage}:`, error.message);
    return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: fallbackMessage });
};

export async function getTournamentWorkspace(req, res) {
    try { return res.json(await getAdminTournamentWorkspace()); }
    catch (error) { return sendFailure(res, error, 'Could not load tournament workspace.'); }
}

export async function saveTournament(req, res) {
    const tournamentId = req.params.tournamentId ? Number(req.params.tournamentId) : null;
    const body = req.body || {};
    const name = body.name === undefined ? undefined : String(body.name || '').trim();
    const sportId = body.sportId === undefined ? undefined : numberOrNull(body.sportId);
    const entryFee = body.entryFee === undefined ? undefined : numberOrNull(body.entryFee);
    const prize = body.prize === undefined ? undefined : numberOrNull(body.prize);
    const maxTeams = body.maxTeams === undefined ? undefined : numberOrNull(body.maxTeams);
    const teamSize = body.teamSize === undefined ? undefined : numberOrNull(body.teamSize);

    if (tournamentId && !positiveId(tournamentId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a valid tournament.' });
    }
    if (name !== undefined && (!name || name.length > 150)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Enter a tournament name (1–150 characters).' });
    }
    if (sportId !== undefined && !positiveId(sportId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Select a valid sport.' });
    }
    if (!tournamentId && (!name || !sportId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Tournament name and sport are required.' });
    }
    for (const [label, value] of [['entry fee', entryFee], ['prize', prize]]) {
        if (value !== undefined && (value === null || !Number.isFinite(value) || value < 0 || value > 99999999.99)) {
            return res.status(400).json({ code: 'VALIDATION_ERROR', message: `Enter a non-negative ${label} up to 99,999,999.99 EGP.` });
        }
    }
    if (maxTeams !== undefined && !ALLOWED_CAPACITIES.has(maxTeams)) {
        return res.status(400).json({ code: 'INVALID_CAPACITY', message: 'Team capacity must be exactly 2, 4, 8, or 16.' });
    }
    if (teamSize !== undefined && (!Number.isInteger(teamSize) || teamSize < 1 || teamSize > 11)) {
        return res.status(400).json({ code: 'INVALID_TEAM_SIZE', message: 'Members per team must be an integer from 1 to 11.' });
    }

    try {
        const tournament = await saveAdminTournament({
            tournamentId,
            name: name ?? null,
            sportId: sportId ?? null,
            entryFee: entryFee ?? null,
            maxTeams: maxTeams ?? null,
            teamSize: teamSize ?? null,
            prize: prize ?? null,
            adminUserId: req.user.userId,
        });
        return res.status(tournamentId ? 200 : 201).json({ tournament });
    } catch (error) {
        return sendFailure(res, error, 'Could not save tournament.');
    }
}

export async function publishTournament(req, res) {
    const tournamentId = Number(req.params.tournamentId);
    if (!positiveId(tournamentId)) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a valid tournament.' });
    try {
        const tournament = await publishTournamentInDb({ adminUserId: req.user.userId, tournamentId });
        return res.json({ tournament });
    } catch (error) {
        return sendFailure(res, error, 'Could not publish tournament.');
    }
}

export async function cancelTournament(req, res) {
    const tournamentId = Number(req.params.tournamentId);
    if (!positiveId(tournamentId)) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a valid tournament.' });
    try {
        const result = await cancelTournamentInDb({ adminUserId: req.user.userId, tournamentId });
        return res.json({ result });
    } catch (error) {
        return sendFailure(res, error, 'Could not cancel tournament.');
    }
}

export async function deleteTournament(req, res) {
    return cancelTournament(req, res);
}

export async function startMatch(req, res) {
    const matchId = Number(req.params.matchId);
    const refereeId = numberOrNull(req.body?.refereeId);
    const courtId = numberOrNull(req.body?.courtId);
    if (!positiveId(matchId)) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a valid match.' });
    if (!positiveId(refereeId)) return res.status(400).json({ code: 'REFEREE_REQUIRED', message: 'Select a referee to start this match.' });
    if (!positiveId(courtId)) return res.status(400).json({ code: 'COURT_REQUIRED', message: 'Select a court to start this match.' });
    try {
        const match = await startTournamentMatch({ adminUserId: req.user.userId, matchId, refereeId, courtId });
        return res.json({ match });
    } catch (error) {
        return sendFailure(res, error, 'Could not start match.');
    }
}

export async function recordTournamentMatchResult(req, res) {
    const matchId = Number(req.params.matchId);
    const { team1Score, team2Score } = req.body || {};

    const s1 = numberOrNull(team1Score);
    const s2 = numberOrNull(team2Score);

    if (!positiveId(matchId) || !Number.isInteger(s1) || !Number.isInteger(s2) || s1 < 0 || s2 < 0) {
        return res.status(400).json({ code: 'INVALID_SCORE', message: 'Enter non-negative whole-number scores for both teams.' });
    }
    if (s1 === s2) {
        return res.status(400).json({
            code: 'TIED_SCORE_NOT_ALLOWED',
            message: 'Ties are not allowed. Every match must have a winner.',
        });
    }

    try {
        const match = await recordMatchResult({
            adminUserId: req.user.userId,
            matchId,
            team1Score: s1,
            team2Score: s2,
            finalize: true,
        });
        return res.json({ match });
    } catch (error) {
        return sendFailure(res, error, 'Could not record match result.');
    }
}

export async function addAdminReferee(req, res) {
    const { firstName, lastName, phone, salary = 0, sportId } = req.body || {};
    if (typeof firstName !== 'string' || !firstName.trim() || typeof lastName !== 'string' || !lastName.trim() || typeof phone !== 'string' || !phone.trim() || !positiveId(sportId) || !Number.isFinite(Number(salary)) || Number(salary) < 0) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Enter valid referee details, sport, and non-negative salary.' });
    }
    try {
        const referee = await createAdminReferee({ firstName: firstName.trim(), lastName: lastName.trim(), phone: phone.trim(), salary: Number(salary), sportId: Number(sportId) });
        return res.status(201).json({ referee });
    } catch (error) { return sendFailure(res, error, 'Could not create referee.'); }
}

export async function updateAdminRefereeAvailability(req, res) {
    const { refereeId } = req.params;
    const { isAvailable } = req.body || {};
    if (!positiveId(refereeId) || typeof isAvailable !== 'boolean') return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a referee and availability status.' });
    try {
        const referee = await setAdminRefereeAvailability(Number(refereeId), isAvailable);
        return res.json({ referee });
    } catch (error) { return sendFailure(res, error, 'Could not update referee availability.'); }
}

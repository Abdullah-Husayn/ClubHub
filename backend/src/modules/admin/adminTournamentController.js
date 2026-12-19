import {
    createAdminReferee,
    createAdminTournamentMatch,
    getAdminTournamentWorkspace,
    deleteAdminTournament as deleteAdminTournamentInDb,
    restoreAdminTournament as restoreAdminTournamentInDb,
    saveAdminMatchResult,
    saveAdminTournament,
    setAdminRefereeAvailability,
} from '../../data/tournamentDao.js';

const positiveId = value => /^\d+$/.test(String(value)) && Number(value) > 0;
const numberOrNull = value => value === '' || value === undefined || value === null ? null : Number(value);
const sendFailure = (res, error, message) => {
    const dbNumber = Number(error.number);
    if (dbNumber === 51325) return res.status(400).json({ code: 'TEAM_NOT_IN_TOURNAMENT', message: 'Choose teams that belong to this tournament.' });
    const knownRule = dbNumber >= 51001 && dbNumber <= 51029;
    if ([51014, 51008, 51010].includes(dbNumber)) return res.status(404).json({ code: 'NOT_FOUND', message: error.message });
    if (knownRule) return res.status(400).json({ code: 'BUSINESS_RULE', message: error.message });
    if (dbNumber === 51300) return res.status(403).json({ code: 'FORBIDDEN', message: 'Admin privileges required.' });
    if (dbNumber === 51345) return res.status(400).json({ code: 'MATCH_RESULT_REQUIRES_WINNER', message: 'Enter a result and select the winning team.' });
    if (dbNumber === 51346) return res.status(400).json({ code: 'MATCH_SCORE_OUTCOME_MISMATCH', message: 'For a non-equal score, select the team with the higher score.' });
    if (dbNumber >= 51310 && dbNumber <= 51344) return res.status(400).json({ code: 'BUSINESS_RULE', message: error.message });
    if ([207, 208, 2812].includes(dbNumber)) return res.status(503).json({ code: 'TOURNAMENT_DB_UPDATE_REQUIRED', message: 'Tournament database procedures are not installed. Run the tournament database deployment command, then refresh.' });
    console.error(`${message}:`, error.message);
    return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message });
};

export async function getTournamentWorkspace(req, res) {
    try { return res.json(await getAdminTournamentWorkspace()); }
    catch (error) { return sendFailure(res, error, 'Could not load tournament data.'); }
}

export async function saveTournament(req, res) {
    const tournamentId = req.params.tournamentId ? Number(req.params.tournamentId) : null;
    const body = req.body || {};
    const { name, sportId, startDate, startTime, endDate, status } = body;
    const entryFee = numberOrNull(body.entryFee);
    const maxTeams = numberOrNull(body.maxTeams);
    const prize = numberOrNull(body.prize);
    const winnerProvided = Object.hasOwn(body, 'winnerTeamId');
    const winnerTeamId = winnerProvided ? numberOrNull(body.winnerTeamId) : null;
    const teamSize = body.teamSize === undefined ? null : numberOrNull(body.teamSize);

    if (tournamentId && !positiveId(tournamentId)) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a valid tournament.' });
    if (!tournamentId && (body.entryFee === undefined || body.entryFee === null || body.entryFee === '' || body.prize === undefined || body.prize === null || body.prize === '')) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Entry fee and prize are required.' });
    }
    if (status === 'cancelled') {
        if (!tournamentId) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Create the tournament before cancelling it.' });
        try { return res.json({ result: await deleteAdminTournamentInDb(tournamentId) }); }
        catch (error) { return sendFailure(res, error, 'Could not cancel tournament.'); }
    }
    if (winnerProvided) return res.status(400).json({ code: 'WINNER_AUTOMATIC', message: 'Tournament winners are determined automatically from completed match results.' });
    if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.trim().length > 150)) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Enter a tournament name of up to 150 characters.' });
    if (sportId !== undefined && !positiveId(sportId)) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a valid sport.' });
    if (startDate && Number.isNaN(Date.parse(`${startDate}T00:00:00Z`)) || endDate && Number.isNaN(Date.parse(`${endDate}T00:00:00Z`))) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Enter valid tournament dates.' });
    if (startTime !== undefined && !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(startTime)) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Enter a valid tournament start time.' });
    if (status !== undefined && status !== 'cancelled') return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Tournament status is set automatically from its dates. Only cancellation can be set manually.' });
    if (winnerProvided && winnerTeamId !== null && !positiveId(winnerTeamId)) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a valid winner.' });
    for (const [label, value] of [['entry fee', entryFee], ['prize', prize]]) if (value !== null && (!Number.isFinite(value) || value < 0 || value > 99999999.99)) return res.status(400).json({ code: 'VALIDATION_ERROR', message: `Enter a ${label} between 0 and 99,999,999.99 EGP.` });
    if (maxTeams !== null && (!Number.isInteger(maxTeams) || maxTeams < 2)) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Team limit must be at least two.' });
    if (teamSize !== null && (!Number.isInteger(teamSize) || teamSize < 2 || teamSize > 50)) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Team size must be between 2 and 50 members.' });

    try {
        const tournament = await saveAdminTournament({
            tournamentId, name: typeof name === 'string' ? name.trim() : null,
            sportId: numberOrNull(sportId), startDate: startDate || null, startTime: startTime || null, endDate: endDate || null,
            entryFee, maxTeams, teamSize, prize, status: status || null,
            winnerTeamId, setWinner: winnerProvided,
        });
        return res.status(tournamentId ? 200 : 201).json({ tournament });
    } catch (error) { return sendFailure(res, error, 'Could not save tournament.'); }
}

export async function deleteTournament(req, res) {
    const tournamentId = Number(req.params.tournamentId);
    if (!positiveId(tournamentId)) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a valid tournament.' });
    try { return res.json({ result: await deleteAdminTournamentInDb(tournamentId) }); }
    catch (error) { return sendFailure(res, error, 'Could not delete tournament.'); }
}

export async function restoreTournament(req, res) {
    const tournamentId = Number(req.params.tournamentId);
    if (!positiveId(tournamentId)) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a valid tournament.' });
    try { return res.json({ tournament: await restoreAdminTournamentInDb(tournamentId) }); }
    catch (error) { return sendFailure(res, error, 'Could not restore tournament.'); }
}

export async function createTournamentMatch(req, res) {
    const { tournamentId } = req.params;
    const { courtId, refereeId = null, team1Id, team2Id, round, matchDate, startTime, endTime } = req.body || {};
    if (![tournamentId, courtId, team1Id, team2Id].every(positiveId) || (refereeId !== null && refereeId !== '' && !positiveId(refereeId)) || typeof round !== 'string' || !round.trim() || typeof matchDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(matchDate) || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(startTime || '') || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(endTime || '')) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose valid teams, court, round, date, and match times.' });
    }
    try {
        const match = await createAdminTournamentMatch({ adminUserId: req.user.userId, tournamentId: Number(tournamentId), courtId: Number(courtId), refereeId: refereeId ? Number(refereeId) : null, team1Id: Number(team1Id), team2Id: Number(team2Id), round: round.trim(), matchDate, startTime, endTime });
        return res.status(201).json({ match });
    } catch (error) { return sendFailure(res, error, 'Could not schedule match.'); }
}

export async function recordTournamentMatchResult(req, res) {
    const { matchId } = req.params;
    const { result, winnerTeamId = null } = req.body || {};
    const hasWinner = winnerTeamId !== null && winnerTeamId !== '';
    const hasResult = typeof result === 'string' && Boolean(result.trim());
    if (!positiveId(matchId) || !hasResult || !positiveId(winnerTeamId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Enter a result and select the winning team.' });
    }
    try {
        const match = await saveAdminMatchResult({ matchId: Number(matchId), result: result.trim(), winnerTeamId: Number(winnerTeamId) });
        return res.json({ match });
    } catch (error) { return sendFailure(res, error, 'Could not save match result.'); }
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

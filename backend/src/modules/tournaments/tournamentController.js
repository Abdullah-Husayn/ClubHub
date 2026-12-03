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
}

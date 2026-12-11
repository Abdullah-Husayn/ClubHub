import { getDbPool, sql } from '../config/db.js';

function requirePool(pool) {
<<<<<<< HEAD
    if (!pool) {
        throw Object.assign(new Error('Database unavailable.'), { code: 'DB_UNAVAILABLE', status: 503 });
    }
    return pool;
}

// ----------------------------------------------------------------------------
// TOURNAMENTS & MATCHES
// ----------------------------------------------------------------------------

export async function listTournaments({ status = null } = {}) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('status', sql.VarChar(20), status)
        .execute('dbo.sp_tournament_list');
    return result.recordset;
}

export async function getTournament(tournamentId) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('tournament_id', sql.Int, tournamentId)
        .execute('dbo.sp_tournament_get');
    if (!result.recordsets?.[0]?.length) return null;
    return {
        ...result.recordsets[0][0],
        teams: result.recordsets[1] || [],
        matches: result.recordsets[2] || [],
    };
}

export async function createTournament({
    adminUserId,
    sportId,
    name,
    startDate,
    endDate,
    format,
    entryFee,
    maxTeams,
    prize = 0,
}) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('admin_user_id', sql.Int, adminUserId)
        .input('sport_id', sql.Int, sportId)
        .input('name', sql.NVarChar(150), name)
        .input('start_date', sql.Date, startDate)
        .input('end_date', sql.Date, endDate)
        .input('format', sql.VarChar(50), format)
        .input('entry_fee', sql.Decimal(10, 2), entryFee)
        .input('max_teams', sql.Int, maxTeams)
        .input('prize', sql.Decimal(10, 2), prize)
        .execute('dbo.sp_tournament_create');
    return result.recordset[0];
}

export async function updateTournamentStatus({ adminUserId, tournamentId, status, winnerTeamId = null }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('admin_user_id', sql.Int, adminUserId)
        .input('tournament_id', sql.Int, tournamentId)
        .input('status', sql.VarChar(20), status)
        .input('winner_team_id', sql.Int, winnerTeamId)
        .execute('dbo.sp_tournament_update_status');
    return result.recordset[0];
}

export async function registerTeam({ tournamentId, teamId, memberId }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('tournament_id', sql.Int, tournamentId)
        .input('team_id', sql.Int, teamId)
        .input('member_id', sql.Int, memberId)
        .execute('dbo.sp_tournament_register_team');
    return result.recordset[0];
}

export async function scheduleMatch({
    adminUserId,
    tournamentId,
    courtId,
    team1Id,
    team2Id,
    round,
    matchDate,
    startTime,
    endTime,
    refereeId,
}) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('admin_user_id', sql.Int, adminUserId)
        .input('tournament_id', sql.Int, tournamentId)
        .input('court_id', sql.Int, courtId)
        .input('team1_id', sql.Int, team1Id)
        .input('team2_id', sql.Int, team2Id)
        .input('round', sql.NVarChar(50), round)
        .input('match_date', sql.Date, matchDate)
        .input('start_time', sql.VarChar(10), startTime)
        .input('end_time', sql.VarChar(10), endTime)
        .input('referee_id', sql.Int, refereeId)
        .execute('dbo.sp_match_schedule');
    return result.recordset[0];
}

export async function recordMatchResult({ adminUserId, matchId, result: matchResult = null, winnerTeamId = null, status = 'completed' }) {
    const pool = requirePool(await getDbPool());
    const res = await pool.request()
        .input('admin_user_id', sql.Int, adminUserId)
        .input('match_id', sql.Int, matchId)
        .input('result', sql.NVarChar(100), matchResult)
        .input('winner_team_id', sql.Int, winnerTeamId)
        .input('status', sql.VarChar(20), status)
        .execute('dbo.sp_match_record_result');
    return res.recordset[0];
}

// ----------------------------------------------------------------------------
// TEAMS
// ----------------------------------------------------------------------------

export async function listAllTeams(memberId = null) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('member_id', sql.Int, memberId)
        .execute('dbo.sp_team_list_all');
    return result.recordset;
}

export async function listMemberTeams(memberId) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('member_id', sql.Int, memberId)
        .execute('dbo.sp_team_list_for_member');
    return result.recordset;
}

export async function getTeam(teamId) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('team_id', sql.Int, teamId)
        .execute('dbo.sp_team_get');
    if (!result.recordsets?.[0]?.length) return null;
    return {
        ...result.recordsets[0][0],
        members: result.recordsets[1] || [],
    };
}

export async function createTeam({ name, memberId }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('name', sql.NVarChar(100), name)
        .input('member_id', sql.Int, memberId)
        .execute('dbo.sp_team_create');
    return result.recordset[0];
}

export async function joinTeam({ teamId, memberId }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('team_id', sql.Int, teamId)
        .input('member_id', sql.Int, memberId)
        .execute('dbo.sp_team_join');
    return result.recordset[0];
}

export async function listTeamJoinRequests({ teamId, leaderMemberId }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('team_id', sql.Int, teamId)
        .input('leader_member_id', sql.Int, leaderMemberId)
        .execute('dbo.sp_team_join_requests');
    return result.recordset;
}

export async function decideTeamJoinRequest({ teamId, requestId, leaderMemberId, decision }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('team_id', sql.Int, teamId)
        .input('request_id', sql.Int, requestId)
        .input('leader_member_id', sql.Int, leaderMemberId)
        .input('decision', sql.VarChar(16), decision)
        .execute('dbo.sp_team_join_request_decide');
    return result.recordset[0];
}

export async function leaveTeam({ teamId, memberId }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('team_id', sql.Int, teamId)
        .input('member_id', sql.Int, memberId)
        .execute('dbo.sp_team_leave');
    return result.recordset[0];
}

// ----------------------------------------------------------------------------
// REFEREES
// ----------------------------------------------------------------------------

export async function listReferees({ sportId = null, availableOnly = false } = {}) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('sport_id', sql.Int, sportId)
        .input('available_only', sql.Bit, availableOnly ? 1 : 0)
        .execute('dbo.sp_referee_list');
    return result.recordset;
}

export async function createReferee({ adminUserId, firstName, lastName, phone, salary = 0, sportId, isAvailable = true }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('admin_user_id', sql.Int, adminUserId)
        .input('first_name', sql.NVarChar(50), firstName)
        .input('last_name', sql.NVarChar(50), lastName)
        .input('phone', sql.VarChar(25), phone)
        .input('salary', sql.Decimal(10, 2), salary)
        .input('sport_id', sql.Int, sportId)
        .input('is_available', sql.Bit, isAvailable ? 1 : 0)
        .execute('dbo.sp_referee_create');
    return result.recordset[0];
}

export async function updateReferee({ adminUserId, refereeId, firstName = null, lastName = null, phone = null, salary = null, sportId = null, isAvailable = null }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('admin_user_id', sql.Int, adminUserId)
        .input('referee_id', sql.Int, refereeId)
        .input('first_name', sql.NVarChar(50), firstName)
        .input('last_name', sql.NVarChar(50), lastName)
        .input('phone', sql.VarChar(25), phone)
        .input('salary', sql.Decimal(10, 2), salary)
        .input('sport_id', sql.Int, sportId)
        .input('is_available', sql.Bit, isAvailable === null || isAvailable === undefined ? null : (isAvailable ? 1 : 0))
        .execute('dbo.sp_referee_update');
    return result.recordset[0];
=======
    if (!pool) throw Object.assign(new Error('Database is unavailable.'), { code: 'DB_UNAVAILABLE' });
    return pool;
}

export async function getTournamentWorkspace() {
    const pool = requirePool(await getDbPool());
    const { recordsets } = await pool.request().execute('dbo.sp_admin_get_tournament_data');
    const [tournaments = [], teams = [], matches = [], referees = []] = recordsets;
    return {
        tournaments: tournaments.map(({ registered_team_ids_csv, ...row }) => ({
            ...row,
            registered_team_ids: registered_team_ids_csv ? registered_team_ids_csv.split(',').map(Number) : [],
        })),
        teams,
        matches,
        referees,
    };
}

export async function saveTournament(input) {
    const pool = requirePool(await getDbPool());
    const req = pool.request()
        .input('tournament_id', sql.Int, input.tournamentId || null)
        .input('name', sql.NVarChar(150), input.name ?? null)
        .input('sport_id', sql.Int, input.sportId ?? null)
        .input('start_date', sql.Date, input.startDate ?? null)
        .input('end_date', sql.Date, input.endDate ?? null)
        .input('format', sql.VarChar(50), input.format ?? null)
        .input('entry_fee', sql.Decimal(10, 2), input.entryFee ?? null)
        .input('max_teams', sql.Int, input.maxTeams ?? null)
        .input('prize', sql.Decimal(10, 2), input.prize ?? null)
        .input('status', sql.VarChar(20), input.status ?? null)
        .input('winner_team_id', sql.Int, input.winnerTeamId ?? null)
        .input('set_winner', sql.Bit, input.winnerTeamId !== undefined ? 1 : 0);
    const result = await req.execute('dbo.sp_admin_save_tournament');
    return result.recordset?.[0];
}

export async function createMatch(input) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('tournament_id', sql.Int, input.tournamentId).input('court_id', sql.Int, input.courtId)
        .input('referee_id', sql.Int, input.refereeId || null).input('team1_id', sql.Int, input.team1Id)
        .input('team2_id', sql.Int, input.team2Id).input('round', sql.NVarChar(50), input.round)
        .input('match_date', sql.Date, input.matchDate).input('start_time', sql.Time, input.startTime)
        .input('end_time', sql.Time, input.endTime).execute('dbo.sp_admin_create_tournament_match');
    return result.recordset?.[0];
}

export async function recordMatch(matchId, input) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request().input('match_id', sql.Int, matchId).input('result', sql.NVarChar(100), input.result)
        .input('winner_team_id', sql.Int, input.winnerTeamId || null).input('status', sql.VarChar(20), input.status)
        .execute('dbo.sp_admin_record_match_result');
    return result.recordset?.[0];
}

export async function createReferee(input) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request().input('first_name', sql.NVarChar(50), input.firstName)
        .input('last_name', sql.NVarChar(50), input.lastName).input('phone', sql.VarChar(25), input.phone)
        .input('salary', sql.Decimal(10, 2), input.salary).input('sport_id', sql.Int, input.sportId)
        .execute('dbo.sp_admin_create_referee');
    return result.recordset?.[0];
}

export async function setRefereeAvailability(refereeId, isAvailable) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request().input('referee_id', sql.Int, refereeId).input('is_available', sql.Bit, isAvailable)
        .execute('dbo.sp_admin_set_referee_availability');
    return result.recordset?.[0];
>>>>>>> feature/admin-tournament-management
}

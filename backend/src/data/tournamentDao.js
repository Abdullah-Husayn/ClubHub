import { getDbPool, sql } from '../config/db.js';

function requirePool(pool) {
    if (!pool) {
        throw Object.assign(new Error('Database unavailable.'), { code: 'DB_UNAVAILABLE', status: 503 });
    }
    return pool;
}

// Admin tournament workspace procedures are maintained in
// database/procedures/sp_admin_tournament_management.sql.
export async function getAdminTournamentWorkspace() {
    const pool = requirePool(await getDbPool());
    const result = await pool.request().execute('dbo.sp_admin_get_tournament_data');
    const [rawTournaments = [], teams = [], matches = [], referees = []] = result.recordsets || [];
    const tournaments = rawTournaments.map(({ registered_team_ids_csv, ...row }) => ({
        ...row,
        registered_team_ids: registered_team_ids_csv ? registered_team_ids_csv.split(',').map(Number) : [],
    }));
    return { tournaments, teams, matches, referees };
}

export async function saveAdminTournament({ tournamentId = null, name = null, sportId = null, startDate = null, endDate = null, format = null, entryFee = null, maxTeams = null, teamSize = null, prize = null, status = null, winnerTeamId = null, setWinner = false }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('tournament_id', sql.Int, tournamentId)
        .input('name', sql.NVarChar(150), name)
        .input('sport_id', sql.Int, sportId)
        .input('start_date', sql.Date, startDate)
        .input('end_date', sql.Date, endDate)
        .input('format', sql.VarChar(50), format)
        .input('entry_fee', sql.Decimal(10, 2), entryFee)
        .input('max_teams', sql.Int, maxTeams)
        .input('team_size', sql.Int, teamSize)
        .input('prize', sql.Decimal(10, 2), prize)
        .input('status', sql.VarChar(20), status)
        .input('winner_team_id', sql.Int, winnerTeamId)
        .input('set_winner', sql.Bit, setWinner ? 1 : 0)
        .execute('dbo.sp_admin_save_tournament');
    return result.recordset[0];
}

export async function deleteAdminTournament(tournamentId) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('tournament_id', sql.Int, tournamentId)
        .execute('dbo.sp_admin_delete_tournament');
    return result.recordset[0];
}

export async function restoreAdminTournament(tournamentId) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('tournament_id', sql.Int, tournamentId)
        .execute('dbo.sp_admin_restore_tournament');
    return result.recordset[0];
}

export async function createAdminTournamentMatch({ adminUserId, tournamentId, courtId, refereeId = null, team1Id, team2Id, round, matchDate, startTime, endTime }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('admin_user_id', sql.Int, adminUserId)
        .input('tournament_id', sql.Int, tournamentId)
        .input('court_id', sql.Int, courtId)
        .input('referee_id', sql.Int, refereeId)
        .input('team1_id', sql.Int, team1Id)
        .input('team2_id', sql.Int, team2Id)
        .input('round', sql.NVarChar(50), round)
        .input('match_date', sql.Date, matchDate)
        .input('start_time', sql.VarChar(10), startTime)
        .input('end_time', sql.VarChar(10), endTime)
        .execute('dbo.sp_admin_create_tournament_match');
    return result.recordset[0];
}

export async function saveAdminMatchResult({ matchId, result: matchResult, winnerTeamId = null, status }) {
    const pool = requirePool(await getDbPool());
    const response = await pool.request()
        .input('match_id', sql.Int, matchId)
        .input('result', sql.NVarChar(100), matchResult)
        .input('winner_team_id', sql.Int, winnerTeamId)
        .input('status', sql.VarChar(20), status)
        .execute('dbo.sp_admin_record_match_result');
    return response.recordset[0];
}

export async function createAdminReferee({ firstName, lastName, phone, salary, sportId }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('first_name', sql.NVarChar(50), firstName)
        .input('last_name', sql.NVarChar(50), lastName)
        .input('phone', sql.VarChar(25), phone)
        .input('salary', sql.Decimal(10, 2), salary)
        .input('sport_id', sql.Int, sportId)
        .execute('dbo.sp_admin_create_referee');
    return result.recordset[0];
}

export async function setAdminRefereeAvailability(refereeId, isAvailable) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('referee_id', sql.Int, refereeId)
        .input('is_available', sql.Bit, isAvailable ? 1 : 0)
        .execute('dbo.sp_admin_set_referee_availability');
    return result.recordset[0];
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
    teamSize = 5,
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
        .input('team_size', sql.Int, teamSize)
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

export async function createTournamentTeam({ tournamentId, memberId, name }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('tournament_id', sql.Int, tournamentId)
        .input('member_id', sql.Int, memberId)
        .input('name', sql.NVarChar(100), name)
        .execute('dbo.sp_member_create_tournament_team');
    return result.recordset?.[0] || null;
}

export async function requestJoinTournamentTeam({ tournamentId, teamId, memberId }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('tournament_id', sql.Int, tournamentId)
        .input('team_id', sql.Int, teamId)
        .input('member_id', sql.Int, memberId)
        .execute('dbo.sp_member_request_tournament_team_join');
    return result.recordset?.[0] || null;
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

export async function createTeam({ name, sportId, memberId }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('name', sql.NVarChar(100), name)
        .input('sport_id', sql.Int, sportId)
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

export async function removeTeamMember({ teamId, leaderMemberId, memberId }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('team_id', sql.Int, teamId)
        .input('leader_member_id', sql.Int, leaderMemberId)
        .input('member_id', sql.Int, memberId)
        .execute('dbo.sp_team_remove_member');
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
}

import { getDbPool, sql } from '../config/db.js';

function requirePool(pool) {
    if (!pool) {
        throw Object.assign(new Error('Database unavailable.'), { code: 'DB_UNAVAILABLE', status: 503 });
    }
    return pool;
}

// Single-elimination tournament procedures (no date/time scheduling) are maintained in
// database/procedures/sp_single_elimination_tournaments.sql.
export async function getAdminTournamentWorkspace() {
    const pool = requirePool(await getDbPool());
    const result = await pool.request().execute('dbo.sp_admin_get_tournament_data');
    const [rawTournaments = [], teams = [], matches = [], referees = [], audit = []] = result.recordsets || [];
    const tournaments = rawTournaments.map(({ registered_team_ids_csv, ...row }) => ({
        ...row,
        registered_team_ids: registered_team_ids_csv ? registered_team_ids_csv.split(',').map(Number) : [],
    }));
    return { tournaments, teams, matches, referees, audit };
}

export async function saveAdminTournament({
    tournamentId = null,
    name = null,
    sportId = null,
    entryFee = null,
    maxTeams = null,
    teamSize = null,
    tieBreakRule = null,
    prize = null,
    adminUserId = null,
}) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('tournament_id', sql.Int, tournamentId)
        .input('name', sql.NVarChar(150), name)
        .input('sport_id', sql.Int, sportId)
        .input('entry_fee', sql.Decimal(10, 2), entryFee)
        .input('max_teams', sql.Int, maxTeams)
        .input('team_size', sql.Int, teamSize)
        .input('tie_break_rule', sql.NVarChar(120), tieBreakRule)
        .input('prize', sql.Decimal(10, 2), prize)
        .input('admin_user_id', sql.Int, adminUserId)
        .execute('dbo.sp_admin_save_tournament');
    return result.recordset[0];
}

export async function publishTournament({ adminUserId, tournamentId }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('admin_user_id', sql.Int, adminUserId)
        .input('tournament_id', sql.Int, tournamentId)
        .execute('dbo.sp_tournament_publish');
    return result.recordset[0];
}

export async function cancelTournament({ adminUserId, tournamentId }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('admin_user_id', sql.Int, adminUserId)
        .input('tournament_id', sql.Int, tournamentId)
        .execute('dbo.sp_tournament_cancel');
    return result.recordset[0];
}

export async function deleteAdminTournament(tournamentId, adminUserId = null) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('tournament_id', sql.Int, tournamentId)
        .input('admin_user_id', sql.Int, adminUserId)
        .execute('dbo.sp_admin_delete_tournament');
    return result.recordset[0];
}

export async function startTournamentMatch({ adminUserId, matchId, refereeId, courtId }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('admin_user_id', sql.Int, adminUserId)
        .input('match_id', sql.Int, matchId)
        .input('referee_id', sql.Int, refereeId)
        .input('court_id', sql.Int, courtId)
        .execute('dbo.sp_match_start');
    return result.recordset[0];
}

export async function recordMatchResult({
    adminUserId,
    matchId,
    team1Score,
    team2Score,
    tieBreakType = null,
    tieBreakTeam1Score = null,
    tieBreakTeam2Score = null,
    tieBreakNote = null,
    finalize = true,
    correctionNote = null,
}) {
    const pool = requirePool(await getDbPool());
    const res = await pool.request()
        .input('admin_user_id', sql.Int, adminUserId)
        .input('match_id', sql.Int, matchId)
        .input('team1_score', sql.Int, team1Score)
        .input('team2_score', sql.Int, team2Score)
        .input('tie_break_type', sql.NVarChar(60), tieBreakType)
        .input('tie_break_team1_score', sql.Int, tieBreakTeam1Score)
        .input('tie_break_team2_score', sql.Int, tieBreakTeam2Score)
        .input('tie_break_note', sql.NVarChar(200), tieBreakNote)
        .input('finalize', sql.Bit, finalize ? 1 : 0)
        .input('correction_note', sql.NVarChar(300), correctionNote)
        .execute('dbo.sp_match_record_result');
    return res.recordset[0];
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
// TOURNAMENTS & MATCHES (PUBLIC / MEMBER)
// ----------------------------------------------------------------------------

export async function listTournaments({ status = null } = {}) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('status', sql.VarChar(30), status)
        .execute('dbo.sp_tournament_list');
    return result.recordset || [];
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
        rosters: result.recordsets[3] || [],
    };
}

export async function createTournament({
    adminUserId,
    sportId,
    name,
    entryFee,
    maxTeams,
    teamSize = 5,
    tieBreakRule = null,
    prize = 0,
}) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('admin_user_id', sql.Int, adminUserId)
        .input('sport_id', sql.Int, sportId)
        .input('name', sql.NVarChar(150), name)
        .input('entry_fee', sql.Decimal(10, 2), entryFee)
        .input('max_teams', sql.Int, maxTeams)
        .input('prize', sql.Decimal(10, 2), prize)
        .input('team_size', sql.Int, teamSize)
        .input('tie_break_rule', sql.NVarChar(120), tieBreakRule)
        .execute('dbo.sp_tournament_create');
    return result.recordset[0];
}

export async function createTournamentTeam({ tournamentId, memberId, name, rosterMemberIds = [] }) {
    const pool = requirePool(await getDbPool());
    const csv = Array.isArray(rosterMemberIds) && rosterMemberIds.length > 0
        ? rosterMemberIds.join(',')
        : null;
    const result = await pool.request()
        .input('tournament_id', sql.Int, tournamentId)
        .input('member_id', sql.Int, memberId)
        .input('name', sql.NVarChar(100), name)
        .input('roster_member_ids_csv', sql.NVarChar(sql.MAX), csv)
        .execute('dbo.sp_member_create_tournament_team');
    return result.recordset?.[0] || null;
}

export async function addRosterMember({ teamId, leaderMemberId, memberId }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('team_id', sql.Int, teamId)
        .input('leader_member_id', sql.Int, leaderMemberId)
        .input('member_id', sql.Int, memberId)
        .execute('dbo.sp_tournament_add_roster_member');
    return result.recordset?.[0] || null;
}

export async function lookupMembersForTeam({ query = '', tournamentId = null, excludeMemberId = null }) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('query', sql.NVarChar(100), query)
        .input('tournament_id', sql.Int, tournamentId)
        .input('exclude_member_id', sql.Int, excludeMemberId)
        .execute('dbo.sp_member_lookup_for_team');
    return result.recordset || [];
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

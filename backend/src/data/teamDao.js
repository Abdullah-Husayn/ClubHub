import { getDbPool, sql } from '../config/db.js';

async function dbRequest() {
    const pool = await getDbPool();
    if (!pool) throw Object.assign(new Error('Database is unavailable.'), { code: 'DB_UNAVAILABLE' });
    return pool.request();
}

export async function getTeamDashboard(memberId) {
    const result = await (await dbRequest()).input('member_id', sql.Int, memberId).execute('dbo.sp_member_get_team_dashboard');
    const [availableTeams = [], myTeams = [], incomingRequests = [], outgoingRequests = [], rawTournaments = []] = result.recordsets;
    const tournaments = rawTournaments.map(({ registered_team_ids_csv, ...row }) => ({
        ...row,
        registered_team_ids: registered_team_ids_csv ? registered_team_ids_csv.split(',').map(Number) : [],
    }));
    return { availableTeams, myTeams, incomingRequests, outgoingRequests, tournaments };
}

export async function getPendingTeams() {
    const result = await (await dbRequest()).execute('dbo.sp_admin_get_pending_teams');
    return result.recordset || [];
}

export async function createTeam({ memberId, name, sportId, maxMembers }) {
    const result = await (await dbRequest()).input('member_id', sql.Int, memberId).input('name', sql.NVarChar(100), name)
        .input('sport_id', sql.Int, sportId).input('max_members', sql.Int, maxMembers).execute('dbo.sp_member_create_team');
    return result.recordset?.[0];
}

export async function decideTeam({ adminId, teamId, decision }) {
    const result = await (await dbRequest()).input('admin_id', sql.Int, adminId).input('team_id', sql.Int, teamId)
        .input('decision', sql.VarChar(20), decision).execute('dbo.sp_admin_decide_team');
    return result.recordset?.[0];
}

export async function requestJoin({ memberId, teamId }) {
    const result = await (await dbRequest()).input('member_id', sql.Int, memberId).input('team_id', sql.Int, teamId)
        .execute('dbo.sp_member_request_team_join');
    return result.recordset?.[0];
}

export async function decideJoinRequest({ headMemberId, requestId, decision }) {
    const result = await (await dbRequest()).input('head_member_id', sql.Int, headMemberId).input('request_id', sql.Int, requestId)
        .input('decision', sql.VarChar(20), decision).execute('dbo.sp_member_decide_team_join');
    return result.recordset?.[0];
}

export async function leaveTeam({ memberId, teamId }) {
    const result = await (await dbRequest()).input('member_id', sql.Int, memberId).input('team_id', sql.Int, teamId)
        .execute('dbo.sp_member_leave_team');
    return result.recordset?.[0];
}

export async function registerTeamForTournament({ memberId, tournamentId, teamId }) {
    const result = await (await dbRequest()).input('member_id', sql.Int, memberId).input('tournament_id', sql.Int, tournamentId)
        .input('team_id', sql.Int, teamId).execute('dbo.sp_member_register_team_tournament');
    return result.recordset?.[0];
}

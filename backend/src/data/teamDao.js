import { getDbPool, sql } from '../config/db.js';

async function dbRequest() {
    const pool = await getDbPool();
    if (!pool) throw Object.assign(new Error('Database is unavailable.'), { code: 'DB_UNAVAILABLE' });
    return pool.request();
}

export async function requestJoin({ memberId, teamId }) {
    const result = await (await dbRequest()).input('member_id', sql.Int, memberId).input('team_id', sql.Int, teamId)
        .execute('dbo.sp_team_join');
    return result.recordset?.[0];
}

export async function decideJoinRequest({ teamId, headMemberId, requestId, decision }) {
    const result = await (await dbRequest()).input('team_id', sql.Int, teamId).input('request_id', sql.Int, requestId)
        .input('leader_member_id', sql.Int, headMemberId).input('decision', sql.VarChar(16), decision)
        .execute('dbo.sp_team_join_request_decide');
    return result.recordset?.[0];
}

export async function leaveTeam({ memberId, teamId }) {
    const result = await (await dbRequest()).input('member_id', sql.Int, memberId).input('team_id', sql.Int, teamId)
        .execute('dbo.sp_team_leave');
    return result.recordset?.[0];
}

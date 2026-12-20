import { getDbPool, sql } from '../config/db.js';

export async function getAdminTeamFromDb(requestingAdminId) {
    const pool = await getDbPool();
    if (!pool) throw Object.assign(new Error('Database unavailable.'), { code: 'DB_UNAVAILABLE', status: 503 });
    const result = await pool.request()
        .input('requesting_admin_id', sql.Int, requestingAdminId)
        .execute('dbo.sp_admin_list');
    return result.recordset || [];
}

export async function getAdminNotificationsFromDb(adminId) {
    const pool = await getDbPool();
    if (!pool) return [];
    const result = await pool.request().input('admin_id', sql.Int, adminId).execute('dbo.sp_get_admin_notifications');
    return result.recordset || [];
}

export async function markAdminNotificationsReadInDb(adminId, notificationId = null) {
    const pool = await getDbPool();
    if (!pool) return 0;
    const result = await pool.request()
        .input('admin_id', sql.Int, adminId)
        .input('notification_id', sql.Int, notificationId)
        .execute('dbo.sp_mark_admin_notifications_read');
    return result.recordset?.[0]?.updated_count || 0;
}

export async function getAdminReportsFromDb(adminId) {
    const pool = await getDbPool();
    if (!pool) throw Object.assign(new Error('Database unavailable.'), { code: 'DB_UNAVAILABLE', status: 503 });
    const result = await pool.request()
        .input('admin_id', sql.Int, adminId)
        .execute('dbo.sp_admin_reports');
    const sets = result.recordsets || [];
    return {
        overview: sets[0]?.[0] || {},
        courts: sets[1] || [],
        bookings: sets[2] || [],
        maintenance: sets[3] || [],
        memberships: sets[4] || [],
        training: sets[5] || [],
        ratings: sets[6] || [],
        tournaments: sets[7] || [],
        wallet: sets[8] || [],
    };
}

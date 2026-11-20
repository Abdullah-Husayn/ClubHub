import { getDbPool, sql } from '../config/db.js';

/**
 * ============================================================================
 * DATA ACCESS LAYER: Court Maintenance (Task 8)
 * ============================================================================
 */

export async function scheduleMaintenanceInDb({ courtId, adminId, startDate, endDate, reason, cost = 0.00 }) {
    const pool = await getDbPool();
    if (pool) {
        try {
            const result = await pool.request()
                .input('court_id', sql.Int, courtId)
                .input('admin_id', sql.Int, adminId)
                .input('start_date', sql.DateTime2, startDate)
                .input('end_date', sql.DateTime2, endDate)
                .input('reason', sql.NVarChar(255), reason)
                .input('cost', sql.Decimal(10, 2), cost)
                .execute('dbo.sp_schedule_maintenance');
            
            // sp_schedule_maintenance returns 2 recordsets:
            // recordsets[0]: the maintenance details
            // recordsets[1]: the list of conflicting bookings
            return {
                maintenance: result.recordsets[0]?.[0] || null,
                conflictingBookings: result.recordsets[1] || [],
            };
        } catch (err) {
            const error = new Error(err.message);
            if (err.message.includes('INVALID_MAINTENANCE_DATES')) error.code = 'INVALID_DATES';
            else if (err.message.includes('COURT_NOT_FOUND')) error.code = 'NOT_FOUND';
            throw error;
        }
    }

    return {
        maintenance: { maintenance_id: 1, court_id: courtId, start_date: startDate, end_date: endDate, reason, cost, status: 'scheduled' },
        conflictingBookings: [],
    };
}

export async function getCourtMaintenanceFromDb(courtId) {
    const pool = await getDbPool();
    if (pool) {
        const result = await pool.request()
            .input('court_id', sql.Int, courtId)
            .query(`
                SELECT m.maintenance_id, c.name AS court_name, m.start_date, m.end_date,
                       m.reason, m.cost, m.status, m.scheduled_at,
                       u.first_name + ' ' + u.last_name AS scheduled_by_admin
                FROM dbo.[court_maintenance] m
                JOIN dbo.[court] c ON m.court_id = c.court_id
                JOIN dbo.[user] u ON m.admin_id = u.user_id
                WHERE m.court_id = @court_id
                ORDER BY m.start_date DESC;
            `);
        return result.recordset;
    }
    return [];
}

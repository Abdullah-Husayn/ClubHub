import { getDbPool, sql } from '../config/db.js';

function requireMaintenanceDb(pool) {
    if (!pool) throw Object.assign(new Error('Database unavailable.'), { code: 'DB_UNAVAILABLE', status: 503 });
    return pool;
}

/**
 * ============================================================================
 * DATA ACCESS LAYER: Court Maintenance (Task 8)
 * ============================================================================
 */

export async function scheduleMaintenanceInDb({ courtId, adminId, startDate, endDate, reason }) {
    const pool = requireMaintenanceDb(await getDbPool());
    try {
        const result = await pool.request()
            .input('court_id', sql.Int, courtId)
            .input('admin_id', sql.Int, adminId)
            .input('start_date', sql.VarChar(19), startDate)
            .input('end_date', sql.VarChar(19), endDate)
            .input('reason', sql.NVarChar(255), reason)
            .execute('dbo.sp_schedule_maintenance');
        return {
            maintenance: result.recordsets[0]?.[0] || null,
            conflictingBookings: result.recordsets[1] || [],
        };
    } catch (err) {
        const error = new Error(err.message);
        if (err.message.includes('MAINTENANCE_OVERLAP')) error.code = 'MAINTENANCE_OVERLAP';
        else if (err.message.includes('MAINTENANCE_CONFLICTS_MATCH')) error.code = 'MAINTENANCE_CONFLICTS_MATCH';
        else if (err.message.includes('INVALID_MAINTENANCE_DATES')) error.code = 'INVALID_DATES';
        else if (err.message.includes('COURT_NOT_FOUND')) error.code = 'NOT_FOUND';
        else if (err.number === 2812) error.code = 'MAINTENANCE_DB_UPDATE_REQUIRED';
        throw error;
    }
}

export async function syncMaintenanceStatusesInDb() {
    const pool = requireMaintenanceDb(await getDbPool());
    const result = await pool.request().execute('dbo.sp_sync_court_maintenance_status');
    return Number(result.recordset?.[0]?.updated_count || 0);
}

export async function getCourtMaintenanceFromDb(courtId) {
    const pool = requireMaintenanceDb(await getDbPool());
    await pool.request().execute('dbo.sp_sync_court_maintenance_status');
    const result = await pool.request()
        .input('court_id', sql.Int, courtId)
        .query(`
            DECLARE @now DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time');
            SELECT m.maintenance_id, m.court_id, c.name AS court_name,
                   CONVERT(VARCHAR(19), m.start_date, 126)
                       + CASE WHEN m.status IN ('completed', 'cancelled')
                                    AND m.reason <> N'Scheduled surface resurfacing and net inspection'
                              THEN 'Z' ELSE '' END AS start_date,
                   CONVERT(VARCHAR(19), m.end_date, 126)
                       + CASE WHEN m.status IN ('completed', 'cancelled')
                                    AND m.reason <> N'Scheduled surface resurfacing and net inspection'
                              THEN 'Z' ELSE '' END AS end_date,
                   m.reason,
                   CASE
                       WHEN m.status = 'cancelled' THEN 'cancelled'
                       WHEN m.end_date <= @now THEN 'completed'
                       WHEN m.start_date <= @now AND m.end_date > @now THEN 'in_progress'
                       ELSE m.status
                   END AS status,
                   m.scheduled_at,
                   u.first_name + ' ' + u.last_name AS scheduled_by_admin
            FROM dbo.[court_maintenance] m
            JOIN dbo.[court] c ON m.court_id = c.court_id
            JOIN dbo.[user] u ON m.admin_id = u.user_id
            WHERE m.court_id = @court_id
            ORDER BY m.start_date DESC;
        `);
    return result.recordset;
}

export async function getAdminMaintenanceFromDb({ page = 1, pageSize = 10 } = {}) {
    const pool = requireMaintenanceDb(await getDbPool());
    await pool.request().execute('dbo.sp_sync_court_maintenance_status');
    const result = await pool.request()
        .input('page', sql.Int, page)
        .input('page_size', sql.Int, pageSize)
        .query(`
        DECLARE @now DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time');
        ;WITH visible_maintenance AS (
            SELECT m.maintenance_id, m.court_id, c.name AS court_name,
                   CONVERT(VARCHAR(19), m.start_date, 126) AS start_date,
                   CONVERT(VARCHAR(19), m.end_date, 126) AS end_date,
                   m.reason, m.status, m.scheduled_at, u.first_name, u.last_name,
                   ROW_NUMBER() OVER (PARTITION BY m.maintenance_id ORDER BY m.maintenance_id) AS row_num
            FROM dbo.[court_maintenance] m
            JOIN dbo.[court] c ON m.court_id = c.court_id
            JOIN dbo.[user] u ON m.admin_id = u.user_id
            WHERE m.status IN ('scheduled', 'in_progress')
              AND m.end_date > @now
              AND NOT EXISTS (
                  SELECT 1
                  FROM dbo.[court_maintenance] prior
                  WHERE prior.court_id = m.court_id
                    AND prior.maintenance_id <> m.maintenance_id
                    AND prior.status IN ('scheduled', 'in_progress')
                    AND prior.end_date > @now
                    AND prior.start_date < m.end_date
                    AND prior.end_date > m.start_date
                    AND (
                        CASE WHEN prior.start_date <= @now THEN 0 ELSE 1 END
                            < CASE WHEN m.start_date <= @now THEN 0 ELSE 1 END
                        OR (CASE WHEN prior.start_date <= @now THEN 0 ELSE 1 END
                            = CASE WHEN m.start_date <= @now THEN 0 ELSE 1 END
                            AND (prior.start_date < m.start_date
                                 OR (prior.start_date = m.start_date AND prior.maintenance_id < m.maintenance_id)))
                    )
              )
        )
        SELECT maintenance_id, court_id, court_name, start_date, end_date, reason,
               CASE WHEN start_date <= @now THEN 'in_progress' ELSE 'scheduled' END AS status,
               scheduled_at, first_name + ' ' + last_name AS scheduled_by_admin
        FROM visible_maintenance
        WHERE row_num = 1
        ORDER BY start_date, court_name
        OFFSET (@page - 1) * @page_size ROWS FETCH NEXT @page_size ROWS ONLY;

        SELECT COUNT(*) AS total
        FROM dbo.[court_maintenance] m
        WHERE m.status IN ('scheduled', 'in_progress')
          AND m.end_date > @now
          AND NOT EXISTS (
              SELECT 1 FROM dbo.[court_maintenance] prior
              WHERE prior.court_id = m.court_id
                AND prior.maintenance_id <> m.maintenance_id
                AND prior.status IN ('scheduled', 'in_progress')
                AND prior.end_date > @now
                AND prior.start_date < m.end_date
                AND prior.end_date > m.start_date
                AND (
                    CASE WHEN prior.start_date <= @now THEN 0 ELSE 1 END
                        < CASE WHEN m.start_date <= @now THEN 0 ELSE 1 END
                    OR (CASE WHEN prior.start_date <= @now THEN 0 ELSE 1 END
                        = CASE WHEN m.start_date <= @now THEN 0 ELSE 1 END
                        AND (prior.start_date < m.start_date
                             OR (prior.start_date = m.start_date AND prior.maintenance_id < m.maintenance_id)))
                )
          );
    `);
    return { records: result.recordsets[0] || [], total: Number(result.recordsets[1]?.[0]?.total || 0) };
}

export async function updateMaintenanceInDb({ maintenanceId, adminId, startDate, endDate, reason }) {
    const pool = requireMaintenanceDb(await getDbPool());
    try {
        const result = await pool.request()
            .input('maintenance_id', sql.Int, maintenanceId)
            .input('admin_id', sql.Int, adminId)
            .input('start_date', sql.VarChar(19), startDate)
            .input('end_date', sql.VarChar(19), endDate)
            .input('reason', sql.NVarChar(255), reason)
            .execute('dbo.sp_update_court_maintenance');
        return {
            maintenance: result.recordsets[0]?.[0] || null,
            conflictingBookings: result.recordsets[1] || [],
        };
    } catch (err) {
        const error = new Error(err.message);
        if (err.message.includes('INVALID_MAINTENANCE_DATES')) error.code = 'INVALID_DATES';
        else if (err.message.includes('MAINTENANCE_NOT_EDITABLE')) error.code = 'NOT_EDITABLE';
        else if (err.message.includes('INVALID_MAINTENANCE_DETAILS')) error.code = 'INVALID_DETAILS';
        else if (err.number === 2812) error.code = 'MAINTENANCE_DB_UPDATE_REQUIRED';
        throw error;
    }
}

export async function manageActiveMaintenanceInDb({ maintenanceId, adminId, action, endDate }) {
    const pool = requireMaintenanceDb(await getDbPool());
    try {
        const result = await pool.request()
            .input('maintenance_id', sql.Int, maintenanceId)
            .input('admin_id', sql.Int, adminId)
            .input('action', sql.VarChar(20), action)
            .input('end_date', sql.VarChar(19), endDate || null)
            .execute('dbo.sp_manage_active_court_maintenance');
        return result.recordset?.[0] || null;
    } catch (err) {
        const error = new Error(err.message);
        if (err.message.includes('MAINTENANCE_NOT_ACTIVE')) error.code = 'NOT_ACTIVE';
        else if (err.message.includes('MAINTENANCE_NOT_CANCELLABLE')) error.code = 'NOT_ACTIVE';
        else if (err.message.includes('INVALID_DEADLINE')) error.code = 'INVALID_DEADLINE';
        else if (err.number === 2812) error.code = 'MAINTENANCE_DB_UPDATE_REQUIRED';
        throw error;
    }
}

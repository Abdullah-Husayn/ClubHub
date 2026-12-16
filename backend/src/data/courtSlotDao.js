import { getDbPool, sql } from '../config/db.js';

export async function getCourtSlotsFromDb({ courtId, playDate, currentUserId = null }) {
    const pool = await getDbPool();
    if (!pool) throw new Error('Database connection not available.');

    const result = await pool.request()
        .input('court_id', sql.Int, courtId)
        .input('play_date', sql.Date, playDate)
        .input('current_user_id', sql.Int, currentUserId || null)
        .execute('dbo.sp_get_court_slots');

    return result.recordset;
}

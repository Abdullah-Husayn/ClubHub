import { getDbPool, sql } from '../config/db.js';

/**
 * ============================================================================
 * DATA ACCESS LAYER: Bookings (Task 7)
 * ============================================================================
 * Handles court search by availability, atomic booking, and refund on cancel.
 * ============================================================================
 */

export async function searchAvailableCourtsFromDb({ sportId, playDate, startTime, duration = 60 }) {
    const pool = await getDbPool();
    if (pool) {
        // Calculate end time
        const result = await pool.request()
            .input('sport_id', sql.Int, sportId || null)
            .input('play_date', sql.Date, playDate)
            .input('start_time', sql.VarChar(10), startTime)
            .input('duration', sql.Int, duration)
            .query(`
                DECLARE @end_time TIME = DATEADD(minute, @duration, CAST(@start_time AS TIME));
                DECLARE @start_datetime DATETIME2 = CAST(CONCAT(@play_date, ' ', @start_time) AS DATETIME2);
                DECLARE @end_datetime DATETIME2 = CAST(CONCAT(@play_date, ' ', @end_time) AS DATETIME2);

                SELECT 
                    c.court_id,
                    c.name AS court_name,
                    s.sport_id,
                    s.name AS sport_name,
                    c.price_per_hour,
                    c.status
                FROM dbo.[court] c
                JOIN dbo.sport s ON c.sport_id = s.sport_id
                WHERE (@sport_id IS NULL OR c.sport_id = @sport_id)
                  AND c.status = 'available'
                  -- Exclude courts with overlapping maintenance
                  AND c.court_id NOT IN (
                      SELECT court_id FROM dbo.[court_maintenance]
                      WHERE status IN ('scheduled', 'in_progress')
                        AND NOT (end_date <= @start_datetime OR start_date >= @end_datetime)
                  )
                  -- Exclude courts with overlapping confirmed bookings
                  AND c.court_id NOT IN (
                      SELECT court_id FROM dbo.[booking]
                      WHERE play_date = @play_date
                        AND status = 'confirmed'
                        AND NOT (end_time <= CAST(@start_time AS TIME) OR start_time >= @end_time)
                  )
                ORDER BY s.name ASC, c.price_per_hour ASC;
            `);
        return result.recordset;
    }

    return [];
}

export async function bookCourtInDb({ memberId, courtId, playDate, startTime, duration = 60 }) {
    const pool = await getDbPool();
    if (pool) {
        try {
            const result = await pool.request()
                .input('member_id', sql.Int, memberId)
                .input('court_id', sql.Int, courtId)
                .input('play_date', sql.Date, playDate)
                .input('start_time', sql.VarChar(10), startTime)
                .input('duration', sql.Int, duration)
                .execute('dbo.sp_book_court');
            return result.recordset[0];
        } catch (err) {
            const error = new Error(err.message);
            if (err.message.includes('SLOT_ALREADY_BOOKED')) error.code = 'SLOT_ALREADY_BOOKED';
            else if (err.message.includes('SLOT_BLOCKED_TRAINING')) error.code = 'SLOT_BLOCKED_TRAINING';
            else if (err.message.includes('SLOT_BLOCKED_MATCH')) error.code = 'SLOT_BLOCKED_MATCH';
            else if (err.message.includes('COURT_UNDER_MAINTENANCE')) error.code = 'COURT_UNDER_MAINTENANCE';
            else if (err.message.includes('INSUFFICIENT_WALLET_BALANCE')) error.code = 'INSUFFICIENT_WALLET_BALANCE';
            else if (err.message.includes('COURT_NOT_AVAILABLE')) error.code = 'COURT_NOT_AVAILABLE';
            else if (err.message.includes('INVALID_BOOKING_DURATION')) error.code = 'INVALID_BOOKING_DURATION';
            else error.code = 'BOOKING_FAILED';
            throw error;
        }
    }

    return { booking_id: 99, status: 'confirmed', play_date: playDate, start_time: startTime, final_price: 150.00 };
}

export async function cancelBookingInDb({ bookingId, userId, cancellationReason = null }) {
    const pool = await getDbPool();
    if (pool) {
        try {
            const result = await pool.request()
                .input('booking_id', sql.Int, bookingId)
                .input('user_id', sql.Int, userId)
                .input('cancellation_reason', sql.NVarChar(255), cancellationReason)
                .execute('dbo.sp_cancel_booking');
            return result.recordset[0];
        } catch (err) {
            const error = new Error(err.message);
            if (err.message.includes('UNAUTHORIZED_CANCELLATION')) error.code = 'UNAUTHORIZED';
            else if (err.message.includes('BOOKING_NOT_ACTIVE')) error.code = 'BOOKING_NOT_ACTIVE';
            else if (err.message.includes('BOOKING_NOT_FOUND')) error.code = 'NOT_FOUND';
            throw error;
        }
    }

    return { booking_id: bookingId, status: 'cancelled' };
}

export async function getMemberBookingsFromDb(memberId) {
    const pool = await getDbPool();
    if (pool) {
        const result = await pool.request()
            .input('member_id', sql.Int, memberId)
            .query(`
                SELECT 
                    b.booking_id,
                    b.play_date,
                    b.start_time,
                    b.end_time,
                    DATEDIFF(MINUTE, b.start_time, b.end_time) AS duration,
                    c.name AS court_name,
                    s.name AS sport_name,
                    b.base_price,
                    b.discount_applied,
                    b.final_price,
                    b.status,
                    CONVERT(VARCHAR(19), b.booked_at, 126) + 'Z' AS booked_at,
                    CASE WHEN bc.cancelled_at IS NULL THEN NULL
                         ELSE CONVERT(VARCHAR(19), bc.cancelled_at, 126) + 'Z' END AS cancelled_at
                FROM dbo.[booking] b
                JOIN dbo.[court] c ON b.court_id = c.court_id
                JOIN dbo.sport s ON c.sport_id = s.sport_id
                LEFT JOIN dbo.booking_cancellation bc ON bc.booking_id = b.booking_id
                WHERE b.member_id = @member_id
                ORDER BY b.play_date DESC, b.start_time DESC;
            `);
        return result.recordset;
    }
    return [];
}

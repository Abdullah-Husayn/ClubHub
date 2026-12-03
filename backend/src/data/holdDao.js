import { getDbPool, sql } from '../config/db.js';
import { BOOKING_CONFIG } from '../config/bookingConfig.js';

/**
 * ============================================================================
 * DATA ACCESS LAYER: Court Slots & Holds
 * ============================================================================
 * Interfaces with stored procedures:
 * - dbo.sp_get_court_slots
 * - dbo.sp_hold_slot
 * - dbo.sp_confirm_hold
 * - dbo.sp_release_hold
 * - dbo.sp_get_hold
 * ============================================================================
 */

function normalizeError(err) {
    const error = new Error(err.message);
    const msg = err.message || '';

    if (msg.includes('SLOT_ALREADY_HELD')) {
        error.code = 'SLOT_ALREADY_HELD';
        error.status = 409;
    } else if (msg.includes('SLOT_ALREADY_BOOKED')) {
        error.code = 'SLOT_ALREADY_BOOKED';
        error.status = 409;
    } else if (msg.includes('HOLD_ALREADY_CONFIRMED')) {
        error.code = 'HOLD_ALREADY_CONFIRMED';
        error.status = 409;
    } else if (msg.includes('COURT_UNDER_MAINTENANCE')) {
        error.code = 'COURT_UNDER_MAINTENANCE';
        error.status = 409;
    } else if (msg.includes('SLOT_BLOCKED_TRAINING')) {
        error.code = 'SLOT_BLOCKED_TRAINING';
        error.status = 409;
    } else if (msg.includes('SLOT_BLOCKED_MATCH')) {
        error.code = 'SLOT_BLOCKED_MATCH';
        error.status = 409;
    } else if (msg.includes('NO_REFEREE_AVAILABLE')) {
        error.code = 'NO_REFEREE_AVAILABLE';
        error.status = 409;
    } else if (msg.includes('HOLD_EXPIRED')) {
        error.code = 'HOLD_EXPIRED';
        error.status = 410;
    } else if (msg.includes('INSUFFICIENT_WALLET_BALANCE')) {
        error.code = 'INSUFFICIENT_WALLET_BALANCE';
        error.status = 402;
    } else if (msg.includes('COURT_NOT_FOUND') || msg.includes('HOLD_NOT_FOUND') || msg.includes('USER_NOT_FOUND')) {
        error.code = 'NOT_FOUND';
        error.status = 404;
    } else if (msg.includes('CANNOT_HOLD_PAST_SLOT') || msg.includes('INVALID_SLOT_TIME') || msg.includes('COURT_NOT_AVAILABLE')) {
        error.code = 'VALIDATION_ERROR';
        error.status = 400;
    } else if (msg.includes('HOLD_CANCELLED') || msg.includes('HOLD_NOT_ACTIVE')) {
        error.code = 'BAD_REQUEST';
        error.status = 400;
    } else {
        error.code = 'SERVER_ERROR';
        error.status = 500;
    }
    return error;
}

/**
 * Get all 1-hour slots for a court on a date with availability & prices
 */
export async function getCourtSlotsFromDb({ courtId, playDate, currentUserId = null }) {
    const pool = await getDbPool();
    if (!pool) {
        throw new Error('Database connection not available.');
    }

    try {
        const result = await pool.request()
            .input('court_id', sql.Int, courtId)
            .input('play_date', sql.Date, playDate)
            .input('current_user_id', sql.Int, currentUserId || null)
            .execute('dbo.sp_get_court_slots');

        return result.recordset;
    } catch (err) {
        throw normalizeError(err);
    }
}

/**
 * Place a 60-second hold on a slot
 */
export async function holdSlotInDb({ userId, courtId, playDate, startTime, endTime, holdSeconds = BOOKING_CONFIG.HOLD_SECONDS }) {
    const pool = await getDbPool();
    if (!pool) {
        throw new Error('Database connection not available.');
    }

    // Normalize '24:00' to '23:59:59' for SQL Server TIME compatibility
    const normalizedEndTime = endTime === '24:00' ? '23:59:59' : endTime;

    try {
        const result = await pool.request()
            .input('user_id', sql.Int, userId)
            .input('court_id', sql.Int, courtId)
            .input('play_date', sql.Date, playDate)
            .input('start_time', sql.VarChar(10), startTime)
            .input('end_time', sql.VarChar(10), normalizedEndTime)
            .input('hold_seconds', sql.Int, holdSeconds)
            .execute('dbo.sp_hold_slot');

        return result.recordset[0];
    } catch (err) {
        throw normalizeError(err);
    }
}

/**
 * Confirm an active hold: atomicity, wallet deduction, booking insertion
 */
export async function confirmHoldInDb({ holdId, userId, requestReferee = false }) {
    const pool = await getDbPool();
    if (!pool) {
        throw new Error('Database connection not available.');
    }

    try {
        const result = await pool.request()
            .input('hold_id', sql.Int, holdId)
            .input('user_id', sql.Int, userId)
            .input('request_referee', sql.Bit, requestReferee ? 1 : 0)
            .execute('dbo.sp_confirm_hold');

        return result.recordset[0];
    } catch (err) {
        throw normalizeError(err);
    }
}

/**
 * Release an active hold (user cancelled)
 */
export async function releaseHoldInDb({ holdId, userId }) {
    const pool = await getDbPool();
    if (!pool) {
        throw new Error('Database connection not available.');
    }

    try {
        const result = await pool.request()
            .input('hold_id', sql.Int, holdId)
            .input('user_id', sql.Int, userId)
            .execute('dbo.sp_release_hold');

        return result.recordset[0] || { hold_id: holdId, status: 'Released' };
    } catch (err) {
        throw normalizeError(err);
    }
}

/**
 * Inspect a hold: details and server-computed seconds_remaining
 */
export async function getHoldDetailsFromDb({ holdId, userId }) {
    const pool = await getDbPool();
    if (!pool) {
        throw new Error('Database connection not available.');
    }

    try {
        const result = await pool.request()
            .input('hold_id', sql.Int, holdId)
            .input('user_id', sql.Int, userId)
            .execute('dbo.sp_get_hold');

        const hold = result.recordset[0];
        if (!hold) {
            const err = new Error('Hold not found or unauthorized.');
            err.code = 'NOT_FOUND';
            err.status = 404;
            throw err;
        }

        return hold;
    } catch (err) {
        throw normalizeError(err);
    }
}

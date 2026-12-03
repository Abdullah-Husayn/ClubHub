import {
    holdSlotInDb,
    confirmHoldInDb,
    releaseHoldInDb,
    getHoldDetailsFromDb,
} from '../../data/holdDao.js';

/**
 * ============================================================================
 * HOLDS CONTROLLER
 * ============================================================================
 * Handles hold creation, inspection, confirmation, and release.
 * Maps DB domain errors to HTTP status codes:
 * - 409: Slot taken or held, hold already confirmed
 * - 410: Hold expired
 * - 402: Insufficient wallet balance
 * - 403: Forbidden / unauthorized
 * - 404: Not found
 * - 400: Validation error
 * ============================================================================
 */

// POST /api/holds
export async function createHold(req, res) {
    try {
        const userId = req.user.userId;
        const courtId = req.body.court_id || req.body.courtId;
        const playDate = req.body.play_date || req.body.playDate;
        const startTime = req.body.start_time || req.body.startTime;
        let endTime = req.body.end_time || req.body.endTime;

        if (!courtId || !playDate || !startTime) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'court_id, play_date, and start_time are required.',
            });
        }

        // Auto-calculate 1-hour end_time if not provided
        if (!endTime) {
            const startHour = parseInt(startTime.split(':')[0], 10);
            const endHour = startHour + 1;
            endTime = endHour === 24 ? '24:00' : `${String(endHour).padStart(2, '0')}:00`;
        }

        const hold = await holdSlotInDb({
            userId,
            courtId: parseInt(courtId, 10),
            playDate,
            startTime,
            endTime,
        });

        return res.status(201).json({
            message: 'Slot hold placed successfully.',
            hold,
        });
    } catch (err) {
        console.error('Create hold error:', err.message);
        const status = err.status || 500;
        return res.status(status).json({
            code: err.code || 'SERVER_ERROR',
            message: err.message,
        });
    }
}

// GET /api/holds/:id
export async function getHold(req, res) {
    try {
        const userId = req.user.userId;
        const holdId = parseInt(req.params.id, 10);

        if (!holdId) {
            return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Valid hold ID is required.' });
        }

        const hold = await getHoldDetailsFromDb({ holdId, userId });
        return res.status(200).json({ hold });
    } catch (err) {
        console.error('Get hold error:', err.message);
        const status = err.status || 500;
        return res.status(status).json({
            code: err.code || 'SERVER_ERROR',
            message: err.message,
        });
    }
}

// POST /api/holds/:id/confirm
export async function confirmHold(req, res) {
    try {
        const userId = req.user.userId;
        const holdId = parseInt(req.params.id, 10);

        if (!holdId) {
            return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Valid hold ID is required.' });
        }

        const requestReferee = Boolean(req.body?.requestReferee ?? req.body?.request_a_referee ?? false);
        const booking = await confirmHoldInDb({ holdId, userId, requestReferee });
        return res.status(200).json({
            message: 'Hold confirmed and court booked successfully.',
            booking,
        });
    } catch (err) {
        console.error('Confirm hold error:', err.message);
        const status = err.status || 500;
        return res.status(status).json({
            code: err.code || 'SERVER_ERROR',
            message: err.message,
        });
    }
}

// POST /api/holds/:id/cancel
export async function cancelHold(req, res) {
    try {
        const userId = req.user.userId;
        const holdId = parseInt(req.params.id, 10);

        if (!holdId) {
            return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Valid hold ID is required.' });
        }

        const result = await releaseHoldInDb({ holdId, userId });
        return res.status(200).json({
            message: 'Hold released successfully.',
            result,
        });
    } catch (err) {
        console.error('Cancel hold error:', err.message);
        const status = err.status || 500;
        return res.status(status).json({
            code: err.code || 'SERVER_ERROR',
            message: err.message,
        });
    }
}

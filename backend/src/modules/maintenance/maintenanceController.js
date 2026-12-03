import {
    scheduleMaintenanceInDb,
    getCourtMaintenanceFromDb,
    updateMaintenanceInDb,
    manageActiveMaintenanceInDb,
} from '../../data/maintenanceDao.js';

/**
 * ============================================================================
 * COURT MAINTENANCE CONTROLLER (Task 8)
 * ============================================================================
 * Rules:
 * - Admin blocks a court with a maintenance period.
 * - Shows all confirmed bookings that conflict with the maintenance window.
 * - Any booking attempt during a maintenance block is refused.
 * ============================================================================
 */

// POST /api/maintenance/block - Block a court for maintenance (Admin only)
export async function blockCourt(req, res) {
    try {
        const adminId = req.user.userId;
        const { courtId, startDate, endDate, reason, cost } = req.body;

        if (!courtId || !startDate || !endDate || !reason) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'courtId, startDate, endDate, and reason are required.',
            });
        }

        const result = await scheduleMaintenanceInDb({
            courtId: parseInt(courtId, 10),
            adminId,
            startDate: new Date(startDate).toISOString(),
            endDate: new Date(endDate).toISOString(),
            reason: reason.trim(),
            cost: cost ? parseFloat(cost) : 0.00,
        });

        return res.status(201).json({
            message: 'Court maintenance block scheduled successfully.',
            maintenance: result.maintenance,
            conflictingBookingsCount: result.conflictingBookings.length,
            conflictingBookings: result.conflictingBookings,
        });
    } catch (err) {
        console.error('Maintenance block error:', err.message);
        if (err.code === 'INVALID_DATES') {
            return res.status(400).json({
                code: 'INVALID_DATES',
                message: 'End date must be greater than start date.',
            });
        }
        if (err.code === 'NOT_FOUND') {
            return res.status(404).json({ code: 'NOT_FOUND', message: 'Court not found.' });
        }
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}

// GET /api/maintenance/courts/:courtId - List maintenance periods for a court
export async function getCourtMaintenance(req, res) {
    try {
        const { courtId } = req.params;
        const records = await getCourtMaintenanceFromDb(parseInt(courtId, 10));
        return res.status(200).json({ count: records.length, maintenanceRecords: records });
    } catch (err) {
        console.error('Error fetching maintenance:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to fetch maintenance history.' });
    }
}

// PUT /api/maintenance/:maintenanceId - Update a scheduled period (Admin only)
export async function updateCourtMaintenance(req, res) {
    const maintenanceId = Number(req.params.maintenanceId);
    const { startDate, endDate, reason, cost = 0 } = req.body;
    const start = new Date(startDate);
    const end = new Date(endDate);
    const parsedCost = Number(cost);

    if (!Number.isInteger(maintenanceId) || maintenanceId <= 0 ||
        !startDate || !endDate || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) ||
        typeof reason !== 'string' || reason.trim().length < 3 || reason.trim().length > 255 ||
        !Number.isFinite(parsedCost) || parsedCost < 0) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Provide valid maintenance dates, a reason, and a non-negative cost.' });
    }
    if (end <= start || start <= new Date()) {
        return res.status(400).json({ code: 'INVALID_DATES', message: 'Maintenance must start in the future and end after it starts.' });
    }

    try {
        const result = await updateMaintenanceInDb({
            maintenanceId,
            adminId: req.user.userId,
            startDate: start.toISOString(),
            endDate: end.toISOString(),
            reason: reason.trim(),
            cost: parsedCost,
        });
        return res.status(200).json({
            message: 'Court maintenance updated successfully.',
            maintenance: result.maintenance,
            conflictingBookingsCount: result.conflictingBookings.length,
            conflictingBookings: result.conflictingBookings,
        });
    } catch (err) {
        if (err.code === 'INVALID_DATES') {
            return res.status(400).json({ code: err.code, message: 'Maintenance must start in the future and end after it starts.' });
        }
        if (err.code === 'NOT_EDITABLE') {
            return res.status(409).json({ code: err.code, message: 'Only a future scheduled maintenance period can be edited.' });
        }
        if (err.code === 'INVALID_DETAILS') {
            return res.status(400).json({ code: err.code, message: 'Provide a valid reason and non-negative cost.' });
        }
        console.error('Maintenance update error:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to update court maintenance.' });
    }
}

// PATCH /api/maintenance/:maintenanceId/active - update deadline or return a court early
export async function manageActiveCourtMaintenance(req, res) {
    const maintenanceId = Number(req.params.maintenanceId);
    const { action, endDate } = req.body;
    if (!Number.isInteger(maintenanceId) || maintenanceId <= 0 || !['return', 'deadline'].includes(action)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Provide a valid maintenance record and action.' });
    }
    let endDateIso;
    if (action === 'deadline') {
        const end = new Date(endDate);
        if (!endDate || Number.isNaN(end.getTime()) || end <= new Date()) {
            return res.status(400).json({ code: 'INVALID_DEADLINE', message: 'Choose a deadline in the future.' });
        }
        endDateIso = end.toISOString();
    }
    try {
        const maintenance = await manageActiveMaintenanceInDb({
            maintenanceId,
            adminId: req.user.userId,
            action,
            endDate: endDateIso,
        });
        return res.status(200).json({ message: action === 'return' ? 'Court returned from maintenance.' : 'Maintenance deadline updated.', maintenance });
    } catch (err) {
        if (err.code === 'NOT_ACTIVE') return res.status(409).json({ code: err.code, message: 'This maintenance period is no longer active.' });
        if (err.code === 'INVALID_DEADLINE') return res.status(400).json({ code: err.code, message: 'Choose a deadline in the future.' });
        console.error('Active maintenance update error:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to update active maintenance.' });
    }
}

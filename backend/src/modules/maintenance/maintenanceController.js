import {
    scheduleMaintenanceInDb,
    getCourtMaintenanceFromDb,
    getAdminMaintenanceFromDb,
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
        const { courtId, startDate, endDate, reason } = req.body || {};
        const parsedCourtId = Number(courtId);
        const start = new Date(startDate);
        const end = new Date(endDate);

        if (!Number.isInteger(parsedCourtId) || parsedCourtId <= 0 ||
            !startDate || !endDate || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) ||
            typeof reason !== 'string' || reason.trim().length < 3 || reason.trim().length > 255) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Choose a court, valid maintenance dates, and a reason between 3 and 255 characters.',
            });
        }
        if (start <= new Date()) return res.status(400).json({ code: 'INVALID_DATES', message: 'Maintenance must start in the future and end after it starts.' });
        if (end <= start) return res.status(400).json({ code: 'INVALID_DATES', message: 'Maintenance must end after it starts.' });

        const result = await scheduleMaintenanceInDb({
            courtId: parsedCourtId,
            adminId,
            startDate: start.toISOString(),
            endDate: end.toISOString(),
            reason: reason.trim(),
        });

        return res.status(201).json({
            message: 'Court maintenance block scheduled successfully.',
            maintenance: result.maintenance,
            conflictingBookingsCount: result.conflictingBookings.length,
            conflictingBookings: result.conflictingBookings,
        });
    } catch (err) {
        if (err.code === 'INVALID_DATES') {
            return res.status(400).json({
                code: 'INVALID_DATES',
                message: 'End date must be greater than start date.',
            });
        }
        if (err.code === 'NOT_FOUND') {
            return res.status(404).json({ code: 'NOT_FOUND', message: 'Court not found.' });
        }
        if (err.code === 'MAINTENANCE_OVERLAP') return res.status(409).json({ code: err.code, message: 'This court already has a maintenance period that overlaps those dates.' });
        if (err.code === 'MAINTENANCE_CONFLICTS_MATCH') return res.status(409).json({ code: err.code, message: 'A tournament match is scheduled at this court during that time.' });
        if (err.code === 'MAINTENANCE_DB_UPDATE_REQUIRED') return res.status(503).json({ code: err.code, message: 'Maintenance database procedures are not installed. Run the maintenance database deployment command, then refresh.' });
        if (err.code === 'DB_UNAVAILABLE') return res.status(503).json({ code: err.code, message: 'The database is temporarily unavailable.' });
        console.error('Maintenance block error:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Could not schedule court maintenance.' });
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
        if (err.code === 'DB_UNAVAILABLE') return res.status(503).json({ code: err.code, message: 'The database is temporarily unavailable.' });
        if (err.number === 207 || err.number === 208 || err.number === 2812) return res.status(503).json({ code: 'MAINTENANCE_DB_UPDATE_REQUIRED', message: 'Maintenance database updates are not installed. Run the maintenance database deployment command, then refresh.' });
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to fetch maintenance history.' });
    }
}

export async function getAdminMaintenance(req, res) {
    try {
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const pageSize = 10;
        const result = await getAdminMaintenanceFromDb({ page, pageSize });
        return res.json({ count: result.total, maintenanceRecords: result.records, page, pageSize, totalPages: Math.ceil(result.total / pageSize) });
    } catch (err) {
        console.error('Admin maintenance list failed:', err.message);
        if (err.code === 'DB_UNAVAILABLE') return res.status(503).json({ code: err.code, message: 'The database is temporarily unavailable.' });
        if ([207, 208].includes(err.number)) return res.status(503).json({ code: 'MAINTENANCE_DB_UPDATE_REQUIRED', message: 'Maintenance database updates are not installed. Run the maintenance database deployment command, then refresh.' });
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to fetch maintenance.' });
    }
}

// PUT /api/maintenance/:maintenanceId - Update a scheduled period (Admin only)
export async function updateCourtMaintenance(req, res) {
    const maintenanceId = Number(req.params.maintenanceId);
    const { startDate, endDate, reason } = req.body;
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (!Number.isInteger(maintenanceId) || maintenanceId <= 0 ||
        !startDate || !endDate || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) ||
        typeof reason !== 'string' || reason.trim().length < 3 || reason.trim().length > 255) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Provide valid maintenance dates and a reason.' });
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
            return res.status(400).json({ code: err.code, message: 'Provide a valid reason.' });
        }
        if (err.code === 'MAINTENANCE_DB_UPDATE_REQUIRED') return res.status(503).json({ code: err.code, message: 'Maintenance database procedures are not installed. Run the maintenance database deployment command, then refresh.' });
        if (err.code === 'DB_UNAVAILABLE') return res.status(503).json({ code: err.code, message: 'The database is temporarily unavailable.' });
        console.error('Maintenance update error:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to update court maintenance.' });
    }
}

// PATCH /api/maintenance/:maintenanceId/active - update deadline or return a court early
export async function manageActiveCourtMaintenance(req, res) {
    const maintenanceId = Number(req.params.maintenanceId);
    const { action, endDate } = req.body;
    if (!Number.isInteger(maintenanceId) || maintenanceId <= 0 || !['return', 'deadline', 'cancel'].includes(action)) {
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
        const messages = { return: 'Court returned from maintenance.', deadline: 'Maintenance deadline updated.', cancel: 'Maintenance was cancelled.' };
        return res.status(200).json({ message: messages[action], maintenance });
    } catch (err) {
        if (err.code === 'NOT_ACTIVE') return res.status(409).json({ code: err.code, message: 'This maintenance period is no longer active or scheduled.' });
        if (err.code === 'INVALID_DEADLINE') return res.status(400).json({ code: err.code, message: 'Choose a deadline in the future.' });
        if (err.code === 'MAINTENANCE_DB_UPDATE_REQUIRED') return res.status(503).json({ code: err.code, message: 'Maintenance database procedures are not installed. Run the maintenance database deployment command, then refresh.' });
        if (err.code === 'DB_UNAVAILABLE') return res.status(503).json({ code: err.code, message: 'The database is temporarily unavailable.' });
        console.error('Active maintenance update error:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to update active maintenance.' });
    }
}

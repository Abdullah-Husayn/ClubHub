import {
    scheduleMaintenanceInDb,
    getCourtMaintenanceFromDb,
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

import {
    getAllSportsFromDb,
    getAllCourtsFromDb,
    getCourtByIdFromDb,
    addCourtInDb,
    updateCourtInDb,
    setCourtStatusInDb,
} from '../../data/courtDao.js';
import { getCourtSlotsFromDb } from '../../data/holdDao.js';

/**
 * ============================================================================
 * COURTS & SPORTS CONTROLLER (Task 4)
 * ============================================================================
 */

// GET /api/courts/sports - List all sports
export async function getSports(req, res) {
    try {
        const sports = await getAllSportsFromDb();
        return res.status(200).json({ sports });
    } catch (err) {
        console.error('Error fetching sports:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to fetch sports.' });
    }
}

// GET /api/courts - List courts (filter by sportId, status)
export async function getCourts(req, res) {
    try {
        const { sportId, status } = req.query;
        const courts = await getAllCourtsFromDb({ sportId, status });
        return res.status(200).json({ count: courts.length, courts });
    } catch (err) {
        console.error('Error fetching courts:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to fetch courts.' });
    }
}

// GET /api/courts/:courtId - Get single court
export async function getCourtById(req, res) {
    try {
        const { courtId } = req.params;
        const court = await getCourtByIdFromDb(courtId);
        if (!court) {
            return res.status(404).json({ code: 'NOT_FOUND', message: 'Court not found.' });
        }
        return res.status(200).json({ court });
    } catch (err) {
        console.error('Error fetching court:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to fetch court.' });
    }
}

// POST /api/courts - Add new court (Admin only)
export async function addCourt(req, res) {
    try {
        const { name, sportId, pricePerHour } = req.body;
        if (!name || !sportId || pricePerHour === undefined) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Court name, sportId, and pricePerHour are required.',
            });
        }

        const newCourt = await addCourtInDb({
            name: name.trim(),
            sportId: parseInt(sportId, 10),
            pricePerHour: parseFloat(pricePerHour),
        });

        return res.status(201).json({
            message: 'Court created successfully.',
            court: newCourt,
        });
    } catch (err) {
        console.error('Error adding court:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}

// PUT /api/courts/:courtId - Edit court details (Admin only)
export async function updateCourt(req, res) {
    try {
        const { courtId } = req.params;
        const { name, sportId, pricePerHour } = req.body;

        if (!name || !sportId || pricePerHour === undefined) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Court name, sportId, and pricePerHour are required.',
            });
        }

        const updated = await updateCourtInDb({
            courtId: parseInt(courtId, 10),
            name: name.trim(),
            sportId: parseInt(sportId, 10),
            pricePerHour: parseFloat(pricePerHour),
        });

        if (!updated) {
            return res.status(404).json({ code: 'NOT_FOUND', message: 'Court not found.' });
        }

        return res.status(200).json({
            message: 'Court updated successfully.',
            court: updated,
        });
    } catch (err) {
        console.error('Error updating court:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}

// PATCH /api/courts/:courtId/status - Activate/Deactivate court (Admin only)
export async function setCourtStatus(req, res) {
    try {
        const { courtId } = req.params;
        const { status } = req.body; // 'available', 'closed', 'maintenance'

        if (!['available', 'closed'].includes(status)) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: "Choose 'available' or 'closed'. Maintenance must be created with its details.",
            });
        }

        const court = await setCourtStatusInDb(parseInt(courtId, 10), status);
        if (!court) {
            return res.status(404).json({ code: 'NOT_FOUND', message: 'Court not found.' });
        }

        return res.status(200).json({
            message: `Court status updated to '${status}'.`,
            court,
        });
    } catch (err) {
        console.error('Error setting court status:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}

// GET /api/courts/:courtId/slots?date=YYYY-MM-DD
export async function getCourtSlots(req, res) {
    try {
        const { courtId } = req.params;
        const playDate = req.query.date || req.query.playDate;

        if (!playDate) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Query parameter date (YYYY-MM-DD) is required.',
            });
        }

        const currentUserId = req.user?.userId || null;
        const slots = await getCourtSlotsFromDb({
            courtId: parseInt(courtId, 10),
            playDate,
            currentUserId,
        });

        return res.status(200).json({
            courtId: parseInt(courtId, 10),
            date: playDate,
            count: slots.length,
            slots,
        });
    } catch (err) {
        console.error('Error fetching court slots:', err.message);
        const status = err.status || 500;
        return res.status(status).json({
            code: err.code || 'SERVER_ERROR',
            message: err.message,
        });
    }
}

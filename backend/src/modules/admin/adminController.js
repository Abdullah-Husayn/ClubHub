import bcrypt from 'bcryptjs';
import {
    getPendingCoachesFromDb,
    acceptCoachInDb,
    createAdminInDb,
} from '../../data/userDao.js';
import { getAdminNotificationsFromDb, markAdminNotificationsReadInDb } from '../../data/adminDao.js';

/**
 * ============================================================================
 * ADMIN CONTROLLER
 * ============================================================================
 * Handles administrative actions:
 * 1. getPendingCoaches - Lists all coach accounts awaiting approval.
 * 2. acceptCoach       - Approves a coach account so they can log in.
 * 3. createAdmin       - Creates a new admin account (linked by hired_by_admin_id).
 * ============================================================================
 */

/**
 * GET /api/admin/pending-coaches
 */
export async function getPendingCoaches(req, res) {
    try {
        const coaches = await getPendingCoachesFromDb();
        return res.status(200).json({
            count: coaches.length,
            coaches,
        });
    } catch (error) {
        console.error('Error fetching pending coaches:', error.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to retrieve pending coaches.' });
    }
}

/**
 * POST /api/admin/accept-coach
 * Body: { coachUserId }
 */
export async function acceptCoach(req, res) {
    try {
        const { coachUserId } = req.body;
        const adminUserId = req.user.userId; // Retrieved from decoded JWT

        if (!coachUserId) {
            return res.status(400).json({ code: 'MISSING_DATA', message: 'Please specify the coachUserId to accept.' });
        }

        const updatedCoach = await acceptCoachInDb(coachUserId, adminUserId);

        return res.status(200).json({
            message: 'Coach approved successfully. The coach can now log in.',
            coach: updatedCoach,
        });
    } catch (error) {
        console.error('Error accepting coach:', error.message);
        if (error.code === 'COACH_NOT_FOUND') {
            return res.status(404).json({ code: 'NOT_FOUND', message: 'Coach not found.' });
        }
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to accept coach.' });
    }
}

/**
 * POST /api/admin/create-admin
 * Body: { email, password, salary }
 */
export async function createAdmin(req, res) {
    try {
        const creatorAdminId = req.user.userId;
        const { email, password, salary } = req.body;

        if (!email || !password || salary === undefined || !Number.isFinite(Number(salary)) || Number(salary) < 0) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Enter a valid email, password, and non-negative salary.',
            });
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Enter a valid email address.' });

        if (password.length < 8) {
            return res.status(400).json({
                code: 'PASSWORD_TOO_SHORT',
                message: 'Admin password must be at least 8 characters long.',
            });
        }

        // Hash the admin's password
        const passwordHash = await bcrypt.hash(password, 10);

        const newAdmin = await createAdminInDb({
            creatorAdminId,
            passwordHash,
            email: email.trim().toLowerCase(),
            salary: Number(salary),
        });

        return res.status(201).json({
            message: 'New Admin created successfully.',
            admin: newAdmin,
        });
    } catch (error) {
        console.error('Error creating admin:', error.message);
        if (error.code === 'EMAIL_TAKEN') {
            return res.status(409).json({ code: 'EMAIL_TAKEN', message: 'An account with this email already exists.' });
        }
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to create new admin.' });
    }
}

export async function getAdminNotifications(req, res) {
    try {
        const notifications = await getAdminNotificationsFromDb(req.user.userId);
        return res.status(200).json({ notifications });
    } catch (error) {
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Could not load notifications.' });
    }
}

export async function markAdminNotificationsRead(req, res) {
    const notificationId = req.body.notificationId == null ? null : Number(req.body.notificationId);
    if (notificationId !== null && (!Number.isInteger(notificationId) || notificationId <= 0)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a valid notification.' });
    }
    try {
        const updatedCount = await markAdminNotificationsReadInDb(req.user.userId, notificationId);
        return res.status(200).json({ updatedCount });
    } catch (error) {
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Could not update notifications.' });
    }
}

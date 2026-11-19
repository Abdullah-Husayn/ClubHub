import bcrypt from 'bcryptjs';
import {
    getPendingCoachesFromDb,
    acceptCoachInDb,
    createAdminInDb,
} from '../../data/userDao.js';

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
 * Body: { username, email, password, firstName, lastName, phone, salary }
 */
export async function createAdmin(req, res) {
    try {
        const creatorAdminId = req.user.userId;
        const { username, email, password, firstName, lastName, phone, salary } = req.body;

        if (!username || !email || !password || !firstName || !lastName || !phone) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'All fields (username, email, password, name, phone) are required.',
            });
        }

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
            username: username.trim(),
            passwordHash,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: email.trim().toLowerCase(),
            phone: phone.trim(),
            salary: parseFloat(salary) || 0.00,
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
        if (error.code === 'USERNAME_TAKEN') {
            return res.status(409).json({ code: 'USERNAME_TAKEN', message: 'This username is already taken.' });
        }
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to create new admin.' });
    }
}

import bcrypt from 'bcryptjs';
import {
    getPendingCoachesFromDb,
    acceptCoachInDb,
    createAdminInDb,
    deleteAdminFromDb,
    updateAdminInDb,
} from '../../data/userDao.js';
import {
    getAdminNotificationsFromDb,
    getAdminReportsFromDb,
    getAdminTeamFromDb,
    markAdminNotificationsReadInDb,
} from '../../data/adminDao.js';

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

        if (!email || !password || salary === undefined || !Number.isFinite(Number(salary)) || Number(salary) < 0 || Number(salary) > 99999999.99) {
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
        if (error.code === 'USERNAME_TAKEN') {
            return res.status(409).json({ code: 'USERNAME_TAKEN', message: 'That username is already in use.' });
        }
        if (error.code === 'UNAUTHORIZED_ADMIN') {
            return res.status(403).json({ code: 'UNAUTHORIZED_ADMIN', message: 'Only administrators can create admin accounts.' });
        }
        if (error.code === 'ADMIN_DB_PROCEDURE_MISSING') {
            return res.status(503).json({ code: error.code, message: 'Admin account creation is not installed in the database. Run npm run setup-db from the project root, then retry.' });
        }
        if (error.code === 'ADMIN_DB_SETUP_REQUIRED') return res.status(503).json({ code: error.code, message: 'The admin database schema is outdated. Run the database setup, then retry.' });
        if (error.code === 'INVALID_SALARY') return res.status(400).json({ code: error.code, message: 'Salary must be no greater than EGP 99,999,999.99.' });
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to create new admin.' });
    }
}

export async function getAdminTeam(req, res) {
    try {
        const admins = await getAdminTeamFromDb(req.user.userId);
        return res.json({ count: admins.length, admins });
    } catch (error) {
        console.error('Admin team list failed:', error.message);
        if (Number(error.number) === 51020) return res.status(403).json({ code: 'UNAUTHORIZED_ADMIN', message: 'Administrator privileges required to view the admin team.' });
        if (error.code === 'DB_UNAVAILABLE') return res.status(503).json({ code: error.code, message: 'The database is temporarily unavailable.' });
        if ([207, 208, 2812].includes(error.number)) return res.status(503).json({ code: 'ADMIN_DB_UPDATE_REQUIRED', message: 'The admin list database procedure is not installed. Run npm run setup-db from the project root, then refresh.' });
        return res.status(503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not load the admin team.' });
    }
}

export async function deleteAdmin(req, res) {
    const targetAdminId = Number(req.params.adminId);
    if (!Number.isInteger(targetAdminId) || targetAdminId <= 0) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a valid administrator.' });
    }
    try {
        const deleted = await deleteAdminFromDb(req.user.userId, targetAdminId);
        return res.status(200).json({ message: 'Administrator removed successfully.', deleted });
    } catch (error) {
        console.error('Delete admin failed:', error.message);
        if (error.code === 'UNAUTHORIZED_HEAD_ADMIN') {
            return res.status(403).json({ code: 'HEAD_ADMIN_ONLY', message: 'Only the head administrator can delete an administrator.' });
        }
        if (error.code === 'CANNOT_DELETE_HEAD_ADMIN') {
            return res.status(400).json({ code: 'CANNOT_DELETE_HEAD_ADMIN', message: 'The head administrator account cannot be deleted.' });
        }
        if (error.code === 'ADMIN_NOT_FOUND') {
            return res.status(404).json({ code: 'NOT_FOUND', message: 'Administrator not found.' });
        }
        if (error.code === 'ADMIN_DB_PROCEDURE_MISSING') {
            return res.status(503).json({ code: error.code, message: 'Admin deletion is not installed in the database. Run npm run setup-db from the project root, then retry.' });
        }
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Could not remove administrator.' });
    }
}

export async function updateAdmin(req, res) {
    const targetAdminId = Number(req.params.adminId);
    const { userName, password, firstName, lastName, email, phone = null, salary } = req.body || {};
    if (!Number.isInteger(targetAdminId) || targetAdminId <= 0) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a valid administrator.' });
    }
    if (typeof userName !== 'string' || !/^[a-zA-Z0-9_]{3,50}$/.test(userName.trim())
        || (password !== undefined && (typeof password !== 'string' || password.length < 8 || password.length > 72))
        || typeof firstName !== 'string' || !firstName.trim() || firstName.trim().length > 50
        || typeof lastName !== 'string' || !lastName.trim() || lastName.trim().length > 50
        || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        || (phone !== null && typeof phone !== 'string')
        || !Number.isFinite(Number(salary)) || Number(salary) < 0 || Number(salary) > 99999999.99) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Enter valid administrator name, email, phone, and salary.' });
    }
    try {
        const passwordHash = password ? await bcrypt.hash(password, 10) : null;
        const admin = await updateAdminInDb({
            requestingAdminId: req.user.userId,
            targetAdminId,
            userName: userName.trim(),
            passwordHash,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: email.trim().toLowerCase(),
            phone: phone?.trim() || null,
            salary: Number(salary),
        });
        return res.json({ admin });
    } catch (error) {
        if (error.code === 'UNAUTHORIZED_HEAD_ADMIN') return res.status(403).json({ code: 'HEAD_ADMIN_ONLY', message: 'Only the head administrator can edit another administrator.' });
        if (error.code === 'ADMIN_NOT_FOUND') return res.status(404).json({ code: 'NOT_FOUND', message: 'Administrator not found.' });
        if (error.code === 'CANNOT_EDIT_HEAD_ADMIN') return res.status(400).json({ code: error.code, message: 'The head administrator profile cannot be edited here.' });
        if (error.code === 'EMAIL_TAKEN') return res.status(409).json({ code: error.code, message: 'An account with this email already exists.' });
        if (error.code === 'USERNAME_TAKEN') return res.status(409).json({ code: error.code, message: 'This username is already in use.' });
        if (error.code === 'INVALID_USERNAME') return res.status(400).json({ code: error.code, message: 'Use 3–50 letters, numbers, or underscores for the username.' });
        if (error.code === 'INVALID_SALARY') return res.status(400).json({ code: error.code, message: 'Salary must be no greater than EGP 99,999,999.99.' });
        if (error.code === 'ADMIN_DB_PROCEDURE_MISSING') return res.status(503).json({ code: error.code, message: 'Admin editing is not installed. Run npm run setup-db, then retry.' });
        console.error('Edit admin failed:', error.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Could not update administrator.' });
    }
}

export async function getAdminReports(req, res) {
    try {
        const reports = await getAdminReportsFromDb(req.user.userId);
        return res.status(200).json({ reports });
    } catch (error) {
        console.error('Admin reports failed:', error.message);
        if (Number(error.number) === 51020) return res.status(403).json({ code: 'UNAUTHORIZED_ADMIN', message: 'Administrator privileges required.' });
        if (error.code === 'DB_UNAVAILABLE') return res.status(503).json({ code: error.code, message: 'The database is temporarily unavailable.' });
        if ([207, 208, 2812].includes(error.number)) return res.status(503).json({ code: 'ADMIN_DB_UPDATE_REQUIRED', message: 'The reports database procedure is not installed. Run npm run setup-db from the project root, then retry.' });
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Could not load club reports.' });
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

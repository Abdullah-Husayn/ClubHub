import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {
    registerMemberInDb,
    registerCoachInDb,
    getUserForLoginFromDb,
    getUserProfileFromDb,
    getUserPasswordHashFromDb,
    setUserPasswordHashInDb,
    updateUserProfileInDb,
} from '../../data/userDao.js';

// Secret key used to sign JWT tokens
const JWT_SECRET = process.env.SESSION_SECRET || 'clubhub_super_secret_jwt_key_2026';

/**
 * ============================================================================
 * AUTH CONTROLLER
 * ============================================================================
 */

/**
 * 1. REGISTER USER (Member or Coach)
 * POST /api/auth/register
 */
export async function register(req, res) {
    try {
        let { firstName, lastName, full_name, username, email, phone, role, password, sport, bio } = req.body;

        if (!firstName && full_name) {
            const parts = full_name.trim().split(' ');
            firstName = parts[0] || '';
            lastName = parts.slice(1).join(' ') || parts[0];
        }

        if (!username || !email || !password || !phone) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'Username, email, phone, and password are required.',
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                code: 'PASSWORD_TOO_SHORT',
                message: 'Password must be at least 8 characters long.',
            });
        }

        const targetRole = role === 'coach' ? 'coach' : 'member';
        const saltRounds = 10;
        const passwordHash = await bcrypt.hash(password, saltRounds);

        let createdUser = null;

        if (targetRole === 'coach') {
            createdUser = await registerCoachInDb({
                username: username.trim(),
                passwordHash,
                firstName: (firstName || username).trim(),
                lastName: (lastName || '').trim(),
                email: email.trim().toLowerCase(),
                phone: phone.trim(),
                sport: sport || null,
                bio: bio || null,
            });
        } else {
            createdUser = await registerMemberInDb({
                username: username.trim(),
                passwordHash,
                firstName: (firstName || username).trim(),
                lastName: (lastName || '').trim(),
                email: email.trim().toLowerCase(),
                phone: phone.trim(),
            });
        }

        return res.status(201).json({
            message: 'Account registered successfully.',
            user: {
                userId: createdUser.user_id,
                username: createdUser.user_name,
                firstName: createdUser.first_name,
                lastName: createdUser.last_name,
                fullName: `${createdUser.first_name} ${createdUser.last_name}`.trim(),
                name: `${createdUser.first_name} ${createdUser.last_name}`.trim(),
                email: createdUser.email,
                phone: createdUser.phone,
                role: createdUser.role,
                status: createdUser.status,
            },
        });

    } catch (error) {
        console.error('Registration error:', error.message);
        if (error.code === 'EMAIL_TAKEN') {
            return res.status(409).json({ code: 'EMAIL_TAKEN', message: 'An account with this email already exists.' });
        }
        if (error.code === 'USERNAME_TAKEN') {
            return res.status(409).json({ code: 'USERNAME_TAKEN', message: 'This username is already taken.' });
        }
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Internal server error during registration.' });
    }
}

/**
 * 2. LOGIN USER (Admin, Coach, or Member)
 * POST /api/auth/login
 */
export async function login(req, res) {
    try {
        const { identifier, password } = req.body;

        if (!identifier || !password) {
            return res.status(400).json({
                code: 'INVALID_CREDENTIALS',
                message: 'Please provide both username/email and password.',
            });
        }

        const user = await getUserForLoginFromDb(identifier.trim());

        if (!user) {
            return res.status(401).json({
                code: 'INVALID_CREDENTIALS',
                message: 'Invalid username, email, or password.',
            });
        }

        const isPasswordValid = await bcrypt.compare(password, user.password_hash);
        if (!isPasswordValid) {
            return res.status(401).json({
                code: 'INVALID_CREDENTIALS',
                message: 'Invalid username, email, or password.',
            });
        }

        // Coach approval check
        if (user.role === 'coach' && user.status === 'pending') {
            return res.status(403).json({
                code: 'ACCOUNT_PENDING',
                message: 'Your coach account is under review by an administrator. Please wait for approval.',
            });
        }

        const token = jwt.sign(
            {
                userId: user.user_id,
                username: user.user_name,
                role: user.role,
            },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ').trim();
        const profileComplete = Boolean(user.first_name && user.last_name && user.phone && user.user_name);
        return res.status(200).json({
            token,
            user: {
                userId: user.user_id,
                username: user.user_name,
                firstName: user.first_name,
                lastName: user.last_name,
                fullName,
                name: fullName || (user.role === 'admin' ? 'Administrator' : user.email),
                email: user.email,
                phone: user.phone,
                role: user.role,
                status: user.status,
                walletBalance: user.wallet_balance,
                hiredByAdminId: user.hired_by_admin_id ?? null,
                isHeadAdmin: user.role === 'admin' && user.hired_by_admin_id == null,
                profileComplete,
                mustCompleteProfile: user.role === 'admin' && !profileComplete,
            },
        });

    } catch (error) {
        console.error('Login error:', error.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Internal server error during login.' });
    }
}

/**
 * 3. GET CURRENT USER PROFILE
 * GET /api/auth/me
 * Protected by: authenticateToken
 */
export async function getProfile(req, res) {
    try {
        const profile = await getUserProfileFromDb(req.user.userId);
        if (!profile) {
            return res.status(404).json({ code: 'USER_NOT_FOUND', message: 'User not found.' });
        }

        const fullName = [profile.first_name, profile.last_name].filter(Boolean).join(' ').trim();
        const profileComplete = Boolean(profile.first_name && profile.last_name && profile.phone && profile.user_name);
        return res.status(200).json({
            user: {
                userId: profile.user_id,
                username: profile.user_name,
                firstName: profile.first_name,
                lastName: profile.last_name,
                fullName,
                name: fullName || (profile.role === 'admin' ? 'Administrator' : profile.email),
                email: profile.email,
                phone: profile.phone,
                gender: profile.gender,
                dateOfBirth: profile.date_of_birth,
                walletBalance: profile.wallet_balance,
                role: profile.role,
                createdAt: profile.created_at,
                // Role specific
                bio: profile.coach_bio,
                sport: profile.coach_sport_name,
                isAccepted: profile.coach_is_accepted,
                salary: profile.admin_salary,
                hireDate: profile.admin_hire_date,
                hiredByAdminId: profile.hired_by_admin_id ?? null,
                isHeadAdmin: profile.role === 'admin' && profile.hired_by_admin_id == null,
                profileComplete,
                mustCompleteProfile: profile.role === 'admin' && !profileComplete,
            },
        });
    } catch (error) {
        console.error('Profile fetch error:', error.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to retrieve profile.' });
    }
}

export async function updateProfile(req, res) {
    const firstName = typeof req.body.firstName === 'string' ? req.body.firstName.trim() : '';
    const lastName = typeof req.body.lastName === 'string' ? req.body.lastName.trim() : '';
    const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
    const initialUsername = req.body.username == null ? null : String(req.body.username).trim();
    if (!firstName || firstName.length > 50 || !lastName || lastName.length > 50 || !phone || phone.length > 25) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Enter your first name, last name, and a valid phone number.' });
    }
    if (initialUsername !== null && !/^[a-zA-Z0-9_]{3,50}$/.test(initialUsername)) {
        return res.status(400).json({ code: 'INVALID_USERNAME', message: 'Username must be 3–50 letters, numbers, or underscores.' });
    }
    try {
        const user = await updateUserProfileInDb({ userId: req.user.userId, firstName, lastName, phone, initialUsername });
        if (!user) return res.status(404).json({ code: 'USER_NOT_FOUND', message: 'User not found.' });
        return res.status(200).json({ user: { userId: user.user_id, username: user.user_name, firstName: user.first_name, lastName: user.last_name, fullName: `${user.first_name} ${user.last_name}`, name: `${user.first_name} ${user.last_name}`, email: user.email, phone: user.phone, role: user.role, hiredByAdminId: user.hired_by_admin_id ?? null, isHeadAdmin: user.role === 'admin' && user.hired_by_admin_id == null, profileComplete: true, mustCompleteProfile: false } });
    } catch (error) {
        if (error.code === 'USERNAME_TAKEN' || error.message.includes('USERNAME_TAKEN')) return res.status(409).json({ code: 'USERNAME_TAKEN', message: 'This username is already in use.' });
        if (error.code === 'USERNAME_REQUIRED' || error.message.includes('USERNAME_REQUIRED')) return res.status(400).json({ code: 'USERNAME_REQUIRED', message: 'Choose a username to finish setting up your admin account.' });
        if (error.code === 'USERNAME_LOCKED' || error.message.includes('USERNAME_LOCKED')) return res.status(400).json({ code: 'USERNAME_LOCKED', message: 'Username cannot be changed.' });
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Could not update your profile.' });
    }
}

export async function changePassword(req, res) {
    const { currentPassword, newPassword } = req.body;
    if (typeof currentPassword !== 'string' || !currentPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Enter your current password and a new password with at least 8 characters.' });
    }
    try {
        const currentHash = await getUserPasswordHashFromDb(req.user.userId);
        if (!currentHash || !(await bcrypt.compare(currentPassword, currentHash))) {
            return res.status(400).json({ code: 'CURRENT_PASSWORD_INVALID', message: 'Current password is incorrect.' });
        }
        const newHash = await bcrypt.hash(newPassword, 10);
        await setUserPasswordHashInDb(req.user.userId, newHash);
        return res.status(200).json({ message: 'Password updated successfully.' });
    } catch (error) {
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Could not update your password.' });
    }
}

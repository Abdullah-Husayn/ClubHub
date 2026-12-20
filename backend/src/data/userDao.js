import { getDbPool, sql } from '../config/db.js';
import bcrypt from 'bcryptjs';

/**
 * ============================================================================
 * DATA ACCESS LAYER: User & Auth
 * ============================================================================
 * As required by the course:
 * - No raw SQL query strings inside route controllers.
 * - All database calls go through this data layer and execute Stored Procedures.
 * - Includes a safe development fallback if SQL Server is not currently started.
 * ============================================================================
 */

// In-Memory Dev Store Fallback
const devFallbackUsers = [
    {
        user_id: 1,
        user_name: 'headadmin',
        email: 'admin@clubhub.com',
        password_hash: '$2b$10$oUlZL.dXFhWfFEXlBRyi5ewAcNZINltfDofK/S/Vb6q03eZBGyWde',
        first_name: 'Club',
        last_name: 'Admin',
        phone: '+201000000001',
        wallet_balance: 0.00,
        role: 'admin',
        status: 'active',
        hired_by_admin_id: null,
    },
    {
        user_id: 2,
        user_name: 'coach',
        email: 'coach@clubhub.com',
        password_hash: '$2b$10$JG2N0UuxLBJGPk8SYlEJDucT1yIcd782W2ZIgmQ131rgRRe.5s83G',
        first_name: 'Ahmed',
        last_name: 'Khaled',
        phone: '+201100000002',
        wallet_balance: 0.00,
        role: 'coach',
        status: 'active',
        coach_is_accepted: 1,
    },
    {
        user_id: 3,
        user_name: 'alex',
        email: 'alex@clubhub.com',
        password_hash: '$2b$10$HzJUqeGpu4tg8kOay251qugcGUPoe8.o2nt0JSGae1LjRFqbZdfjm',
        first_name: 'Alex',
        last_name: 'Johnson',
        phone: '+201200000003',
        wallet_balance: 500.00,
        role: 'member',
        status: 'active',
    },
];

/**
 * 1. Register a Member
 * Calls Stored Procedure: dbo.sp_register_member
 */
export async function registerMemberInDb({ username, passwordHash, firstName, lastName, email, phone }) {
    const pool = await getDbPool();

    if (pool) {
        try {
            const result = await pool.request()
                .input('user_name', sql.VarChar(50), username)
                .input('password_hash', sql.VarChar(255), passwordHash)
                .input('first_name', sql.NVarChar(50), firstName)
                .input('last_name', sql.NVarChar(50), lastName)
                .input('email', sql.VarChar(100), email)
                .input('phone', sql.VarChar(25), phone)
                .execute('dbo.sp_register_member');

            return result.recordset[0];
        } catch (err) {
            const error = new Error(err.message);
            error.code = err.message.includes('EMAIL_TAKEN') ? 'EMAIL_TAKEN' :
                         err.message.includes('USERNAME_TAKEN') ? 'USERNAME_TAKEN' : 'DB_ERROR';
            throw error;
        }
    }

    // Fallback
    if (devFallbackUsers.some(u => u.email.toLowerCase() === email.toLowerCase())) {
        const err = new Error('EMAIL_TAKEN');
        err.code = 'EMAIL_TAKEN';
        throw err;
    }
    if (devFallbackUsers.some(u => u.user_name.toLowerCase() === username.toLowerCase())) {
        const err = new Error('USERNAME_TAKEN');
        err.code = 'USERNAME_TAKEN';
        throw err;
    }

    const newUser = {
        user_id: devFallbackUsers.length + 1,
        user_name: username,
        password_hash: passwordHash,
        first_name: firstName,
        last_name: lastName,
        email: email.toLowerCase(),
        phone,
        wallet_balance: 0.00,
        role: 'member',
        status: 'active',
    };
    devFallbackUsers.push(newUser);
    return newUser;
}

/**
 * 2. Register a Coach
 * Calls Stored Procedure: dbo.sp_register_coach
 */
export async function registerCoachInDb({ username, passwordHash, firstName, lastName, email, phone, sport, bio }) {
    const pool = await getDbPool();

    if (pool) {
        try {
            const result = await pool.request()
                .input('user_name', sql.VarChar(50), username)
                .input('password_hash', sql.VarChar(255), passwordHash)
                .input('first_name', sql.NVarChar(50), firstName)
                .input('last_name', sql.NVarChar(50), lastName)
                .input('email', sql.VarChar(100), email)
                .input('phone', sql.VarChar(25), phone)
                .input('sport_name', sql.NVarChar(50), sport || null)
                .input('bio', sql.NVarChar(500), bio || null)
                .execute('dbo.sp_register_coach');

            return result.recordset[0];
        } catch (err) {
            const error = new Error(err.message);
            error.code = err.message.includes('EMAIL_TAKEN') ? 'EMAIL_TAKEN' :
                         err.message.includes('USERNAME_TAKEN') ? 'USERNAME_TAKEN' : 'DB_ERROR';
            throw error;
        }
    }

    // Fallback
    if (devFallbackUsers.some(u => u.email.toLowerCase() === email.toLowerCase())) {
        const err = new Error('EMAIL_TAKEN');
        err.code = 'EMAIL_TAKEN';
        throw err;
    }
    if (devFallbackUsers.some(u => u.user_name.toLowerCase() === username.toLowerCase())) {
        const err = new Error('USERNAME_TAKEN');
        err.code = 'USERNAME_TAKEN';
        throw err;
    }

    const newCoach = {
        user_id: devFallbackUsers.length + 1,
        user_name: username,
        password_hash: passwordHash,
        first_name: firstName,
        last_name: lastName,
        email: email.toLowerCase(),
        phone,
        wallet_balance: 0.00,
        role: 'coach',
        status: 'pending',
        coach_is_accepted: 0,
        sport: sport || null,
        bio: bio || null,
    };
    devFallbackUsers.push(newCoach);
    return newCoach;
}

/**
 * 3. Find User by Username or Email for Login
 * Calls Stored Procedure: dbo.sp_get_user_for_login
 */
export async function getUserForLoginFromDb(identifier) {
    const pool = await getDbPool();

    if (pool) {
        const result = await pool.request()
            .input('identifier', sql.VarChar(100), identifier)
            .execute('dbo.sp_get_user_for_login');

        return result.recordset[0] || null;
    }

    // Fallback
    const normalized = identifier.trim().toLowerCase();
    const found = devFallbackUsers.find(
        u => u.email.toLowerCase() === normalized || u.user_name.toLowerCase() === normalized
    );
    return found || null;
}

/**
 * 4. Get Complete User Profile by User ID
 * Calls Stored Procedure: dbo.sp_get_user_profile
 */
export async function getUserProfileFromDb(userId) {
    const pool = await getDbPool();

    if (pool) {
        const result = await pool.request()
            .input('user_id', sql.Int, userId)
            .execute('dbo.sp_get_user_profile');

        return result.recordset[0] || null;
    }

    // Fallback
    const found = devFallbackUsers.find(u => u.user_id === parseInt(userId, 10));
    return found || null;
}

export async function updateUserProfileInDb({ userId, firstName, lastName, phone, initialUsername = null }) {
    const pool = await getDbPool();
    if (pool) {
        const result = await pool.request()
            .input('user_id', sql.Int, userId)
            .input('first_name', sql.NVarChar(50), firstName)
            .input('last_name', sql.NVarChar(50), lastName)
            .input('phone', sql.VarChar(25), phone)
            .input('initial_user_name', sql.VarChar(50), initialUsername)
            .execute('dbo.sp_update_user_profile');
        return result.recordset[0] || null;
    }
    const user = devFallbackUsers.find((entry) => entry.user_id === Number(userId));
    if (!user) return null;
    if (!user.user_name) {
        if (!initialUsername) { const err = new Error('USERNAME_REQUIRED'); err.code = 'USERNAME_REQUIRED'; throw err; }
        if (devFallbackUsers.some((entry) => entry.user_name?.toLowerCase() === initialUsername.toLowerCase())) { const err = new Error('USERNAME_TAKEN'); err.code = 'USERNAME_TAKEN'; throw err; }
        user.user_name = initialUsername;
    } else if (initialUsername && initialUsername !== user.user_name) {
        const err = new Error('USERNAME_LOCKED'); err.code = 'USERNAME_LOCKED'; throw err;
    }
    Object.assign(user, { first_name: firstName, last_name: lastName, phone });
    return user;
}

export async function getUserPasswordHashFromDb(userId) {
    const pool = await getDbPool();
    if (pool) {
        const result = await pool.request().input('user_id', sql.Int, userId).execute('dbo.sp_get_user_password_hash');
        return result.recordset[0]?.password_hash || null;
    }
    return devFallbackUsers.find((entry) => entry.user_id === Number(userId))?.password_hash || null;
}

export async function setUserPasswordHashInDb(userId, passwordHash) {
    const pool = await getDbPool();
    if (pool) {
        await pool.request().input('user_id', sql.Int, userId).input('password_hash', sql.VarChar(255), passwordHash).execute('dbo.sp_set_user_password');
        return true;
    }
    const user = devFallbackUsers.find((entry) => entry.user_id === Number(userId));
    if (!user) return false;
    user.password_hash = passwordHash;
    return true;
}

/**
 * 5. Accept a Coach
 * Calls Stored Procedure: dbo.sp_accept_coach
 */
export async function acceptCoachInDb(coachUserId, adminUserId) {
    const pool = await getDbPool();

    if (pool) {
        const result = await pool.request()
            .input('coach_user_id', sql.Int, coachUserId)
            .input('admin_user_id', sql.Int, adminUserId)
            .execute('dbo.sp_accept_coach');

        return result.recordset[0];
    }

    // Fallback
    const coach = devFallbackUsers.find(u => u.user_id === parseInt(coachUserId, 10) && u.role === 'coach');
    if (!coach) {
        const err = new Error('COACH_NOT_FOUND');
        err.code = 'COACH_NOT_FOUND';
        throw err;
    }
    coach.status = 'active';
    coach.coach_is_accepted = 1;
    coach.accepted_by_admin_id = adminUserId;
    return coach;
}

/**
 * 6. Create an Admin by an Existing Admin
 * Calls Stored Procedure: dbo.sp_create_admin
 */
export async function createAdminInDb({ creatorAdminId, passwordHash, email, salary }) {
    const pool = await getDbPool();

    if (pool) {
        try {
            const result = await pool.request()
                .input('creator_admin_id', sql.Int, creatorAdminId)
                .input('user_name', sql.VarChar(50), null)
                .input('password_hash', sql.VarChar(255), passwordHash)
                .input('first_name', sql.NVarChar(50), null)
                .input('last_name', sql.NVarChar(50), null)
                .input('email', sql.VarChar(100), email)
                .input('phone', sql.VarChar(25), null)
                .input('salary', sql.Decimal(10, 2), salary || 0.00)
                .execute('dbo.sp_create_admin');

            return result.recordset[0];
        } catch (error) {
            if (error.number === 50001 || error.message?.includes('USERNAME_TAKEN')) error.code = 'USERNAME_TAKEN';
            else if (error.number === 50002 || error.message?.includes('EMAIL_TAKEN') || [2627, 2601].includes(error.number)) error.code = 'EMAIL_TAKEN';
            if (error.number === 50003 || error.message?.includes('UNAUTHORIZED_HEAD_ADMIN') || error.message?.includes('UNAUTHORIZED_ADMIN')) error.code = 'UNAUTHORIZED_ADMIN';
            if (error.number === 2812 || error.message?.includes('sp_create_admin')) error.code = 'ADMIN_DB_PROCEDURE_MISSING';
            if ([207, 208, 515].includes(error.number)) error.code = 'ADMIN_DB_SETUP_REQUIRED';
            if (error.number === 8115) error.code = 'INVALID_SALARY';
            throw error;
        }
    }

    // Any existing admin can create additional admin accounts.
    const creator = devFallbackUsers.find((user) => user.user_id === creatorAdminId && user.role === 'admin');
    if (!creator) {
        const err = new Error('UNAUTHORIZED_ADMIN');
        err.code = 'UNAUTHORIZED_ADMIN';
        throw err;
    }

    // Fallback
    if (devFallbackUsers.some(u => u.email.toLowerCase() === email.toLowerCase())) {
        const err = new Error('EMAIL_TAKEN');
        err.code = 'EMAIL_TAKEN';
        throw err;
    }
    const newAdmin = {
        user_id: devFallbackUsers.length + 1,
        user_name: null,
        password_hash: passwordHash,
        first_name: null,
        last_name: null,
        email: email.toLowerCase(),
        phone: null,
        wallet_balance: 0.00,
        role: 'admin',
        status: 'active',
        salary: salary || 0.00,
        hired_by_admin_id: creatorAdminId,
    };
    devFallbackUsers.push(newAdmin);
    return newAdmin;
}

/**
 * 6b. Delete a non-head Admin (Head Admin only)
 * Calls Stored Procedure: dbo.sp_delete_admin
 */
export async function deleteAdminFromDb(requestingAdminId, targetAdminId) {
    const pool = await getDbPool();

    if (pool) {
        try {
            const result = await pool.request()
                .input('requesting_admin_id', sql.Int, requestingAdminId)
                .input('target_admin_id', sql.Int, targetAdminId)
                .execute('dbo.sp_delete_admin');
            return result.recordset?.[0] || { deleted_user_id: targetAdminId };
        } catch (error) {
            if (error.number === 51021 || error.message?.includes('UNAUTHORIZED_HEAD_ADMIN')) error.code = 'UNAUTHORIZED_HEAD_ADMIN';
            else if (error.number === 51022 || error.message?.includes('CANNOT_DELETE_HEAD_ADMIN')) error.code = 'CANNOT_DELETE_HEAD_ADMIN';
            else if (error.number === 51023 || error.message?.includes('ADMIN_NOT_FOUND')) error.code = 'ADMIN_NOT_FOUND';
            else if (error.number === 2812 || error.message?.includes('sp_delete_admin')) error.code = 'ADMIN_DB_PROCEDURE_MISSING';
            throw error;
        }
    }

    const requester = devFallbackUsers.find((u) => u.user_id === Number(requestingAdminId) && u.role === 'admin');
    if (!requester || requester.hired_by_admin_id != null) {
        const err = new Error('UNAUTHORIZED_HEAD_ADMIN');
        err.code = 'UNAUTHORIZED_HEAD_ADMIN';
        throw err;
    }
    const targetIdx = devFallbackUsers.findIndex((u) => u.user_id === Number(targetAdminId) && u.role === 'admin');
    if (targetIdx < 0) {
        const err = new Error('ADMIN_NOT_FOUND');
        err.code = 'ADMIN_NOT_FOUND';
        throw err;
    }
    if (devFallbackUsers[targetIdx].hired_by_admin_id == null || devFallbackUsers[targetIdx].user_id === Number(requestingAdminId)) {
        const err = new Error('CANNOT_DELETE_HEAD_ADMIN');
        err.code = 'CANNOT_DELETE_HEAD_ADMIN';
        throw err;
    }
    const [removed] = devFallbackUsers.splice(targetIdx, 1);
    for (const u of devFallbackUsers) {
        if (u.role === 'admin' && u.hired_by_admin_id === removed.user_id) {
            u.hired_by_admin_id = requester.user_id;
        }
    }
    return { deleted_user_id: removed.user_id, email: removed.email };
}

export async function updateAdminInDb({ requestingAdminId, targetAdminId, userName, passwordHash = null, firstName, lastName, email, phone, salary }) {
    const pool = await getDbPool();
    if (pool) {
        try {
            const result = await pool.request()
                .input('requesting_admin_id', sql.Int, requestingAdminId)
                .input('target_admin_id', sql.Int, targetAdminId)
                .input('user_name', sql.VarChar(50), userName)
                .input('password_hash', sql.VarChar(255), passwordHash)
                .input('first_name', sql.NVarChar(50), firstName)
                .input('last_name', sql.NVarChar(50), lastName)
                .input('email', sql.VarChar(100), email)
                .input('phone', sql.VarChar(25), phone || null)
                .input('salary', sql.Decimal(10, 2), salary)
                .execute('dbo.sp_edit_admin');
            return result.recordset?.[0];
        } catch (error) {
            if (error.number === 51031 || error.message?.includes('UNAUTHORIZED_HEAD_ADMIN')) error.code = 'UNAUTHORIZED_HEAD_ADMIN';
            else if (error.number === 51032 || error.message?.includes('ADMIN_NOT_FOUND')) error.code = 'ADMIN_NOT_FOUND';
            else if (error.number === 51033 || error.message?.includes('CANNOT_EDIT_HEAD_ADMIN')) error.code = 'CANNOT_EDIT_HEAD_ADMIN';
            else if (error.number === 51036 || error.message?.includes('EMAIL_TAKEN') || [2627, 2601].includes(error.number)) error.code = 'EMAIL_TAKEN';
            else if (error.number === 51035 || error.message?.includes('INVALID_SALARY')) error.code = 'INVALID_SALARY';
            else if (error.number === 51037 || error.message?.includes('INVALID_USERNAME')) error.code = 'INVALID_USERNAME';
            else if (error.number === 51038 || error.message?.includes('USERNAME_TAKEN')) error.code = 'USERNAME_TAKEN';
            else if (error.number === 2812 || error.message?.includes('sp_edit_admin')) error.code = 'ADMIN_DB_PROCEDURE_MISSING';
            throw error;
        }
    }

    const requester = devFallbackUsers.find((user) => user.user_id === Number(requestingAdminId) && user.role === 'admin');
    const target = devFallbackUsers.find((user) => user.user_id === Number(targetAdminId) && user.role === 'admin');
    if (!requester || requester.hired_by_admin_id != null) throw Object.assign(new Error('UNAUTHORIZED_HEAD_ADMIN'), { code: 'UNAUTHORIZED_HEAD_ADMIN' });
    if (!target) throw Object.assign(new Error('ADMIN_NOT_FOUND'), { code: 'ADMIN_NOT_FOUND' });
    if (target.user_id === requester.user_id || target.hired_by_admin_id == null) throw Object.assign(new Error('CANNOT_EDIT_HEAD_ADMIN'), { code: 'CANNOT_EDIT_HEAD_ADMIN' });
    if (devFallbackUsers.some((user) => user.user_id !== target.user_id && user.email.toLowerCase() === email.toLowerCase())) {
        throw Object.assign(new Error('EMAIL_TAKEN'), { code: 'EMAIL_TAKEN' });
    }
    if (!/^[a-zA-Z0-9_]{3,50}$/.test(userName)) throw Object.assign(new Error('INVALID_USERNAME'), { code: 'INVALID_USERNAME' });
    if (devFallbackUsers.some((user) => user.user_id !== target.user_id && user.user_name?.toLowerCase() === userName.toLowerCase())) {
        throw Object.assign(new Error('USERNAME_TAKEN'), { code: 'USERNAME_TAKEN' });
    }
    Object.assign(target, { user_name: userName, first_name: firstName, last_name: lastName, email: email.toLowerCase(), phone: phone || null, salary });
    if (passwordHash) target.password_hash = passwordHash;
    return target;
}

/**
 * 7. Get all coaches pending admin approval
 */
export async function getPendingCoachesFromDb() {
    const pool = await getDbPool();

    if (pool) {
        const result = await pool.request().query(`
            SELECT 
                u.user_id,
                u.user_name,
                u.first_name,
                u.last_name,
                u.email,
                u.phone,
                c.bio,
                s.name AS sport_name,
                u.created_at
            FROM dbo.[user] u
            JOIN dbo.[coach] c ON u.user_id = c.user_id
            LEFT JOIN dbo.sport s ON c.sport_id = s.sport_id
            WHERE c.is_accepted = 0
            ORDER BY u.created_at ASC;
        `);
        return result.recordset;
    }

    // Fallback
    return devFallbackUsers.filter(u => u.role === 'coach' && u.status === 'pending');
}

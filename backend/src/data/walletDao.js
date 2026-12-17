import { getDbPool, sql } from '../config/db.js';

/**
 * ============================================================================
 * DATA ACCESS LAYER: Wallet (Task 6)
 * ============================================================================
 * Rules:
 * - Wallet balance never goes negative (CHECK constraint enforced in DB).
 * - All money movements run in atomic transactions.
 * - Coaches can withdraw their earnings.
 * ============================================================================
 */

export async function getWalletBalanceFromDb(userId) {
    const pool = await getDbPool();
    if (pool) {
        const result = await pool.request()
            .input('user_id', sql.Int, userId)
            .query(`SELECT wallet_balance FROM dbo.[user] WHERE user_id = @user_id`);
        return result.recordset[0]?.wallet_balance ?? 0.00;
    }
    return 500.00;
}

export async function topUpWalletInDb({ userId, amount }) {
    if (amount <= 0) {
        const err = new Error('INVALID_AMOUNT');
        err.code = 'INVALID_AMOUNT';
        throw err;
    }

    const pool = await getDbPool();
    if (pool) {
        const result = await pool.request()
            .input('user_id', sql.Int, userId)
            .input('amount', sql.Decimal(10, 2), amount)
            .query(`
                UPDATE dbo.[user]
                SET wallet_balance = wallet_balance + @amount
                WHERE user_id = @user_id;

                SELECT user_id, wallet_balance FROM dbo.[user] WHERE user_id = @user_id;
            `);
        return result.recordset[0];
    }
    return { user_id: userId, wallet_balance: 500.00 + amount };
}

export async function withdrawCoachWalletInDb({ coachId, amount }) {
    if (amount <= 0) {
        const err = new Error('INVALID_AMOUNT');
        err.code = 'INVALID_AMOUNT';
        throw err;
    }

    const pool = await getDbPool();
    if (pool) {
        const transaction = new sql.Transaction(pool);
        await transaction.begin();

        try {
            // Check coach role & current balance
            const userCheck = await new sql.Request(transaction)
                .input('coach_id', sql.Int, coachId)
                .query(`
                    SELECT u.wallet_balance, u.user_type
                    FROM dbo.[user] u
                    JOIN dbo.[coach] c ON u.user_id = c.user_id
                    WHERE u.user_id = @coach_id
                `);

            const coach = userCheck.recordset[0];
            if (!coach) {
                const err = new Error('COACH_NOT_FOUND');
                err.code = 'COACH_NOT_FOUND';
                throw err;
            }

            if (coach.wallet_balance < amount) {
                const err = new Error('INSUFFICIENT_BALANCE');
                err.code = 'INSUFFICIENT_BALANCE';
                throw err;
            }

            // Deduct withdrawal amount
            const updateRes = await new sql.Request(transaction)
                .input('coach_id', sql.Int, coachId)
                .input('amount', sql.Decimal(10, 2), amount)
                .query(`
                    UPDATE dbo.[user]
                    SET wallet_balance = wallet_balance - @amount
                    WHERE user_id = @coach_id;

                    SELECT user_id, wallet_balance FROM dbo.[user] WHERE user_id = @coach_id;
                `);

            await transaction.commit();
            return updateRes.recordset[0];
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    }

    return { user_id: coachId, wallet_balance: 200.00 };
}

export async function adjustAdminWalletInDb({ adminId, amount, action, note }) {
    const pool = await getDbPool();
    if (!pool) throw new Error('DATABASE_UNAVAILABLE');
    const result = await pool.request()
        .input('admin_id', sql.Int, adminId)
        .input('amount', sql.Decimal(10, 2), amount)
        .input('action', sql.VarChar(10), action)
        .input('note', sql.NVarChar(150), note || null)
        .execute('dbo.sp_admin_wallet_adjust');
    return result.recordset[0];
}

export async function findWalletUsersForAdminInDb(searchText = '') {
    const pool = await getDbPool();
    if (!pool) throw new Error('DATABASE_UNAVAILABLE');
    const result = await pool.request()
        .input('search_text', sql.NVarChar(100), searchText || null)
        .execute('dbo.sp_admin_wallet_users');
    return result.recordset;
}

export async function creditUserWalletAsAdminInDb({ adminId, targetUserId, amount, note }) {
    const pool = await getDbPool();
    if (!pool) throw new Error('DATABASE_UNAVAILABLE');
    const result = await pool.request()
        .input('admin_id', sql.Int, adminId)
        .input('target_user_id', sql.Int, targetUserId)
        .input('amount', sql.Decimal(10, 2), amount)
        .input('note', sql.NVarChar(150), note || null)
        .execute('dbo.sp_admin_credit_wallet');
    return result.recordset[0];
}

export async function getAdminWalletHistoryFromDb(adminId) {
    const pool = await getDbPool();
    if (!pool) return [];
    const result = await pool.request().input('admin_id', sql.Int, adminId).execute('dbo.sp_admin_wallet_history');
    return result.recordset;
}

export async function editAdminWalletTransactionInDb({ adminId, transactionId, amount, note }) {
    const pool = await getDbPool();
    if (!pool) throw new Error('DATABASE_UNAVAILABLE');
    const result = await pool.request()
        .input('admin_id', sql.Int, adminId)
        .input('transaction_id', sql.Int, transactionId)
        .input('amount', sql.Decimal(10, 2), amount)
        .input('note', sql.NVarChar(150), note || null)
        .execute('dbo.sp_admin_wallet_edit');
    return result.recordset[0];
}

export async function deleteAdminWalletTransactionInDb({ adminId, transactionId }) {
    const pool = await getDbPool();
    if (!pool) throw new Error('DATABASE_UNAVAILABLE');
    const result = await pool.request()
        .input('admin_id', sql.Int, adminId)
        .input('transaction_id', sql.Int, transactionId)
        .execute('dbo.sp_admin_wallet_delete');
    return result.recordset[0];
}

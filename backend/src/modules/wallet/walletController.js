import {
    getWalletBalanceFromDb,
    topUpWalletInDb,
    withdrawCoachWalletInDb,
    adjustAdminWalletInDb,
    getAdminWalletHistoryFromDb,
    editAdminWalletTransactionInDb,
    deleteAdminWalletTransactionInDb,
    findWalletUsersForAdminInDb,
    creditUserWalletAsAdminInDb,
} from '../../data/walletDao.js';

/**
 * ============================================================================
 * WALLET CONTROLLER (Task 6)
 * ============================================================================
 * Rules:
 * - Wallet balance never goes negative.
 * - Coaches can withdraw earnings.
 * - Members/Users can top up their wallet.
 * ============================================================================
 */

// GET /api/wallet/balance - View current wallet balance
export async function getBalance(req, res) {
    try {
        const userId = req.user.userId;
        const balance = await getWalletBalanceFromDb(userId);
        return res.status(200).json({
            userId,
            walletBalance: balance,
        });
    } catch (err) {
        console.error('Error fetching balance:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to fetch wallet balance.' });
    }
}

export async function getAdminWalletHistory(req, res) {
    try {
        const history = await getAdminWalletHistoryFromDb(req.user.userId);
        return res.status(200).json({ history });
    } catch (err) {
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Could not load wallet history.' });
    }
}

export async function adjustAdminWallet(req, res) {
    const amount = Number(req.body?.amount);
    const action = req.body?.action;
    if (!Number.isFinite(amount) || amount <= 0 || !['add', 'remove'].includes(action))
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Enter a positive amount and choose add or remove.' });
    try {
        const entry = await adjustAdminWalletInDb({ adminId: req.user.userId, amount, action, note: String(req.body?.note || '').slice(0, 150) });
        return res.status(200).json({ entry, walletBalance: entry.wallet_balance });
    } catch (err) {
        if (err.number === 51003) return res.status(400).json({ code: 'INSUFFICIENT_BALANCE', message: 'The wallet does not have enough money.' });
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Could not update wallet.' });
    }
}

export async function getAdminWalletUsers(req, res) {
    try {
        const search = String(req.query.search || '').trim().slice(0, 100);
        const users = await findWalletUsersForAdminInDb(search);
        return res.status(200).json({ users });
    } catch (err) {
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Could not load wallet users.' });
    }
}

export async function creditUserWalletAsAdmin(req, res) {
    const targetUserId = Number(req.body?.userId);
    const amount = Number(req.body?.amount);
    const note = req.body?.note == null ? '' : req.body.note;
    if (!Number.isInteger(targetUserId) || targetUserId <= 0 || !Number.isFinite(amount) || amount <= 0 || amount > 99999999.99 || typeof note !== 'string' || note.length > 150) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a user and enter a valid positive amount and note.' });
    }
    try {
        const entry = await creditUserWalletAsAdminInDb({ adminId: req.user.userId, targetUserId, amount, note: note.trim() });
        return res.status(201).json({ entry, walletBalance: entry.wallet_balance });
    } catch (err) {
        if (err.number === 51004) return res.status(403).json({ code: 'ADMIN_NOT_FOUND', message: 'An administrator account is required.' });
        if (err.number === 51006) return res.status(404).json({ code: 'WALLET_USER_NOT_FOUND', message: 'Choose an existing member or coach.' });
        if (err.number === 51005) return res.status(400).json({ code: 'INVALID_AMOUNT', message: 'Enter a positive credit amount.' });
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Could not add money to this wallet.' });
    }
}

function walletHistoryError(err, res) {
    if (err.number === 51006) return res.status(404).json({ code: 'TRANSACTION_NOT_FOUND', message: 'Wallet transaction was not found.' });
    if (err.number === 51007) return res.status(409).json({ code: 'TRANSACTION_NOT_EDITABLE', message: 'Only admin wallet adjustments can be changed.' });
    if (err.number === 51008) return res.status(409).json({ code: 'INSUFFICIENT_BALANCE', message: 'The wallet balance is too low to reverse this transaction.' });
    if (err.number === 51005) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Enter a valid positive amount.' });
    return res.status(500).json({ code: 'SERVER_ERROR', message: 'Could not update wallet history.' });
}

export async function editAdminWalletHistory(req, res) {
    const transactionId = Number(req.params.transactionId);
    const amount = Number(req.body?.amount);
    const note = req.body?.note == null ? '' : req.body.note;
    if (!Number.isInteger(transactionId) || transactionId <= 0 || !Number.isFinite(amount) || amount <= 0 || amount > 99999999.99 || typeof note !== 'string' || note.length > 150)
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Enter a valid amount and note.' });
    try {
        const entry = await editAdminWalletTransactionInDb({ adminId: req.user.userId, transactionId, amount, note });
        return res.status(200).json({ entry, walletBalance: entry.wallet_balance });
    } catch (err) { return walletHistoryError(err, res); }
}

export async function deleteAdminWalletHistory(req, res) {
    const transactionId = Number(req.params.transactionId);
    if (!Number.isInteger(transactionId) || transactionId <= 0)
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Invalid transaction.' });
    try {
        const result = await deleteAdminWalletTransactionInDb({ adminId: req.user.userId, transactionId });
        return res.status(200).json(result);
    } catch (err) { return walletHistoryError(err, res); }
}

// POST /api/wallet/topup - Add funds to wallet (Member/User)
export async function topUp(req, res) {
    try {
        const userId = req.user.userId;
        const { amount } = req.body;

        const parsedAmount = parseFloat(amount);
        if (isNaN(parsedAmount) || parsedAmount <= 0) {
            return res.status(400).json({
                code: 'INVALID_AMOUNT',
                message: 'Top-up amount must be a positive number greater than 0.',
            });
        }

        const result = await topUpWalletInDb({ userId, amount: parsedAmount });

        return res.status(200).json({
            message: `Successfully topped up ${parsedAmount.toFixed(2)} to wallet.`,
            walletBalance: result.wallet_balance,
        });
    } catch (err) {
        console.error('Top-up error:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}

// POST /api/wallet/withdraw - Withdraw funds for Coaches
export async function withdraw(req, res) {
    try {
        const coachId = req.user.userId;
        const { amount } = req.body;

        const parsedAmount = parseFloat(amount);
        if (isNaN(parsedAmount) || parsedAmount <= 0) {
            return res.status(400).json({
                code: 'INVALID_AMOUNT',
                message: 'Withdrawal amount must be a positive number greater than 0.',
            });
        }

        const result = await withdrawCoachWalletInDb({ coachId, amount: parsedAmount });

        return res.status(200).json({
            message: `Successfully withdrew ${parsedAmount.toFixed(2)} from earnings.`,
            remainingBalance: result.wallet_balance,
        });
    } catch (err) {
        console.error('Withdrawal error:', err.message);
        if (err.code === 'INSUFFICIENT_BALANCE') {
            return res.status(400).json({
                code: 'INSUFFICIENT_BALANCE',
                message: 'Withdrawal amount exceeds your current wallet balance. Balance cannot go negative.',
            });
        }
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}

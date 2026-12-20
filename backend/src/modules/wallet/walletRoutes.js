import express from 'express';
import { getBalance, topUp, withdraw } from './walletController.js';
import { authenticateToken, requireCoach, requireAdmin, requireMember } from '../../middleware/authMiddleware.js';
import { adjustAdminWallet, getAdminWalletHistory, editAdminWalletHistory, deleteAdminWalletHistory, getAdminWalletUsers, creditUserWalletAsAdmin } from './walletController.js';

const router = express.Router();

/**
 * ============================================================================
 * WALLET ROUTES (Task 6)
 * Prefix: /api/wallet
 * ============================================================================
 */

// All wallet routes require authentication
router.use(authenticateToken);

// View balance (Any authenticated user)
router.get('/balance', getBalance);
router.get('/admin/history', requireAdmin, getAdminWalletHistory);
router.get('/admin/users', requireAdmin, getAdminWalletUsers);
router.post('/admin/credit', requireAdmin, creditUserWalletAsAdmin);
router.patch('/admin/history/:transactionId', requireAdmin, editAdminWalletHistory);
router.delete('/admin/history/:transactionId', requireAdmin, deleteAdminWalletHistory);
router.post('/admin/adjust', requireAdmin, adjustAdminWallet);

// Top up balance (Any authenticated user / member)
router.post('/topup', requireMember, topUp);

// Withdraw funds (Coach only)
router.post('/withdraw', requireCoach, withdraw);

export default router;

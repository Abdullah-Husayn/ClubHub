import express from 'express';
import { getBalance, topUp, withdraw } from './walletController.js';
import { authenticateToken, requireCoach } from '../../middleware/authMiddleware.js';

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

// Top up balance (Any authenticated user / member)
router.post('/topup', topUp);

// Withdraw funds (Coach only)
router.post('/withdraw', requireCoach, withdraw);

export default router;

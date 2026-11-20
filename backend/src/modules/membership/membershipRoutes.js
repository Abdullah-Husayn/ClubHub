import express from 'express';
import {
    getPlans,
    getMySubscription,
    subscribe,
    cancel,
} from './membershipController.js';
import { authenticateToken, requireMember } from '../../middleware/authMiddleware.js';

const router = express.Router();

/**
 * ============================================================================
 * MEMBERSHIP ROUTES (Task 5)
 * Prefix: /api/memberships
 * ============================================================================
 */

// Public / Authenticated: View available plans
router.get('/plans', getPlans);

// Member-only operations
router.get('/my-subscription', authenticateToken, requireMember, getMySubscription);
router.post('/subscribe', authenticateToken, requireMember, subscribe);
router.post('/cancel', authenticateToken, requireMember, cancel);

export default router;

import express from 'express';
import {
    createHold,
    getHold,
    confirmHold,
    cancelHold,
} from './holdController.js';
import { authenticateToken } from '../../middleware/authMiddleware.js';

const router = express.Router();

/**
 * ============================================================================
 * SLOT HOLD ROUTES
 * Prefix: /api/holds
 * Who can book/hold: Any authenticated user (Member, Coach, Admin)
 * ============================================================================
 */

router.post('/', authenticateToken, createHold);
router.get('/:id', authenticateToken, getHold);
router.post('/:id/confirm', authenticateToken, confirmHold);
router.post('/:id/cancel', authenticateToken, cancelHold);

export default router;

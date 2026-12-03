import express from 'express';
import { authenticateToken, requireAdmin } from '../../middleware/authMiddleware.js';
import { create, list, update } from './refereeController.js';

const router = express.Router();

router.get('/', authenticateToken, list);
router.post('/', authenticateToken, requireAdmin, create);
router.put('/:refereeId', authenticateToken, requireAdmin, update);

export default router;

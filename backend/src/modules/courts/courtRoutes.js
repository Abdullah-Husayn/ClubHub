import express from 'express';
import {
    getSports,
    getCourts,
    getCourtById,
    getCourtSlots,
    addCourt,
    updateCourt,
    setCourtStatus,
    deleteCourt,
    createSport,
    deleteSport,
} from './courtController.js';
import { authenticateToken, requireAdmin, optionalAuthenticateToken } from '../../middleware/authMiddleware.js';

const router = express.Router();

/**
 * ============================================================================
 * COURTS & SPORTS ROUTES (Task 4 & Book a Court)
 * Prefix: /api/courts
 * ============================================================================
 */

// Public / Authenticated read routes
router.get('/sports', getSports);
router.post('/sports', authenticateToken, requireAdmin, createSport);
router.delete('/sports/:sportId', authenticateToken, requireAdmin, deleteSport);
router.get('/', getCourts);
router.get('/:courtId', getCourtById);
router.get('/:courtId/slots', optionalAuthenticateToken, getCourtSlots);

// Admin-only management routes
router.post('/', authenticateToken, requireAdmin, addCourt);
router.put('/:courtId', authenticateToken, requireAdmin, updateCourt);
router.patch('/:courtId/status', authenticateToken, requireAdmin, setCourtStatus);
router.delete('/:courtId', authenticateToken, requireAdmin, deleteCourt);

export default router;

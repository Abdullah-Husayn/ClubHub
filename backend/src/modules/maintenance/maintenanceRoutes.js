import express from 'express';
import { blockCourt, getAdminMaintenance, getCourtMaintenance, updateCourtMaintenance, manageActiveCourtMaintenance } from './maintenanceController.js';
import { authenticateToken, requireAdmin } from '../../middleware/authMiddleware.js';

const router = express.Router();

/**
 * ============================================================================
 * COURT MAINTENANCE ROUTES (Task 8)
 * Prefix: /api/maintenance
 * ============================================================================
 */

// Schedule court maintenance & view conflicting bookings (Admin only)
router.post('/block', authenticateToken, requireAdmin, blockCourt);
router.put('/:maintenanceId', authenticateToken, requireAdmin, updateCourtMaintenance);
router.patch('/:maintenanceId/active', authenticateToken, requireAdmin, manageActiveCourtMaintenance);
router.get('/admin', authenticateToken, requireAdmin, getAdminMaintenance);

// View court maintenance history (Admin or authenticated)
router.get('/courts/:courtId', authenticateToken, getCourtMaintenance);

export default router;

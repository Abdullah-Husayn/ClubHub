import express from 'express';
import { getPendingCoaches, acceptCoach, createAdmin, getAdminNotifications, markAdminNotificationsRead } from './adminController.js';
import { authenticateToken, requireAdmin } from '../../middleware/authMiddleware.js';

const router = express.Router();

/**
 * ============================================================================
 * ADMIN ROUTES
 * Prefix: /api/admin
 * Protected by: authenticateToken + requireAdmin
 * ============================================================================
 */

// Both middlewares run in order: 1) Verify JWT, 2) Check if user is Admin
router.use(authenticateToken, requireAdmin);

// View coaches pending review
router.get('/pending-coaches', getPendingCoaches);

// Approve a coach
router.post('/accept-coach', acceptCoach);

// Add a new Admin through the app
router.post('/create-admin', createAdmin);
router.get('/notifications', getAdminNotifications);
router.patch('/notifications/read', markAdminNotificationsRead);

export default router;

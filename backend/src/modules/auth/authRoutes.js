import express from 'express';
import { register, login, getProfile, updateProfile, changePassword } from './authController.js';
import { authenticateToken } from '../../middleware/authMiddleware.js';

const router = express.Router();

/**
 * ============================================================================
 * AUTH ROUTES
 * Prefix: /api/auth
 * ============================================================================
 */

// Route to register a new member or coach
router.post('/register', register);

// Route to login (Admin, Coach, or Member)
router.post('/login', login);

// Route to get authenticated user profile (firstName, lastName, phone, email, etc.)
router.get('/me', authenticateToken, getProfile);
router.put('/me', authenticateToken, updateProfile);
router.post('/change-password', authenticateToken, changePassword);

export default router;

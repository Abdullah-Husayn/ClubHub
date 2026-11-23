import express from 'express';
import {
    searchCourts,
    book,
    cancel,
    getMyBookings,
} from './bookingController.js';
import { authenticateToken, requireMember } from '../../middleware/authMiddleware.js';

const router = express.Router();

/**
 * ============================================================================
 * BOOKING ROUTES (Task 7)
 * Prefix: /api/bookings
 * ============================================================================
 */

// Search available courts (Public or Authenticated)
router.get('/search', searchCourts);

// Member-specific booking actions
router.post('/book', authenticateToken, requireMember, book);
router.post('/cancel', authenticateToken, cancel); // Owner or admin can cancel
router.get('/my-bookings', authenticateToken, requireMember, getMyBookings);
router.get('/mine', authenticateToken, getMyBookings); // Any authenticated user (Member, Coach, Admin)

export default router;

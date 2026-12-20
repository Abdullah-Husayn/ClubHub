import { Router } from 'express';
import { authenticateToken, requireMember } from '../../middleware/authMiddleware.js';
import {
    getMemberDashboard,
    getMemberCourtSlots,
    createMemberBooking,
    cancelMemberBooking,
    topUpMemberWallet,
    subscribeMemberPlan,
    enrollMemberProgram,
    submitMemberCoachRating,
    markAllMemberNotificationsRead,
    markMemberNotificationRead,
} from './memberController.js';

const router = Router();

// All member dashboard routes require authentication as 'member'
router.use(authenticateToken);
router.use(requireMember);

router.get('/dashboard', getMemberDashboard);
router.get('/court-slots', getMemberCourtSlots);

router.post('/bookings', createMemberBooking);
router.post('/bookings/:bookingId/cancel', cancelMemberBooking);

router.post('/wallet/topup', topUpMemberWallet);
router.post('/memberships/subscribe', subscribeMemberPlan);
router.post('/training/:programId/enroll', enrollMemberProgram);
router.post('/ratings', submitMemberCoachRating);

router.patch('/notifications/read-all', markAllMemberNotificationsRead);
router.patch('/notifications/:id/read', markMemberNotificationRead);

export default router;

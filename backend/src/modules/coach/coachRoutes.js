import { Router } from 'express';
import { authenticateToken, requireCoach } from '../../middleware/authMiddleware.js';
import {
    getCoachProfile,
    updateCoachProfile,
    getCoachCourts,
    getCoachCourtSlots,
    getCoachPrograms,
    createCoachProgram,
    addCoachSession,
    updateCoachSession,
    cancelCoachSession,
    cancelCoachProgram,
    approveCoachProgram,
    getCoachTrainees,
    getCoachRatings,
    getCoachWallet,
    requestCoachWithdrawal,
    topUpCoachWallet,
    getCoachNotifications,
    markAllCoachNotificationsRead,
    markCoachNotificationRead,
    saveSessionAttendance,
} from './coachController.js';

const router = Router();

// Protect all coach routes: user must be authenticated with role 'coach'
router.use(authenticateToken);
router.use(requireCoach);

// 1. Profile
router.get('/profile', getCoachProfile);
router.put('/profile', updateCoachProfile);

// 2. Courts & Availability
router.get('/courts', getCoachCourts);
router.get('/courts/:courtId/slots', getCoachCourtSlots);

// 3. Programs & Sessions
router.get('/programs', getCoachPrograms);
router.post('/programs', createCoachProgram);
router.post('/programs/:programId/sessions', addCoachSession);
router.put('/programs/:programId/sessions/:sessionNumber', updateCoachSession);
router.patch('/programs/:programId/sessions/:sessionNumber/cancel', cancelCoachSession);
router.patch('/programs/:programId/cancel', cancelCoachProgram);
router.patch('/programs/:programId/approve', approveCoachProgram);

// 4. Trainees & Ratings
router.get('/trainees', getCoachTrainees);
router.get('/ratings', getCoachRatings);

// 5. Wallet & Withdrawals
router.get('/wallet', getCoachWallet);
router.post('/wallet/topup', topUpCoachWallet);
router.post('/wallet/withdraw', requestCoachWithdrawal);

// 6. Notifications
router.get('/notifications', getCoachNotifications);
router.patch('/notifications/read-all', markAllCoachNotificationsRead);
router.patch('/notifications/:id/read', markCoachNotificationRead);

// 7. Attendance
router.post('/attendance', saveSessionAttendance);

export default router;

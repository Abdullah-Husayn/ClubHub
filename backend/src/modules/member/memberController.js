import {
    getMemberDashboardFromDb,
    getMemberAvailableSlotsFromDb,
    bookMemberCourtInDb,
    cancelMemberBookingInDb,
    topUpMemberWalletInDb,
    subscribeMemberPlanInDb,
    enrollMemberProgramInDb,
    rateCoachInDb,
    markMemberNotificationsReadInDb,
} from '../../data/memberDao.js';

/**
 * ============================================================================
 * MEMBER DASHBOARD CONTROLLER
 * ============================================================================
 */

export async function getMemberDashboard(req, res) {
    try {
        const dashboard = await getMemberDashboardFromDb(req.user.userId);
        return res.status(200).json({ dashboard });
    } catch (err) {
        console.error('Error fetching member dashboard:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to load member dashboard.' });
    }
}

export async function getMemberCourtSlots(req, res) {
    try {
        const { courtId, date, duration } = req.query;
        const parsedCourtId = Number(courtId);
        const parsedDuration = duration === undefined ? 1 : Number(duration);
        const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? new Date(`${date}T00:00:00Z`) : null;
        if (!Number.isInteger(parsedCourtId) || parsedCourtId < 1 || !parsedDate ||
            Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date ||
            !Number.isInteger(parsedDuration) || parsedDuration < 1 || parsedDuration > 24) {
            return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a valid court, date, and duration.' });
        }
        const { availableStarts, dailySlots } = await getMemberAvailableSlotsFromDb({
            courtId: parsedCourtId,
            playDate: date,
            durationHours: parsedDuration,
            memberId: req.user.userId,
        });
        return res.status(200).json({ slots: availableStarts, dailySlots });
    } catch (err) {
        console.error('Error fetching member court slots:', err.message);
        const courtNotFound = err.code === 'COURT_NOT_FOUND' || err.number === 51001;
        return res.status(courtNotFound ? 404 : 500).json({
            code: courtNotFound ? 'COURT_NOT_FOUND' : 'SERVER_ERROR',
            message: courtNotFound ? 'Court not found.' : 'Failed to fetch available slots.',
        });
    }
}

export async function createMemberBooking(req, res) {
    try {
        const memberId = req.user.userId;
        const { courtId, playDate, startTime, duration } = req.body;
        if (!courtId || !playDate || !startTime) {
            return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'courtId, playDate, and startTime are required.' });
        }

        const booking = await bookMemberCourtInDb({
            memberId,
            courtId: parseInt(courtId, 10),
            playDate,
            startTime,
            duration: duration ? parseInt(duration, 10) : 60,
        });

        return res.status(201).json({ message: 'Court booked successfully.', booking });
    } catch (err) {
        console.error('Member booking error:', err.message);
        if (
            err.code === 'SLOT_ALREADY_BOOKED' ||
            err.code === 'COURT_UNDER_MAINTENANCE' ||
            err.code === 'SLOT_BLOCKED_TRAINING' ||
            err.code === 'SLOT_BLOCKED_MATCH'
        ) {
            return res.status(409).json({ code: err.code, message: err.message });
        }
        if (err.code === 'INSUFFICIENT_WALLET_BALANCE') {
            return res.status(402).json({ code: err.code, message: 'Insufficient wallet balance.' });
        }
        return res.status(err.status || 500).json({ code: err.code || 'SERVER_ERROR', message: err.message });
    }
}

export async function cancelMemberBooking(req, res) {
    try {
        const memberId = req.user.userId;
        const bookingId = parseInt(req.params.bookingId, 10);
        if (!bookingId) {
            return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Valid bookingId is required.' });
        }

        const result = await cancelMemberBookingInDb({ memberId, bookingId });
        return res.status(200).json({
            message: 'Booking cancelled successfully. The amount paid was refunded to your wallet.',
            cancellation: result,
        });
    } catch (err) {
        console.error('Member cancel booking error:', err.message);
        if (err.code === 'UNAUTHORIZED') return res.status(403).json({ code: err.code, message: err.message });
        if (err.code === 'BOOKING_NOT_ACTIVE') return res.status(400).json({ code: err.code, message: err.message });
        if (err.code === 'NOT_FOUND') return res.status(404).json({ code: err.code, message: err.message });
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}

export async function topUpMemberWallet(req, res) {
    try {
        const memberId = req.user.userId;
        const amount = parseFloat(req.body.amount);
        if (!Number.isFinite(amount) || amount < 50 || amount > 10000) {
            return res.status(400).json({ code: 'INVALID_AMOUNT', message: 'Amount must be between 50 and 10,000 EGP.' });
        }

        const result = await topUpMemberWalletInDb({ memberId, amount });
        return res.status(200).json({ message: 'Wallet topped up.', ...result });
    } catch (err) {
        console.error('Member top-up error:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}

export async function subscribeMemberPlan(req, res) {
    try {
        const memberId = req.user.userId;
        const planId = parseInt(req.body.planId, 10);
        if (!planId) {
            return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'planId is required.' });
        }

        const subscription = await subscribeMemberPlanInDb({ memberId, planId });
        return res.status(201).json({ message: 'Membership activated.', subscription });
    } catch (err) {
        console.error('Member subscribe error:', err.message);
        if (err.code === 'ACTIVE_MEMBERSHIP_ALREADY_EXISTS') {
            return res.status(409).json({ code: err.code, message: 'You already have an active membership plan.' });
        }
        if (err.code === 'INSUFFICIENT_WALLET_BALANCE') {
            return res.status(402).json({ code: err.code, message: 'Insufficient wallet balance.' });
        }
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}

export async function enrollMemberProgram(req, res) {
    try {
        const memberId = req.user.userId;
        const programId = Number(req.params.programId);
        if (!Number.isInteger(programId) || programId <= 0) {
            return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Valid programId is required.' });
        }

        const enrollment = await enrollMemberProgramInDb({ memberId, programId });
        return res.status(201).json({ message: 'Enrolled in training program.', enrollment });
    } catch (err) {
        console.error('Member enroll error:', err.message);
        if (err.code === 'INSUFFICIENT_WALLET_BALANCE') {
            return res.status(402).json({ code: err.code, message: 'Insufficient wallet balance.' });
        }
        if (err.code === 'PROGRAM_NOT_FOUND') {
            return res.status(404).json({ code: err.code, message: err.message });
        }
        if (err.code === 'PROGRAM_NOT_ACTIVE') {
            return res.status(409).json({ code: err.code, message: 'This training program is not open for enrollment.' });
        }
        if (err.code === 'MEMBER_NOT_FOUND') {
            return res.status(403).json({ code: err.code, message: 'Only member accounts can enroll in training programs.' });
        }
        if (err.code === 'ALREADY_ENROLLED') {
            return res.status(409).json({ code: err.code, message: 'You are already enrolled in this training program.' });
        }
        if (err.code === 'PROGRAM_CAPACITY_FULL') {
            return res.status(409).json({ code: err.code, message: 'This training program has reached capacity.' });
        }
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}

export async function submitMemberCoachRating(req, res) {
    try {
        const memberId = req.user.userId || req.user.user_id;
        const coachId = Number(req.body.coachId);
        const score = Number(req.body.score);
        const comment = String(req.body.comment || '').trim();

        if (!Number.isInteger(coachId) || coachId <= 0 ||
            !Number.isInteger(score) || score < 1 || score > 5 ||
            comment.length < 5 || comment.length > 500) {
            return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'coachId, score (1-5), and comment (min 5 chars) are required.' });
        }

        const result = await rateCoachInDb({ memberId, coachId, score, comment });
        return res.status(200).json({ message: 'Rating saved.', ...result });
    } catch (err) {
        console.error('Member rating error:', err.message);
        if (err.code === 'COACH_NOT_FOUND') {
            return res.status(404).json({ code: err.code, message: 'The selected coach was not found or is not available.' });
        }
        if (err.code === 'INVALID_SCORE') {
            return res.status(400).json({ code: err.code, message: 'Rating score must be between 1 and 5.' });
        }
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}

export async function markAllMemberNotificationsRead(req, res) {
    try {
        const result = await markMemberNotificationsReadInDb(req.user.userId, null);
        return res.status(200).json(result);
    } catch (err) {
        console.error('Mark all notifications error:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}

export async function markMemberNotificationRead(req, res) {
    try {
        const rawId = String(req.params.id || '').replace('notice-', '');
        const notifId = parseInt(rawId, 10);
        if (!notifId) {
            return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Valid notification ID is required.' });
        }
        const result = await markMemberNotificationsReadInDb(req.user.userId, notifId);
        return res.status(200).json(result);
    } catch (err) {
        console.error('Mark notification read error:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}

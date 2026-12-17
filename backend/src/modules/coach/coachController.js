import {
    getCoachProfileFromDb,
    updateCoachProfileInDb,
    getCoachProgramsFromDb,
    createTrainingProgramInDb,
    addProgramSessionInDb,
    updateProgramSessionInDb,
    cancelProgramSessionInDb,
    cancelTrainingProgramInDb,
    getCoachTraineesFromDb,
    getCoachRatingsFromDb,
    getCoachWalletDataFromDb,
    topUpCoachWalletInDb,
    requestCoachWithdrawalInDb,
    getCoachNotificationsFromDb,
    markCoachNotificationsReadInDb,
    saveSessionAttendanceInDb,
    getAvailableCourtsForCoachFromDb,
    getCoachCourtSlotsFromDb,
} from '../../data/coachDao.js';

/**
 * Controller: Coach Dashboard
 */

// GET /api/coach/profile
export async function getCoachProfile(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        const profile = await getCoachProfileFromDb(coachId);
        if (!profile) {
            return res.status(404).json({ success: false, code: 'COACH_NOT_FOUND', message: 'Coach profile not found.' });
        }
        res.status(200).json({ success: true, profile });
    } catch (err) {
        console.error('getCoachProfile error:', err);
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

// PUT /api/coach/profile
export async function updateCoachProfile(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        const { bio, days, startTime, endTime } = req.body;
        const updated = await updateCoachProfileInDb(coachId, { bio, days, startTime, endTime });
        res.status(200).json({ success: true, profile: updated });
    } catch (err) {
        console.error('updateCoachProfile error:', err);
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

// GET /api/coach/courts
export async function getCoachCourts(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        const { date, startTime, endTime } = req.query;
        const courts = await getAvailableCourtsForCoachFromDb(coachId, { date, startTime, endTime });
        res.status(200).json({ success: true, courts });
    } catch (err) {
        console.error('getCoachCourts error:', err);
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

// GET /api/coach/courts/:courtId/slots?date=YYYY-MM-DD
export async function getCoachCourtSlots(req, res) {
    const coachId = req.user.userId || req.user.user_id;
    const courtId = Number(req.params.courtId);
    const date = req.query.date;
    if (!Number.isInteger(courtId) || courtId <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) {
        return res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'Choose a valid court and session date.' });
    }
    try {
        const excludeProgramId = Number(req.query.excludeProgramId) || null;
        const excludeSessionNumber = Number(req.query.excludeSessionNumber) || null;
        const { court, slots } = await getCoachCourtSlotsFromDb(coachId, courtId, date, excludeProgramId, excludeSessionNumber);
        return res.status(200).json({ success: true, court, slots });
    } catch (err) {
        if (err.code === 'COURT_NOT_AVAILABLE_FOR_COACH') return res.status(403).json({ success: false, code: err.code, message: err.message });
        if (err.number === 51001) return res.status(404).json({ success: false, code: 'COURT_NOT_FOUND', message: 'Court was not found.' });
        console.error('getCoachCourtSlots error:', err);
        return res.status(500).json({ success: false, code: 'SERVER_ERROR', message: 'Could not load court availability.' });
    }
}

// GET /api/coach/programs
export async function getCoachPrograms(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        const programs = await getCoachProgramsFromDb(coachId);
        res.status(200).json({ success: true, programs });
    } catch (err) {
        console.error('getCoachPrograms error:', err);
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

// POST /api/coach/programs
export async function createCoachProgram(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        const { title, price, capacity, startDate, endDate } = req.body;

        if (!title || !startDate || !endDate) {
            return res.status(400).json({ success: false, code: 'INVALID_INPUT', message: 'Title, start date, and end date are required.' });
        }

        const newProg = await createTrainingProgramInDb(coachId, {
            title,
            price: Number(price) || 0,
            capacity: Number(capacity) || 10,
            startDate,
            endDate,
            status: 'upcoming',
        });

        res.status(201).json({ success: true, program: newProg });
    } catch (err) {
        if (err.code === 'PROGRAM_NAME_EXISTS') {
            return res.status(409).json({
                success: false,
                code: err.code,
                message: 'You already have a program with this name.',
            });
        }
        console.error('createCoachProgram error:', err);
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

// POST /api/coach/programs/:programId/sessions (Books Court with Availability Check)
export async function addCoachSession(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        const programId = parseInt(req.params.programId.replace('prog-', ''), 10);
        const { sessionNumber, courtId, date, startTime, durationHours } = req.body;

        if (!Number.isInteger(Number(courtId)) || Number(courtId) <= 0 || !Number.isInteger(Number(sessionNumber)) || Number(sessionNumber) <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) || !/^\d{2}:00$/.test(String(startTime || '')) || !Number.isInteger(Number(durationHours)) || Number(durationHours) < 1 || Number(durationHours) > 24) {
            return res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'Choose a court, date, start hour, and valid session length.' });
        }

        const session = await addProgramSessionInDb(coachId, programId, {
            sessionNumber,
            courtId: Number(courtId),
            date,
            startTime,
            durationHours: Number(durationHours),
        });

        res.status(201).json({ success: true, session });
    } catch (err) {
        console.error('addCoachSession error:', err);
        const sqlCodes = { 51001: 'PROGRAM_NOT_FOUND', 51002: 'COURT_NOT_FOUND', 51003: 'COURT_NOT_AVAILABLE', 51004: 'COURT_UNDER_MAINTENANCE', 51005: 'COURT_ALREADY_BOOKED', 51006: 'COURT_SESSION_OVERLAP', 51007: 'COURT_MATCH_OVERLAP', 51008: 'INSUFFICIENT_WALLET_BALANCE', 51009: 'INVALID_SESSION_TIME', 51010: 'COURT_NOT_AVAILABLE_FOR_COACH' };
        const code = sqlCodes[err.number] || err.code;
        if (code === 'INSUFFICIENT_WALLET_BALANCE') return res.status(402).json({ success: false, code, message: 'Your wallet does not have enough funds to book this session.' });
        if (code === 'PROGRAM_NOT_FOUND') return res.status(404).json({ success: false, code, message: 'Training program was not found.' });
        if (code && code !== 'SERVER_ERROR') {
            return res.status(409).json({ success: false, code, message: err.message || 'This session could not be booked. Check the selected court and time.' });
        }
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

// PUT /api/coach/programs/:programId/sessions/:sessionNumber (Reschedules with Availability Check)
export async function updateCoachSession(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        const programId = parseInt(req.params.programId.replace('prog-', ''), 10);
        const sessionNumber = parseInt(req.params.sessionNumber, 10);
        const { courtId, date, startTime, durationHours } = req.body;
        if (!Number.isInteger(Number(courtId)) || Number(courtId) <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) || !/^\d{2}:00$/.test(String(startTime || '')) || !Number.isInteger(Number(durationHours)) || Number(durationHours) < 1 || Number(durationHours) > 24) {
            return res.status(400).json({ success: false, code: 'VALIDATION_ERROR', message: 'Choose a valid court, date, start hour, and duration.' });
        }

        const updated = await updateProgramSessionInDb(coachId, programId, sessionNumber, {
            courtId,
            date,
            startTime,
            durationHours: Number(durationHours),
        });
        res.status(200).json({ success: true, session: updated, amountCharged: updated.amountCharged, amountRefunded: updated.amountRefunded, walletBalance: updated.walletBalance });
    } catch (err) {
        console.error('updateCoachSession error:', err);
        const codes = { 51001: 'PROGRAM_NOT_FOUND', 51002: 'COURT_NOT_FOUND', 51003: 'COURT_NOT_AVAILABLE', 51004: 'COURT_UNDER_MAINTENANCE', 51005: 'COURT_ALREADY_BOOKED', 51006: 'COURT_SESSION_OVERLAP', 51007: 'COURT_MATCH_OVERLAP', 51008: 'INSUFFICIENT_WALLET_BALANCE', 51009: 'INVALID_SESSION_TIME', 51010: 'COURT_NOT_AVAILABLE_FOR_COACH', 51011: 'SESSION_NOT_RESCHEDULABLE' };
        const code = codes[err.number] || err.code;
        if (code === 'INSUFFICIENT_WALLET_BALANCE') return res.status(402).json({ success: false, code, message: 'Your wallet does not have enough funds to extend this session.' });
        if (code && code !== 'SERVER_ERROR') {
            return res.status(409).json({ success: false, code, message: err.message || 'This session cannot be moved to that court and time.' });
        }
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

// PATCH /api/coach/programs/:programId/sessions/:sessionNumber/cancel
export async function cancelCoachSession(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        const programId = parseInt(req.params.programId.replace('prog-', ''), 10);
        const sessionNumber = parseInt(req.params.sessionNumber, 10);

        const result = await cancelProgramSessionInDb(coachId, programId, sessionNumber);
        res.status(200).json({ ...result, message: 'Session cancelled.' });
    } catch (err) {
        console.error('cancelCoachSession error:', err);
        if (err.number === 51011 || err.number === 51012) {
            return res.status(409).json({ success: false, code: err.number === 51012 ? 'SESSION_ALREADY_STARTED' : 'SESSION_NOT_CANCELLABLE', message: err.number === 51012 ? 'A session cannot be cancelled after it has started.' : 'This session is no longer cancellable.' });
        }
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

// PATCH /api/coach/programs/:programId/cancel
export async function cancelCoachProgram(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        const programId = parseInt(req.params.programId.replace('prog-', ''), 10);

        const result = await cancelTrainingProgramInDb(coachId, programId);
        res.status(200).json({ ...result, message: 'Program cancelled.' });
    } catch (err) {
        console.error('cancelCoachProgram error:', err);
        if (err.number === 51001) return res.status(404).json({ success: false, code: 'PROGRAM_NOT_FOUND', message: 'Training program was not found or is already cancelled.' });
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

// GET /api/coach/trainees
export async function getCoachTrainees(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        const trainees = await getCoachTraineesFromDb(coachId);
        res.status(200).json({ success: true, trainees });
    } catch (err) {
        console.error('getCoachTrainees error:', err);
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

// GET /api/coach/ratings
export async function getCoachRatings(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        const ratings = await getCoachRatingsFromDb(coachId);
        res.status(200).json({ success: true, ratings });
    } catch (err) {
        console.error('getCoachRatings error:', err);
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

// GET /api/coach/wallet
export async function getCoachWallet(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        const wallet = await getCoachWalletDataFromDb(coachId);
        res.status(200).json({ success: true, wallet });
    } catch (err) {
        console.error('getCoachWallet error:', err);
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

// POST /api/coach/wallet/withdraw (Prevents negative values & over-withdrawal)
export async function requestCoachWithdrawal(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        const { amount } = req.body;
        const val = parseFloat(amount);

        if (!val || val <= 0 || isNaN(val)) {
            return res.status(400).json({ success: false, code: 'INVALID_AMOUNT', message: 'Withdrawal amount must be greater than zero.' });
        }

        const result = await requestCoachWithdrawalInDb(coachId, val);
        res.status(200).json({ success: true, withdrawal: result });
    } catch (err) {
        console.error('requestCoachWithdrawal error:', err);
        if (err.code === 'INSUFFICIENT_BALANCE') {
            return res.status(400).json({ success: false, code: 'INSUFFICIENT_BALANCE', message: 'Cannot withdraw an amount greater than available balance.' });
        }
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

// POST /api/coach/wallet/topup
export async function topUpCoachWallet(req, res) {
    const coachId = req.user.userId || req.user.user_id;
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 99999999.99 || Math.round(amount * 100) !== amount * 100) {
        return res.status(400).json({ success: false, code: 'INVALID_AMOUNT', message: 'Enter a positive amount with no more than two decimal places.' });
    }
    try {
        const topup = await topUpCoachWalletInDb(coachId, amount);
        return res.status(201).json({ success: true, topUp: topup });
    } catch (err) {
        console.error('topUpCoachWallet error:', err);
        if (err.number === 51021) return res.status(404).json({ success: false, code: 'COACH_NOT_FOUND', message: 'Coach wallet was not found.' });
        if (err.number === 51020) return res.status(400).json({ success: false, code: 'INVALID_AMOUNT', message: 'Enter a valid positive amount.' });
        if (err.number === 2812 || err.originalError?.info?.number === 2812) return res.status(503).json({ success: false, code: 'WALLET_TOPUP_NOT_DEPLOYED', message: 'Wallet top-up is not installed in the database yet. Run the backend deploy-feature-db command and try again.' });
        return res.status(500).json({ success: false, code: 'SERVER_ERROR', message: 'Could not add money to your wallet.' });
    }
}

// GET /api/coach/notifications
export async function getCoachNotifications(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        const notifications = await getCoachNotificationsFromDb(coachId);
        res.status(200).json({ success: true, notifications });
    } catch (err) {
        console.error('getCoachNotifications error:', err);
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

// PATCH /api/coach/notifications/read-all
export async function markAllCoachNotificationsRead(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        await markCoachNotificationsReadInDb(coachId);
        res.status(200).json({ success: true, message: 'All notifications marked as read.' });
    } catch (err) {
        console.error('markAllCoachNotificationsRead error:', err);
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

// PATCH /api/coach/notifications/:id/read
export async function markCoachNotificationRead(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        const notifId = parseInt(req.params.id.replace('n-', ''), 10);
        await markCoachNotificationsReadInDb(coachId, notifId);
        res.status(200).json({ success: true, message: 'Notification marked as read.' });
    } catch (err) {
        console.error('markCoachNotificationRead error:', err);
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

// POST /api/coach/attendance
export async function saveSessionAttendance(req, res) {
    try {
        const coachId = req.user.userId || req.user.user_id;
        const { programId, sessionNumber, records } = req.body;
        const pId = parseInt(String(programId).replace('prog-', ''), 10);

        await saveSessionAttendanceInDb(coachId, pId, sessionNumber, records);
        res.status(200).json({ success: true, message: 'Attendance saved successfully.' });
    } catch (err) {
        console.error('saveSessionAttendance error:', err);
        res.status(500).json({ success: false, code: 'SERVER_ERROR', message: err.message });
    }
}

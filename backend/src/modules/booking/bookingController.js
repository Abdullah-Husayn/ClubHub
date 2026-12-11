import {
    searchAvailableCourtsFromDb,
    bookCourtInDb,
    cancelBookingInDb,
    getMemberBookingsFromDb,
} from '../../data/bookingDao.js';

/**
 * ============================================================================
 * BOOKING CONTROLLER (Task 7)
 * ============================================================================
 * Rules:
 * - Search available courts by sport, date, time slot.
 * - Calculate membership discount and atomic wallet payment.
 * - Cancel booking with refund of the amount actually paid.
 * ============================================================================
 */

// GET /api/bookings/search - Search available courts
export async function searchCourts(req, res) {
    try {
        const { sportId, playDate, startTime, duration } = req.query;

        if (!playDate || !startTime) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'playDate (YYYY-MM-DD) and startTime (HH:MM) are required query parameters.',
            });
        }

        const courts = await searchAvailableCourtsFromDb({
            sportId: sportId ? parseInt(sportId, 10) : null,
            playDate,
            startTime,
            duration: duration ? parseInt(duration, 10) : 60,
        });

        return res.status(200).json({
            count: courts.length,
            availableCourts: courts,
        });
    } catch (err) {
        console.error('Search courts error:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to search available courts.' });
    }
}

// POST /api/bookings/book - Book a court (Member only)
export async function book(req, res) {
    try {
        const memberId = req.user.userId;
        const { courtId, playDate, startTime, duration, requestReferee } = req.body;

        if (!courtId || !playDate || !startTime) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: 'courtId, playDate, and startTime are required.',
            });
        }

        const booking = await bookCourtInDb({
            memberId,
            courtId: parseInt(courtId, 10),
            playDate,
            startTime,
            duration: duration ? parseInt(duration, 10) : 60,
            requestReferee: !!requestReferee,
        });

        return res.status(201).json({
            message: 'Court booked successfully.',
            booking,
        });
    } catch (err) {
        console.error('Booking error:', err.message);
        if (err.code === 'SLOT_ALREADY_BOOKED') {
            return res.status(409).json({
                code: 'SLOT_ALREADY_BOOKED',
                message: 'This time slot is already booked for this court. Please select another time or court.',
            });
        }
        if (err.code === 'COURT_UNDER_MAINTENANCE') {
            return res.status(409).json({
                code: 'COURT_UNDER_MAINTENANCE',
                message: 'The court is undergoing maintenance during this period and cannot be booked.',
            });
        }
        if (err.code === 'INSUFFICIENT_WALLET_BALANCE') {
            return res.status(402).json({
                code: 'INSUFFICIENT_WALLET_BALANCE',
                message: 'Insufficient wallet balance. Please top up your wallet to confirm this booking.',
            });
        }
        if (err.code === 'NO_REFEREE_AVAILABLE') {
            return res.status(409).json({
                code: 'NO_REFEREE_AVAILABLE',
                message: 'No referee specializing in this sport is available for the selected time slot.',
            });
        }
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}

// POST /api/bookings/cancel - Cancel a booking (refunds actual amount paid)
export async function cancel(req, res) {
    try {
        const userId = req.user.userId;
        const { bookingId, cancellationReason } = req.body;

        if (!bookingId) {
            return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'bookingId is required.' });
        }

        const result = await cancelBookingInDb({
            bookingId: parseInt(bookingId, 10),
            userId,
            cancellationReason: cancellationReason === 'maintenance' ? 'maintenance' : null,
        });

        return res.status(200).json({
            message: `Booking cancelled successfully. Amount of ${result.refunded_amount} EGP refunded to your wallet.`,
            cancellation: result,
        });
    } catch (err) {
        console.error('Cancellation error:', err.message);
        if (err.code === 'UNAUTHORIZED') {
            return res.status(403).json({ code: 'UNAUTHORIZED', message: 'You are not authorized to cancel this booking.' });
        }
        if (err.code === 'BOOKING_NOT_ACTIVE') {
            return res.status(400).json({ code: 'BOOKING_NOT_ACTIVE', message: 'This booking is already cancelled or completed.' });
        }
        if (err.code === 'NOT_FOUND') {
            return res.status(404).json({ code: 'NOT_FOUND', message: 'Booking not found.' });
        }
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}

// GET /api/bookings/my-bookings - List member's bookings
export async function getMyBookings(req, res) {
    try {
        const memberId = req.user.userId;
        const bookings = await getMemberBookingsFromDb(memberId);
        return res.status(200).json({ count: bookings.length, bookings });
    } catch (err) {
        console.error('Error fetching bookings:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to fetch bookings.' });
    }
}

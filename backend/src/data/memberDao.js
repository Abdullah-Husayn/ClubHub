import { getDbPool, sql } from '../config/db.js';
import { bookCourtInDb, cancelBookingInDb } from './bookingDao.js';
import { subscribeMembershipInDb } from './membershipDao.js';
import { getCourtSlotsFromDb } from './courtSlotDao.js';

/**
 * ============================================================================
 * DATA ACCESS LAYER: Member Dashboard
 * ============================================================================
 * Connects MemberDashboard.jsx to the real SQL Server database:
 * - Dashboard snapshot (wallet, active membership, courts, bookings, programs,
 *   rateable coaches, submitted ratings, wallet transactions, notifications)
 * - Available court time slots (respecting bookings, maintenance, training, matches)
 * - Booking creation & cancellation (with wallet_transaction & notification logs)
 * - Wallet top-up (with wallet_transaction & notification logs)
 * - Membership subscription (with wallet_transaction & notification logs)
 * - Training program enrollment (with wallet_transaction & notification logs)
 * - Coach ratings submit/edit
 * - Notification read tracking
 * ============================================================================
 */

async function createMemberNotification(pool, userId, message, type = 'general') {
    try {
        const res = await pool.request()
            .input('message', sql.NVarChar(500), message)
            .input('type', sql.VarChar(50), type)
            .query(`
                INSERT INTO dbo.[notification] (message, type, sent_at)
                VALUES (@message, @type, SYSUTCDATETIME());
                SELECT SCOPE_IDENTITY() AS notification_id;
            `);
        const notifId = res.recordset[0]?.notification_id;
        if (notifId) {
            await pool.request()
                .input('notification_id', sql.Int, notifId)
                .input('user_id', sql.Int, userId)
                .query(`
                    INSERT INTO dbo.[user_notification] (notification_id, user_id, is_read)
                    VALUES (@notification_id, @user_id, 0);
                `);
        }
    } catch (err) {
        // Non-fatal: notification logging should not abort a successful transaction
        console.warn('Notification insert warning:', err.message);
    }
}

async function logWalletTransaction(pool, { userId, amount, type, description }) {
    if (!amount || amount <= 0) return;
    try {
        await pool.request()
            .input('user_id', sql.Int, userId)
            .input('amount', sql.Decimal(10, 2), amount)
            .input('type', sql.VarChar(30), type)
            .input('description', sql.NVarChar(255), description)
            .query(`
                INSERT INTO dbo.wallet_transaction (user_id, amount, type, description)
                VALUES (@user_id, @amount, @type, @description);
            `);
    } catch (err) {
        console.warn('Wallet transaction log warning:', err.message);
    }
}

/**
 * 1. Fetch complete Member Dashboard snapshot
 */
export async function getMemberDashboardFromDb(memberId) {
    const pool = await getDbPool();
    if (!pool) {
        throw new Error('Database connection not available.');
    }

    await pool.request().execute('dbo.sp_sync_training_program_status');

    // 1. Wallet balance
    const userRes = await pool.request()
        .input('user_id', sql.Int, memberId)
        .query(`SELECT user_id, first_name, last_name, email, wallet_balance FROM dbo.[user] WHERE user_id = @user_id`);
    const userRow = userRes.recordset[0];
    if (!userRow) {
        const err = new Error('MEMBER_NOT_FOUND');
        err.code = 'MEMBER_NOT_FOUND';
        throw err;
    }
    const walletBalance = parseFloat(userRow.wallet_balance || 0);

    // Fetch independent dashboard data concurrently so page load waits for
    // the slowest query instead of a long chain of serial database calls.
    const [subRes, plansRes, courtsRes, bookingsRes, programsRes, enrolledRes, enrolledSessionsRes, coachesRes, ratingsRes, txRes, notifRes] = await Promise.all([
        pool.request().input('member_id', sql.Int, memberId).query(`
            SELECT TOP 1
                mm.subscription_id,
                p.plan_id,
                p.name,
                p.discount_percentage,
                CONVERT(VARCHAR(10), mm.end_date, 23) AS expires_on
            FROM dbo.[member_membership] mm
            JOIN dbo.[membership_plan] p ON mm.plan_id = p.plan_id
            WHERE mm.member_id = @member_id
              AND mm.status = 'active'
              AND mm.end_date >= CAST(GETUTCDATE() AS DATE)
            ORDER BY mm.end_date DESC
        `),
        pool.request().query(`
            SELECT plan_id, name, price, duration_months, discount_percentage
            FROM dbo.[membership_plan]
            ORDER BY price ASC
        `),
        pool.request().query(`
            SELECT c.court_id, c.name, c.sport_id, s.name AS sport_name, c.price_per_hour, c.status
            FROM dbo.[court] c
            JOIN dbo.sport s ON c.sport_id = s.sport_id
            WHERE c.status = 'available'
            ORDER BY s.name ASC, c.name ASC
        `),
        pool.request().input('member_id', sql.Int, memberId).query(`
            SELECT b.booking_id, c.court_id, c.name AS court_name, s.name AS sport_name,
                   CONVERT(VARCHAR(10), b.play_date, 23) AS play_date,
                   CONVERT(VARCHAR(5), b.start_time, 108) AS start_time,
                   CONVERT(VARCHAR(5), b.end_time, 108) AS end_time,
                   DATEDIFF(MINUTE, b.start_time, b.end_time) AS duration,
                   b.final_price, b.status,
                   CONVERT(VARCHAR(19), b.booked_at, 126) + 'Z' AS created_at,
                   CASE WHEN bc.cancelled_at IS NULL THEN NULL
                        ELSE CONVERT(VARCHAR(19), bc.cancelled_at, 126) + 'Z' END AS cancelled_at
            FROM dbo.[booking] b
            JOIN dbo.[court] c ON b.court_id = c.court_id
            JOIN dbo.sport s ON c.sport_id = s.sport_id
            LEFT JOIN dbo.booking_cancellation bc ON bc.booking_id = b.booking_id
            WHERE b.member_id = @member_id
            ORDER BY b.play_date DESC, b.start_time DESC
        `),
        pool.request().input('member_id', sql.Int, memberId).query(`
            SELECT tp.program_id, tp.title, tp.price, tp.capacity,
                   ISNULL(membership.discount_percentage, 0) AS discount_percentage,
                   CONVERT(VARCHAR(10), tp.start_date, 23) AS start_date,
                   tp.status, tp.coach_id, u.first_name + ' ' + u.last_name AS coach_name,
                   s.name AS sport_name,
                   (SELECT COUNT(*) FROM dbo.[program_enrollment] pe WHERE pe.program_id = tp.program_id) AS enrolled_count,
                   (SELECT TOP 1 CONVERT(VARCHAR(19), CAST(CONCAT(ts.session_date, ' ', CONVERT(VARCHAR(8), ts.start_time, 108)) AS DATETIME2), 126)
                    FROM dbo.[training_session] ts
                    WHERE ts.program_id = tp.program_id AND ts.status = 'scheduled'
                    ORDER BY ts.session_date ASC, ts.start_time ASC) AS next_session
            FROM dbo.[training_program] tp
            JOIN dbo.[user] u ON tp.coach_id = u.user_id
            JOIN dbo.coach c ON c.user_id = tp.coach_id
            LEFT JOIN dbo.sport s ON c.sport_id = s.sport_id
            OUTER APPLY (
                SELECT TOP 1 mp.discount_percentage
                FROM dbo.member_membership mm
                JOIN dbo.membership_plan mp ON mp.plan_id = mm.plan_id
                WHERE mm.member_id = @member_id
                  AND mm.status = 'active'
                  AND CAST(GETUTCDATE() AS DATE) BETWEEN mm.start_date AND mm.end_date
                ORDER BY mp.discount_percentage DESC
            ) membership
            WHERE tp.status IN ('active', 'upcoming', 'in_progress')
            ORDER BY tp.program_id DESC
        `),
        pool.request().input('member_id', sql.Int, memberId).query(`
            SELECT program_id, amount_paid FROM dbo.[program_enrollment] WHERE member_id = @member_id
        `),
        pool.request().input('member_id', sql.Int, memberId).query(`
            SELECT ts.program_id, ts.session_number,
                   CONVERT(VARCHAR(10), ts.session_date, 23) AS session_date,
                   CONVERT(VARCHAR(5), ts.start_time, 108) AS start_time,
                   CASE WHEN CONVERT(VARCHAR(8), ts.end_time, 108) LIKE '23:59:59%' THEN '24:00'
                        ELSE CONVERT(VARCHAR(5), ts.end_time, 108) END AS end_time,
                   ts.status, c.name AS court_name
            FROM dbo.program_enrollment pe
            JOIN dbo.training_session ts ON ts.program_id = pe.program_id
            JOIN dbo.court c ON c.court_id = ts.court_id
            WHERE pe.member_id = @member_id AND ts.status = 'scheduled'
              AND CAST(CONCAT(ts.session_date, ' ', CONVERT(VARCHAR(8), ts.start_time, 108)) AS DATETIME2(0))
                    > CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time')
            ORDER BY ts.session_date, ts.start_time
        `),
        pool.request().query(`
            SELECT c.user_id AS coach_id,
                   u.first_name + ' ' + u.last_name AS name,
                   ISNULL(s.name, 'General') AS sport_name,
                   ISNULL((SELECT TOP 1 tp.title FROM dbo.[training_program] tp
                           WHERE tp.coach_id = c.user_id ORDER BY tp.program_id DESC), N'ClubHub Coaching') AS program_name,
                   ISNULL((SELECT AVG(CAST(cr.score AS DECIMAL(4, 2)))
                           FROM dbo.coach_rating cr WHERE cr.coach_id = c.user_id), 0) AS average_rating,
                   (SELECT COUNT(*) FROM dbo.coach_rating cr WHERE cr.coach_id = c.user_id) AS rating_count
            FROM dbo.[coach] c
            JOIN dbo.[user] u ON c.user_id = u.user_id
            LEFT JOIN dbo.sport s ON c.sport_id = s.sport_id
            WHERE c.is_accepted = 1
            ORDER BY u.first_name ASC
        `),
        pool.request().input('member_id', sql.Int, memberId).query(`
            SELECT cr.member_id, cr.coach_id, u.first_name + ' ' + u.last_name AS coach_name,
                   cr.score, cr.comment, CONVERT(VARCHAR(10), cr.created_at, 23) AS rating_date
            FROM dbo.[coach_rating] cr
            JOIN dbo.[user] u ON cr.coach_id = u.user_id
            WHERE cr.member_id = @member_id
            ORDER BY cr.created_at DESC
        `),
        pool.request().input('user_id', sql.Int, memberId).query(`
            SELECT transaction_id, amount, type, description,
                   CONVERT(VARCHAR(10), created_at, 23) AS tx_date
            FROM dbo.wallet_transaction
            WHERE user_id = @user_id
            ORDER BY created_at DESC, transaction_id DESC
        `),
        pool.request().input('user_id', sql.Int, memberId).query(`
            SELECT n.notification_id,
                   CASE WHEN legacy_booking.booking_id IS NOT NULL
                       THEN REPLACE(n.message, CONCAT(N'#', legacy_booking.booking_id), CONCAT(N'for ', legacy_booking.court_name))
                       ELSE n.message
                   END AS message,
                   n.type, un.is_read,
                   CONVERT(VARCHAR(19), n.sent_at, 126) + 'Z' AS sent_at
            FROM dbo.[user_notification] un
            JOIN dbo.[notification] n ON un.notification_id = n.notification_id
            OUTER APPLY (
                SELECT TOP (1) b.booking_id, c.name AS court_name
                FROM dbo.[booking] b
                JOIN dbo.[court] c ON c.court_id = b.court_id
                WHERE n.type = 'booking'
                  AND CHARINDEX(N'#', n.message) > 0
                  AND b.booking_id = TRY_CONVERT(INT, SUBSTRING(
                      n.message,
                      CHARINDEX(N'#', n.message) + 1,
                      CHARINDEX(N' ', n.message + N' ', CHARINDEX(N'#', n.message)) - CHARINDEX(N'#', n.message) - 1
                  ))
            ) legacy_booking
            WHERE un.user_id = @user_id
            ORDER BY n.sent_at DESC, n.notification_id DESC
        `),
    ]);

    // 2. Active membership
    const activeSub = subRes.recordset[0];
    const activeMembership = activeSub
        ? {
            id: activeSub.plan_id,
            subscriptionId: activeSub.subscription_id,
            name: activeSub.name,
            discountPercent: parseFloat(activeSub.discount_percentage),
            expiresOn: activeSub.expires_on,
        }
        : null;

    // 3. Membership plans
    const membershipPlans = plansRes.recordset.map((p) => {
        const discount = parseFloat(p.discount_percentage);
        return {
            id: p.plan_id,
            name: p.name,
            price: parseFloat(p.price),
            discountPercent: discount,
            durationMonths: p.duration_months,
            benefits: [
                `${discount}% off court bookings`,
                `${p.duration_months}-month validity`,
                'Priority club access',
            ],
        };
    });

    // 4. Available courts
    const courts = courtsRes.recordset.map((c) => ({
        id: c.court_id,
        name: c.name,
        sportId: c.sport_id,
        sportName: c.sport_name,
        location: 'ClubHub Arena',
        pricePerHour: parseFloat(c.price_per_hour),
    }));

    // 5. Member bookings (confirmed & cancelled)
    const upcomingBookings = bookingsRes.recordset.map((b) => ({
        id: b.booking_id,
        courtId: b.court_id,
        courtName: b.court_name,
        sportName: b.sport_name,
        date: b.play_date,
        startTime: b.start_time,
        endTime: b.end_time === '23:59' ? '24:00' : b.end_time,
        durationHours: Math.max(1, Math.round((b.duration || 60) / 60)),
        amountPaid: parseFloat(b.final_price),
        status: b.status,
        createdAt: b.created_at || null,
        cancelledAt: b.cancelled_at || null,
    }));

    // 6. Training programs + enrollments + next session
    const enrollmentPaidByProgram = new Map(
        enrolledRes.recordset.map((r) => [r.program_id, parseFloat(r.amount_paid)]),
    );
    const trainingPrograms = programsRes.recordset.map((p) => ({
        id: p.program_id,
        name: p.title,
        coachId: p.coach_id,
        coachName: p.coach_name,
        sportName: p.sport_name,
        nextSession: p.next_session || null,
        price: Number((Number(p.price) * (1 - Number(p.discount_percentage || 0) / 100)).toFixed(2)),
        basePrice: parseFloat(p.price),
        discountPercent: parseFloat(p.discount_percentage || 0),
        amountPaid: enrollmentPaidByProgram.get(p.program_id) ?? null,
        capacity: p.capacity,
        enrolled: p.enrolled_count || 0,
        sessions: enrolledSessionsRes.recordset
            .filter((session) => session.program_id === p.program_id)
            .map((session) => ({
                sessionNumber: session.session_number,
                date: session.session_date,
                startTime: session.start_time,
                endTime: session.end_time,
                court: session.court_name,
                status: session.status,
            })),
    }));

    const enrolledPrograms = enrolledRes.recordset.map((r) => r.program_id);
    // 7. Rateable coaches (accepted coaches) + member's submitted ratings
    const rateableCoaches = coachesRes.recordset.map((c) => ({
        id: c.coach_id,
        name: c.name,
        sportName: c.sport_name,
        programName: c.program_name,
        averageRating: Number(c.average_rating),
        ratingCount: c.rating_count,
    }));

    const ratings = ratingsRes.recordset.map((r) => ({
        id: `${r.member_id}-${r.coach_id}`,
        coachId: r.coach_id,
        coachName: r.coach_name,
        score: r.score,
        comment: r.comment || '',
        date: r.rating_date,
    }));

    // 8. Wallet transactions
    const transactions = txRes.recordset.map((tx) => {
        const isDebit = ['booking_fee', 'membership_fee', 'tournament_fee', 'withdrawal'].includes(tx.type);
        const signedAmount = isDebit ? -Math.abs(parseFloat(tx.amount)) : Math.abs(parseFloat(tx.amount));
        return {
            id: `tx-${tx.transaction_id}`,
            type: tx.type === 'topup' ? 'top-up' : tx.type === 'booking_refund' ? 'booking-refund' : tx.type,
            amount: signedAmount,
            date: tx.tx_date,
            description: tx.description || tx.type,
        };
    });

    // 9. Notifications
    const notifications = notifRes.recordset.map((n) => ({
        id: `notice-${n.notification_id}`,
        rawId: n.notification_id,
        title: n.type === 'booking' ? 'Court booking' : n.type === 'membership' ? 'Membership' : n.type === 'wallet' ? 'Wallet' : n.type === 'training' ? 'Training' : n.type.startsWith('team_') ? 'Team update' : n.type === 'match_win' ? 'Match win' : ['tournament_registration', 'tournament_win', 'tournament_prize', 'tournament_cancelled'].includes(n.type) ? 'Tournament update' : 'Notification',
        titleAr: n.type === 'booking' ? 'حجز الملعب' : n.type === 'membership' ? 'العضوية' : n.type === 'wallet' ? 'المحفظة' : n.type === 'training' ? 'التدريب' : n.type.startsWith('team_') ? 'تحديث الفريق' : n.type === 'match_win' ? 'الفوز بالمباراة' : ['tournament_registration', 'tournament_win', 'tournament_prize', 'tournament_cancelled'].includes(n.type) ? 'تحديث البطولة' : 'إشعار',
        detail: n.message,
        detailAr: n.message,
        unread: !n.is_read,
    }));

    return {
        walletBalance,
        activeMembership,
        membershipPlans,
        courts,
        upcomingBookings,
        trainingPrograms,
        enrolledPrograms,
        rateableCoaches,
        ratings,
        transactions,
        notifications,
    };
}

/**
 * 2. Get hourly court statuses and duration-valid booking starts
 */
export async function getMemberAvailableSlotsFromDb({ courtId, playDate, durationHours = 1, memberId }) {
    const dailySlots = await getCourtSlotsFromDb({
        courtId,
        playDate,
        currentUserId: memberId,
    });
    const requiredHours = Number(durationHours);
    const availableStarts = dailySlots
        .filter((slot, index) => {
            if (slot.status !== 'available') return false;
            const durationWindow = dailySlots.slice(index, index + requiredHours);
            return durationWindow.length === requiredHours &&
                durationWindow.every((next, offset) =>
                    next.status === 'available' &&
                    next.slot_index === slot.slot_index + offset &&
                    (offset === 0 || durationWindow[offset - 1].end_time === next.start_time),
                );
        })
        .map((slot) => slot.start_time);
    return { availableStarts, dailySlots };
}

/**
 * 3. Book a court for member (race-condition-safe via sp_book_court)
 *    & log transaction + notification
 */
export async function bookMemberCourtInDb({ memberId, courtId, playDate, startTime, duration = 60 }) {
    const booking = await bookCourtInDb({
        memberId,
        courtId,
        playDate,
        startTime,
        duration,
    });

    const pool = await getDbPool();
    if (pool && booking) {
        await logWalletTransaction(pool, {
            userId: memberId,
            amount: parseFloat(booking.final_price),
            type: 'booking_fee',
            description: `${booking.court_name} (${playDate} ${startTime})`,
        });
        await createMemberNotification(
            pool,
            memberId,
            `Court booking confirmed: ${booking.court_name} on ${playDate} at ${startTime}.`,
            'booking',
        );
    }

    return booking;
}

/**
 * 4. Cancel a booking for member & create a notification
 */
export async function cancelMemberBookingInDb({ memberId, bookingId }) {
    const result = await cancelBookingInDb({ bookingId, userId: memberId });

    const pool = await getDbPool();
    if (pool && result) {
        await createMemberNotification(
            pool,
            memberId,
            `Your booking at ${result.court_name || 'the court'} was cancelled. The amount paid was refunded to your wallet.`,
            'booking',
        );
    }

    return result;
}

/**
 * 5. Top up member wallet & log transaction + notification
 */
export async function topUpMemberWalletInDb({ memberId, amount }) {
    if (!Number.isFinite(amount) || amount < 50 || amount > 10000) {
        const err = new Error('INVALID_AMOUNT');
        err.code = 'INVALID_AMOUNT';
        throw err;
    }

    const pool = await getDbPool();
    if (!pool) throw new Error('Database connection not available.');

    const res = await pool.request()
        .input('user_id', sql.Int, memberId)
        .input('amount', sql.Decimal(10, 2), amount)
        .query(`
            UPDATE dbo.[user]
            SET wallet_balance = wallet_balance + @amount
            WHERE user_id = @user_id;

            SELECT user_id, wallet_balance FROM dbo.[user] WHERE user_id = @user_id;
        `);

    const newBalance = parseFloat(res.recordset[0]?.wallet_balance || 0);

    await logWalletTransaction(pool, {
        userId: memberId,
        amount,
        type: 'topup',
        description: 'Wallet top-up',
    });

    await createMemberNotification(
        pool,
        memberId,
        `EGP ${amount.toFixed(2)} was added to your wallet.`,
        'wallet',
    );

    return { walletBalance: newBalance };
}

/**
 * 6. Subscribe to membership plan & log transaction + notification
 */
export async function subscribeMemberPlanInDb({ memberId, planId }) {
    const subscription = await subscribeMembershipInDb({ memberId, planId });

    const pool = await getDbPool();
    if (pool && subscription) {
        const planRes = await pool.request()
            .input('plan_id', sql.Int, planId)
            .query(`SELECT price, name FROM dbo.[membership_plan] WHERE plan_id = @plan_id`);
        const plan = planRes.recordset[0];
        if (plan) {
            await logWalletTransaction(pool, {
                userId: memberId,
                amount: parseFloat(plan.price),
                type: 'membership_fee',
                description: plan.name,
            });
            await createMemberNotification(
                pool,
                memberId,
                `${plan.name} is now active until ${String(subscription.end_date).slice(0, 10)}.`,
                'membership',
            );
        }
    }

    return subscription;
}

/**
 * 7. Enroll in training program & log transactions + notification
 */
export async function enrollMemberProgramInDb({ memberId, programId }) {
    const pool = await getDbPool();
    if (!pool) throw new Error('Database connection not available.');

    let enrollment;
    try {
        const res = await pool.request()
            .input('program_id', sql.Int, programId)
            .input('member_id', sql.Int, memberId)
            .execute('dbo.sp_enroll_training_program');
        enrollment = res.recordset[0];
    } catch (err) {
        const error = new Error(err.message);
        if (err.message.includes('ALREADY_ENROLLED')) error.code = 'ALREADY_ENROLLED';
        else if (err.message.includes('PROGRAM_CAPACITY_FULL')) error.code = 'PROGRAM_CAPACITY_FULL';
        else if (err.message.includes('INSUFFICIENT_WALLET_BALANCE')) error.code = 'INSUFFICIENT_WALLET_BALANCE';
        else if (err.message.includes('PROGRAM_NOT_FOUND')) error.code = 'PROGRAM_NOT_FOUND';
        else if (err.message.includes('PROGRAM_NOT_ACTIVE')) error.code = 'PROGRAM_NOT_ACTIVE';
        else if (err.message.includes('MEMBER_NOT_FOUND')) error.code = 'MEMBER_NOT_FOUND';
        else error.code = 'ENROLLMENT_FAILED';
        throw error;
    }

    if (enrollment) {
        // Enrollment and wallet changes are already committed by the procedure.
        // Keep optional bookkeeping best-effort so a later lookup cannot make a
        // successful enrollment appear to have failed to the member.
        let program = null;
        try {
            const progRes = await pool.request()
                .input('program_id', sql.Int, programId)
                .query(`SELECT coach_id, title, price FROM dbo.[training_program] WHERE program_id = @program_id`);
            program = progRes.recordset[0] || null;
        } catch (error) {
            console.warn('Training enrollment metadata lookup failed:', error.message);
        }

        const price = parseFloat(enrollment.amount_paid ?? program?.price ?? 0);
        const title = enrollment.program_title || program?.title || 'training program';
        try {
            await logWalletTransaction(pool, {
                userId: memberId,
                amount: price,
                type: 'booking_fee',
                description: `Training: ${title}`,
            });
            if (program?.coach_id) {
                await logWalletTransaction(pool, {
                    userId: program.coach_id,
                    amount: price,
                    type: 'earning',
                    description: `Enrollment: ${title}`,
                });
            }
        } catch (error) {
            console.warn('Training enrollment transaction logging failed:', error.message);
        }

        try {
            await createMemberNotification(pool, memberId, `You are enrolled in ${title}.`, 'training');
        } catch (error) {
            console.warn('Training enrollment notification failed:', error.message);
        }
    }

    return enrollment;
}

/**
 * 8. Submit or update coach rating
 */
export async function rateCoachInDb({ memberId, coachId, score, comment }) {
    if (!Number.isInteger(score) || score < 1 || score > 5) {
        const err = new Error('Rating score must be between 1 and 5.');
        err.code = 'INVALID_SCORE';
        throw err;
    }

    const pool = await getDbPool();
    if (!pool) throw new Error('Database connection not available.');

    let result;
    try {
        result = await pool.request()
            .input('member_id', sql.Int, memberId)
            .input('coach_id', sql.Int, coachId)
            .input('score', sql.Int, score)
            .input('comment', sql.NVarChar(500), comment)
            .execute('dbo.sp_save_coach_rating');
    } catch (error) {
        if (error.number === 50002) {
            const notFoundError = new Error('The selected coach was not found or is not available.');
            notFoundError.code = 'COACH_NOT_FOUND';
            throw notFoundError;
        }
        throw error;
    }

    return { success: true, rating: result.recordset[0] };
}

/**
 * 9. Mark notifications as read
 */
export async function markMemberNotificationsReadInDb(memberId, notificationId = null) {
    const pool = await getDbPool();
    if (!pool) throw new Error('Database connection not available.');

    if (notificationId) {
        await pool.request()
            .input('user_id', sql.Int, memberId)
            .input('notification_id', sql.Int, notificationId)
            .query(`
                UPDATE dbo.user_notification
                SET is_read = 1, read_at = SYSUTCDATETIME()
                WHERE user_id = @user_id AND notification_id = @notification_id;
            `);
    } else {
        await pool.request()
            .input('user_id', sql.Int, memberId)
            .query(`
                UPDATE dbo.user_notification
                SET is_read = 1, read_at = SYSUTCDATETIME()
                WHERE user_id = @user_id;
            `);
    }
    return { success: true };
}

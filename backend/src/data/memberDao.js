import { getDbPool, sql } from '../config/db.js';
import { cancelBookingInDb } from './bookingDao.js';
import { holdSlotInDb, confirmHoldInDb, releaseHoldInDb } from './holdDao.js';
import { subscribeMembershipInDb } from './membershipDao.js';

/**
 * ============================================================================
 * DATA ACCESS LAYER: Member Dashboard
 * ============================================================================
 * Connects MemberDashboard.jsx to the real SQL Server database:
 * - Dashboard snapshot (wallet, active membership, courts, bookings, programs,
 *   rateable coaches, submitted ratings, wallet transactions, notifications)
 * - Available court time slots (respecting bookings, maintenance, training, holds)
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

async function logWalletTransaction(pool, { userId, amount, type, description, descriptionAr }) {
    if (!amount || amount <= 0) return;
    try {
        await pool.request()
            .input('user_id', sql.Int, userId)
            .input('amount', sql.Decimal(10, 2), amount)
            .input('type', sql.VarChar(30), type)
            .input('description', sql.NVarChar(255), description)
            .input('description_ar', sql.NVarChar(255), descriptionAr || description)
            .query(`
                INSERT INTO dbo.wallet_transaction (user_id, amount, type, status, description, description_ar)
                VALUES (@user_id, @amount, @type, 'completed', @description, @description_ar);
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
    const [subRes, plansRes, courtsRes, bookingsRes, programsRes, enrolledRes, coachesRes, ratingsRes, txRes, notifRes] = await Promise.all([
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
            SELECT b.booking_id, b.court_id, c.name AS court_name, s.name AS sport_name,
                   CONVERT(VARCHAR(10), b.play_date, 23) AS play_date,
                   CONVERT(VARCHAR(5), b.start_time, 108) AS start_time,
                   CONVERT(VARCHAR(5), b.end_time, 108) AS end_time,
                   b.duration, b.final_price, b.status
            FROM dbo.[booking] b
            JOIN dbo.[court] c ON b.court_id = c.court_id
            JOIN dbo.sport s ON c.sport_id = s.sport_id
            WHERE b.member_id = @member_id
            ORDER BY b.play_date DESC, b.start_time DESC
        `),
        pool.request().query(`
            SELECT tp.program_id, tp.title, tp.price, tp.capacity,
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
            JOIN dbo.sport s ON tp.sport_id = s.sport_id
            WHERE tp.status IN ('active', 'upcoming')
            ORDER BY tp.program_id DESC
        `),
        pool.request().input('member_id', sql.Int, memberId).query(`
            SELECT program_id FROM dbo.[program_enrollment] WHERE member_id = @member_id
        `),
        pool.request().query(`
            SELECT c.user_id AS coach_id,
                   u.first_name + ' ' + u.last_name AS name,
                   ISNULL(s.name, 'General') AS sport_name,
                   ISNULL((SELECT TOP 1 tp.title FROM dbo.[training_program] tp
                           WHERE tp.coach_id = c.user_id ORDER BY tp.program_id DESC), N'ClubHub Coaching') AS program_name
            FROM dbo.[coach] c
            JOIN dbo.[user] u ON c.user_id = u.user_id
            LEFT JOIN dbo.sport s ON c.sport_id = s.sport_id
            WHERE c.is_accepted = 1
            ORDER BY u.first_name ASC
        `),
        pool.request().input('member_id', sql.Int, memberId).query(`
            -- Older deployments store one rating per member/coach pair without a
            -- surrogate rating_id. coach_id is the stable identifier for this
            -- member's unique rating row.
            SELECT cr.coach_id AS rating_id, cr.coach_id, u.first_name + ' ' + u.last_name AS coach_name,
                   cr.score, cr.comment, CONVERT(VARCHAR(10), cr.created_at, 23) AS rating_date
            FROM dbo.[coach_rating] cr
            JOIN dbo.[user] u ON cr.coach_id = u.user_id
            WHERE cr.member_id = @member_id
            ORDER BY cr.created_at DESC
        `),
        pool.request().input('user_id', sql.Int, memberId).query(`
            SELECT transaction_id, amount, type, description, description_ar,
                   CONVERT(VARCHAR(10), created_at, 23) AS tx_date
            FROM dbo.wallet_transaction
            WHERE user_id = @user_id
            ORDER BY created_at DESC, transaction_id DESC
        `),
        pool.request().input('user_id', sql.Int, memberId).query(`
            SELECT n.notification_id, n.message, n.type, un.is_read,
                   CONVERT(VARCHAR(19), n.sent_at, 126) AS sent_at
            FROM dbo.[user_notification] un
            JOIN dbo.[notification] n ON un.notification_id = n.notification_id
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
        refundAmount: b.status === 'cancelled' ? parseFloat(b.final_price) : 0,
        status: b.status,
    }));

    // 6. Training programs + enrollments + next session
    const trainingPrograms = programsRes.recordset.map((p) => ({
        id: p.program_id,
        name: p.title,
        coachId: p.coach_id,
        coachName: p.coach_name,
        sportName: p.sport_name,
        nextSession: p.next_session || `${p.start_date}T17:00:00`,
        price: parseFloat(p.price),
        capacity: p.capacity,
        enrolled: p.enrolled_count || 0,
    }));

    const enrolledPrograms = enrolledRes.recordset.map((r) => r.program_id);

    // 7. Rateable coaches (accepted coaches) + member's submitted ratings
    const rateableCoaches = coachesRes.recordset.map((c) => ({
        id: c.coach_id,
        name: c.name,
        sportName: c.sport_name,
        programName: c.program_name,
    }));

    const ratings = ratingsRes.recordset.map((r) => ({
        id: r.rating_id,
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
 * 2. Get available start times for a court on a specific date & duration
 */
export async function getMemberAvailableSlotsFromDb({ courtId, playDate, durationHours = 1 }) {
    const pool = await getDbPool();
    if (!pool) throw new Error('Database connection not available.');

    const durationMins = durationHours * 60;

    // Query existing busy blocks (bookings, maintenance, training sessions, matches, active holds)
    const [bookingsRes, maintRes, sessionRes, matchesRes, holdRes] = await Promise.all([
        pool.request()
            .input('court_id', sql.Int, courtId)
            .input('play_date', sql.Date, playDate)
            .query(`
                SELECT CONVERT(VARCHAR(5), start_time, 108) AS start_time, CONVERT(VARCHAR(5), end_time, 108) AS end_time
                FROM dbo.[booking]
                WHERE court_id = @court_id AND play_date = @play_date AND status = 'confirmed'
            `),
        pool.request()
            .input('court_id', sql.Int, courtId)
            .input('play_date', sql.Date, playDate)
            .query(`
                SELECT
                    DATEDIFF(MINUTE, CAST(@play_date AS DATETIME2),
                        CASE WHEN start_date < CAST(@play_date AS DATETIME2)
                             THEN CAST(@play_date AS DATETIME2) ELSE start_date END) AS start_minute,
                    DATEDIFF(MINUTE, CAST(@play_date AS DATETIME2),
                        CASE WHEN end_date > DATEADD(DAY, 1, CAST(@play_date AS DATETIME2))
                             THEN DATEADD(DAY, 1, CAST(@play_date AS DATETIME2)) ELSE end_date END) AS end_minute
                FROM dbo.[court_maintenance]
                WHERE court_id = @court_id
                  AND status IN ('scheduled', 'in_progress')
                  AND CAST(start_date AS DATE) <= @play_date
                  AND CAST(end_date AS DATE) >= @play_date
            `),
        pool.request()
            .input('court_id', sql.Int, courtId)
            .input('play_date', sql.Date, playDate)
            .query(`
                SELECT CONVERT(VARCHAR(5), start_time, 108) AS start_time, CONVERT(VARCHAR(5), end_time, 108) AS end_time
                FROM dbo.[training_session]
                WHERE court_id = @court_id AND session_date = @play_date AND status = 'scheduled'
            `),
        pool.request()
            .input('court_id', sql.Int, courtId)
            .input('play_date', sql.Date, playDate)
            .query(`
                SELECT CONVERT(VARCHAR(5), start_time, 108) AS start_time, CONVERT(VARCHAR(5), end_time, 108) AS end_time
                FROM dbo.[match]
                WHERE court_id = @court_id AND match_date = @play_date AND status IN ('scheduled', 'in_progress')
            `),
        pool.request()
            .input('court_id', sql.Int, courtId)
            .input('play_date', sql.Date, playDate)
            .query(`
                SELECT CONVERT(VARCHAR(5), start_time, 108) AS start_time, CONVERT(VARCHAR(5), end_time, 108) AS end_time
                FROM dbo.[slot_hold]
                WHERE court_id = @court_id AND play_date = @play_date AND status = 'Active' AND expires_at > SYSDATETIME()
            `),
    ]);

    const toMins = (hhmm) => {
        const [h, m] = hhmm.split(':').map(Number);
        return h * 60 + m;
    };

    const busyIntervals = [];
    for (const r of [...bookingsRes.recordset, ...sessionRes.recordset, ...matchesRes.recordset, ...holdRes.recordset]) {
        const s = toMins(r.start_time);
        const e = r.end_time === '23:59' ? 1440 : toMins(r.end_time);
        busyIntervals.push([s, e]);
    }

    for (const m of maintRes.recordset) {
        busyIntervals.push([m.start_minute, m.end_minute]);
    }

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const nowMins = now.getHours() * 60 + now.getMinutes();

    const availableSlots = [];
    for (let hour = 8; hour <= 24 - durationHours; hour++) {
        const startMins = hour * 60;
        const endMins = startMins + durationMins;

        if (playDate === todayStr && startMins <= nowMins) continue;
        if (playDate < todayStr) continue;

        const overlaps = busyIntervals.some(([bs, be]) => startMins < be && endMins > bs);
        if (!overlaps) {
            availableSlots.push(`${String(hour).padStart(2, '0')}:00`);
        }
    }

    return availableSlots;
}

/**
 * 3. Book a court for member (race-condition-safe via sp_hold_slot + sp_confirm_hold)
 *    & log transaction + notification
 */
export async function bookMemberCourtInDb({ memberId, courtId, playDate, startTime, duration = 60 }) {
    const [sh, sm] = String(startTime).split(':').map(Number);
    const totalEndMins = sh * 60 + (sm || 0) + duration;
    const endHour = Math.floor(totalEndMins / 60);
    const endMin = totalEndMins % 60;
    const endTime = totalEndMins >= 1440 ? '23:59:59' : `${String(endHour).padStart(2, '0')}:${String(endMin).padStart(2, '0')}`;

    const hold = await holdSlotInDb({
        userId: memberId,
        courtId,
        playDate,
        startTime,
        endTime,
        holdSeconds: 60,
    });

    let booking;
    try {
        booking = await confirmHoldInDb({
            holdId: hold.hold_id,
            userId: memberId,
        });
    } catch (err) {
        await releaseHoldInDb({ holdId: hold.hold_id, userId: memberId }).catch(() => {});
        throw err;
    }

    const pool = await getDbPool();
    if (pool && booking) {
        await logWalletTransaction(pool, {
            userId: memberId,
            amount: parseFloat(booking.final_price),
            type: 'booking_fee',
            description: `${booking.court_name} (${playDate} ${startTime})`,
            descriptionAr: `حجز ${booking.court_name} (${playDate} ${startTime})`,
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
 * 4. Cancel a booking for member & log refund transaction + notification
 */
export async function cancelMemberBookingInDb({ memberId, bookingId }) {
    const result = await cancelBookingInDb({ bookingId, userId: memberId });

    const pool = await getDbPool();
    if (pool && result) {
        const refunded = parseFloat(result.refunded_amount || 0);
        await logWalletTransaction(pool, {
            userId: memberId,
            amount: refunded,
            type: 'booking_refund',
            description: `Booking #${bookingId} cancellation refund`,
            descriptionAr: `استرداد إلغاء الحجز #${bookingId}`,
        });
        await createMemberNotification(
            pool,
            memberId,
            `Booking #${bookingId} cancelled. EGP ${refunded.toFixed(2)} refunded to your wallet.`,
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
        descriptionAr: 'شحن المحفظة',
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
                descriptionAr: plan.name,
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
                descriptionAr: `تدريب: ${title}`,
            });
            if (program?.coach_id) {
                await logWalletTransaction(pool, {
                    userId: program.coach_id,
                    amount: price,
                    type: 'earning',
                    description: `Enrollment: ${title}`,
                    descriptionAr: `اشتراك متدرب: ${title}`,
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

    await pool.request()
        .input('member_id', sql.Int, memberId)
        .input('coach_id', sql.Int, coachId)
        .input('score', sql.Int, score)
        .input('comment', sql.NVarChar(500), comment.trim())
        .query(`
            MERGE INTO dbo.coach_rating AS target
            USING (VALUES (@member_id, @coach_id)) AS source (member_id, coach_id)
            ON target.member_id = source.member_id AND target.coach_id = source.coach_id
            WHEN MATCHED THEN
                UPDATE SET score = @score, comment = @comment, created_at = SYSUTCDATETIME()
            WHEN NOT MATCHED THEN
                INSERT (member_id, coach_id, score, comment, created_at)
                VALUES (@member_id, @coach_id, @score, @comment, SYSUTCDATETIME());
        `);

    return { success: true };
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

import { getDbPool, sql } from '../config/db.js';

/**
 * ============================================================================
 * DATA ACCESS LAYER: Coach Dashboard
 * ============================================================================
 * Handles all database operations for the Coach Dashboard:
 * - Profile and weekly availability
 * - Training programs and sessions
 * - Member trainees & enrollments
 * - Coach ratings and reviews
 * - Wallet balance, earnings, and withdrawal transactions
 * - Notifications
 * - Session attendance & trainee ratings
 * ============================================================================
 */

/**
 * 1. Get Coach Profile & Aggregate Statistics
 */
export async function getCoachProfileFromDb(coachId) {
    const pool = await getDbPool();
    if (!pool) return null;

    // Get coach profile details
    const profileRes = await pool.request()
        .input('coach_id', sql.Int, coachId)
        .query(`
            SELECT 
                u.user_id,
                u.user_name,
                u.first_name,
                u.last_name,
                u.email,
                u.phone,
                u.wallet_balance,
                c.bio,
                c.sport_id,
                c.is_accepted,
                c.availability_days,
                c.availability_start_time,
                c.availability_end_time,
                s.name AS sport_name
            FROM dbo.[user] u
            JOIN dbo.coach c ON u.user_id = c.user_id
            LEFT JOIN dbo.sport s ON c.sport_id = s.sport_id
            WHERE u.user_id = @coach_id;
        `);

    const row = profileRes.recordset[0];
    if (!row) return null;

    // Aggregate stats: total trainees enrolled across coach's programs
    const traineesCountRes = await pool.request()
        .input('coach_id', sql.Int, coachId)
        .query(`
            SELECT COUNT(DISTINCT pe.member_id) AS total_trainees
            FROM dbo.program_enrollment pe
            JOIN dbo.training_program tp ON pe.program_id = tp.program_id
            WHERE tp.coach_id = @coach_id;
        `);

    // Aggregate stats: coach ratings
    const ratingsRes = await pool.request()
        .input('coach_id', sql.Int, coachId)
        .query(`
            SELECT 
                ISNULL(AVG(CAST(score AS FLOAT)), 0.0) AS average_rating,
                COUNT(*) AS rating_count
            FROM dbo.coach_rating
            WHERE coach_id = @coach_id;
        `);

    // Aggregate stats: total earnings from wallet transactions
    const earningsRes = await pool.request()
        .input('coach_id', sql.Int, coachId)
        .query(`
            SELECT ISNULL(SUM(amount), 0.00) AS total_earnings
            FROM dbo.wallet_transaction
            WHERE user_id = @coach_id AND type = 'earning' AND status = 'completed';
        `);

    const availabilityDays = row.availability_days
        ? row.availability_days.split(',').map((d) => d.trim()).filter(Boolean)
        : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'];

    return {
        id: `coach-${row.user_id}`,
        userId: row.user_id,
        firstName: row.first_name,
        lastName: row.last_name,
        username: row.user_name,
        email: row.email,
        phone: row.phone,
        bio: row.bio || 'Certified coach at ClubHub.',
        sport: row.sport_name || 'Tennis',
        sportId: row.sport_id,
        isAccepted: row.is_accepted,
        availability: {
            days: availabilityDays,
            startTime: row.availability_start_time ? String(row.availability_start_time).slice(0, 5) : '09:00',
            endTime: row.availability_end_time ? String(row.availability_end_time).slice(0, 5) : '17:00',
        },
        walletBalance: parseFloat(row.wallet_balance || 0),
        totalEarnings: parseFloat(earningsRes.recordset[0]?.total_earnings || 0),
        totalTrainees: traineesCountRes.recordset[0]?.total_trainees || 0,
        averageRating: Math.round((ratingsRes.recordset[0]?.average_rating || 0) * 10) / 10,
        ratingCount: ratingsRes.recordset[0]?.rating_count || 0,
    };
}

/**
 * 2. Update Coach Profile (Bio & Availability)
 */
export async function updateCoachProfileInDb(coachId, { bio, days, startTime, endTime }) {
    const pool = await getDbPool();
    if (!pool) return null;

    const daysStr = Array.isArray(days) ? days.join(',') : (days || '');

    await pool.request()
        .input('coach_id', sql.Int, coachId)
        .input('bio', sql.NVarChar(500), bio || null)
        .input('availability_days', sql.NVarChar(200), daysStr)
        .input('availability_start_time', sql.VarChar(10), startTime || '09:00')
        .input('availability_end_time', sql.VarChar(10), endTime || '17:00')
        .query(`
            UPDATE dbo.coach
            SET 
                bio = @bio,
                availability_days = @availability_days,
                availability_start_time = @availability_start_time,
                availability_end_time = @availability_end_time
            WHERE user_id = @coach_id;
        `);

    return getCoachProfileFromDb(coachId);
}

/**
 * 3. Get Coach Programs (with Sessions, Enrolled Counts & Saved Attendance)
 */
export async function getCoachProgramsFromDb(coachId) {
    const pool = await getDbPool();
    if (!pool) return [];

    // Fetch all programs for this coach
    const programsRes = await pool.request()
        .input('coach_id', sql.Int, coachId)
        .query(`
            SELECT 
                tp.program_id,
                tp.title,
                tp.price,
                tp.capacity,
                tp.start_date,
                tp.end_date,
                tp.status,
                s.name AS sport_name,
                (SELECT COUNT(*) FROM dbo.program_enrollment pe WHERE pe.program_id = tp.program_id) AS enrolled_count
            FROM dbo.training_program tp
            JOIN dbo.sport s ON tp.sport_id = s.sport_id
            WHERE tp.coach_id = @coach_id
            ORDER BY tp.program_id DESC;
        `);

    const programs = programsRes.recordset;
    if (programs.length === 0) return [];

    // Fetch all sessions for these programs
    const programIds = programs.map((p) => p.program_id);
    const sessionsRes = await pool.request().query(`
        SELECT 
            ts.program_id,
            ts.session_number,
            ts.court_id,
            CONVERT(VARCHAR(10), ts.session_date, 23) AS session_date,
            CONVERT(VARCHAR(5), ts.start_time) AS start_time,
            CONVERT(VARCHAR(5), ts.end_time) AS end_time,
            ts.status,
            c.name AS court_name
        FROM dbo.training_session ts
        JOIN dbo.court c ON ts.court_id = c.court_id
        WHERE ts.program_id IN (${programIds.join(',')})
        ORDER BY ts.program_id, ts.session_number;
    `);

    // Fetch saved attendance for these sessions from database
    let attendanceByProgSession = {};
    try {
        const attRes = await pool.request().query(`
            SELECT program_id, session_number, member_id, present, rating
            FROM dbo.session_attendance
            WHERE program_id IN (${programIds.join(',')});
        `);
        for (const a of attRes.recordset) {
            const key = `prog-${a.program_id}-${a.session_number}`;
            if (!attendanceByProgSession[key]) attendanceByProgSession[key] = { _confirmed: true };
            attendanceByProgSession[key][`m-${a.member_id}`] = {
                present: Boolean(a.present),
                rating: a.rating,
            };
        }
    } catch (err) {
        console.warn('Session attendance read note:', err.message);
    }

    const sessionsByProg = {};
    for (const sess of sessionsRes.recordset) {
        if (!sessionsByProg[sess.program_id]) {
            sessionsByProg[sess.program_id] = [];
        }
        sessionsByProg[sess.program_id].push({
            sessionNumber: sess.session_number,
            courtId: sess.court_id,
            court: sess.court_name,
            date: sess.session_date,
            startTime: sess.start_time,
            endTime: sess.end_time,
            status: sess.status,
        });
    }

    return programs.map((p) => {
        const progSessions = sessionsByProg[p.program_id] || [];
        const firstCourt = progSessions[0]?.court || 'Center Court (Clay)';
        return {
            id: `prog-${p.program_id}`,
            rawId: p.program_id,
            title: p.title,
            sport: p.sport_name,
            price: parseFloat(p.price),
            capacity: p.capacity,
            enrolled: p.enrolled_count,
            startDate: p.start_date ? new Date(p.start_date).toISOString().slice(0, 10) : '',
            endDate: p.end_date ? new Date(p.end_date).toISOString().slice(0, 10) : '',
            status: p.status,
            court: firstCourt,
            sessions: progSessions,
            attendance: attendanceByProgSession,
        };
    });
}

/**
 * 4. Helper: Check Court Availability
 * Verifies:
 * - Court is NOT closed or deactivated for maintenance
 * - Court does NOT have scheduled maintenance during slot
 * - Court is NOT already booked by a club member during slot
 * - Court does NOT have another active training session during slot
 */
export async function checkCourtAvailabilityInDb({ courtId, sessionDate, startTime, endTime, excludeProgramId = null, excludeSessionNumber = null }) {
    const pool = await getDbPool();
    if (!pool) return { available: true };

    // 1. Verify court exists and status is available
    const courtRes = await pool.request()
        .input('court_id', sql.Int, courtId)
        .query(`SELECT court_id, name, status, sport_id FROM dbo.court WHERE court_id = @court_id`);

    const court = courtRes.recordset[0];
    if (!court) {
        const err = new Error('Court was not found.');
        err.code = 'COURT_NOT_FOUND';
        throw err;
    }

    if (court.status === 'closed') {
        const err = new Error(`Court "${court.name}" is closed and cannot be booked.`);
        err.code = 'COURT_CLOSED';
        throw err;
    }

    if (court.status === 'maintenance') {
        const err = new Error(`Court "${court.name}" is deactivated for maintenance.`);
        err.code = 'COURT_UNDER_MAINTENANCE';
        throw err;
    }

    // 2. Check conflict with scheduled maintenance blocks
    const maintRes = await pool.request()
        .input('court_id', sql.Int, courtId)
        .input('session_date', sql.Date, sessionDate)
        .input('start_time', sql.VarChar(10), startTime)
        .input('end_time', sql.VarChar(10), endTime)
        .query(`
            DECLARE @start_datetime DATETIME2 = CAST(CONCAT(@session_date, ' ', @start_time) AS DATETIME2);
            DECLARE @end_datetime DATETIME2 = CAST(CONCAT(@session_date, ' ', @end_time) AS DATETIME2);

            SELECT maintenance_id, reason, start_date, end_date
            FROM dbo.court_maintenance
            WHERE court_id = @court_id
              AND status IN ('scheduled', 'in_progress')
              AND NOT (end_date <= @start_datetime OR start_date >= @end_datetime);
        `);

    if (maintRes.recordset.length > 0) {
        const reason = maintRes.recordset[0].reason || 'Scheduled maintenance';
        const err = new Error(`Court "${court.name}" is under maintenance during this time: ${reason}.`);
        err.code = 'COURT_UNDER_MAINTENANCE';
        throw err;
    }

    // 3. Check conflict with confirmed member bookings
    const bookingRes = await pool.request()
        .input('court_id', sql.Int, courtId)
        .input('session_date', sql.Date, sessionDate)
        .input('start_time', sql.VarChar(10), startTime)
        .input('end_time', sql.VarChar(10), endTime)
        .query(`
            SELECT booking_id, start_time, end_time
            FROM dbo.booking
            WHERE court_id = @court_id
              AND play_date = @session_date
              AND status = 'confirmed'
              AND (
                  CAST(@start_time AS TIME) < end_time AND CAST(@end_time AS TIME) > start_time
              );
        `);

    if (bookingRes.recordset.length > 0) {
        const err = new Error(`Court "${court.name}" is already booked by a club member during this time slot.`);
        err.code = 'COURT_ALREADY_BOOKED';
        throw err;
    }

    // 4. Check conflict with scheduled tournament matches
    const matchRes = await pool.request()
        .input('court_id', sql.Int, courtId)
        .input('session_date', sql.Date, sessionDate)
        .input('start_time', sql.VarChar(10), startTime)
        .input('end_time', sql.VarChar(10), endTime)
        .query(`
            SELECT match_id
            FROM dbo.[match]
            WHERE court_id = @court_id
              AND match_date = @session_date
              AND status IN ('scheduled', 'in_progress')
              AND CAST(@start_time AS TIME) < end_time
              AND CAST(@end_time AS TIME) > start_time;
        `);

    if (matchRes.recordset.length > 0) {
        const err = new Error(`Court "${court.name}" has a tournament match scheduled during this time.`);
        err.code = 'COURT_MATCH_OVERLAP';
        throw err;
    }

    // 5. Check conflict with other scheduled training sessions
    const sessionRes = await pool.request()
        .input('court_id', sql.Int, courtId)
        .input('session_date', sql.Date, sessionDate)
        .input('start_time', sql.VarChar(10), startTime)
        .input('end_time', sql.VarChar(10), endTime)
        .input('exclude_program_id', sql.Int, excludeProgramId || 0)
        .input('exclude_session_number', sql.Int, excludeSessionNumber || 0)
        .query(`
            SELECT ts.program_id, ts.session_number, tp.title AS program_title
            FROM dbo.training_session ts
            JOIN dbo.training_program tp ON ts.program_id = tp.program_id
            WHERE ts.court_id = @court_id
              AND ts.session_date = @session_date
              AND ts.status = 'scheduled'
              AND NOT (ts.program_id = @exclude_program_id AND ts.session_number = @exclude_session_number)
              AND (
                  CAST(@start_time AS TIME) < ts.end_time AND CAST(@end_time AS TIME) > ts.start_time
              );
        `);

    if (sessionRes.recordset.length > 0) {
        const otherTitle = sessionRes.recordset[0].program_title;
        const err = new Error(`Court "${court.name}" already has another session scheduled for "${otherTitle}" at this time.`);
        err.code = 'COURT_SESSION_OVERLAP';
        throw err;
    }

    return { available: true, court };
}

/**
 * 5. Get Courts for Coach Sport with Availability Check
 */
export async function getAvailableCourtsForCoachFromDb(coachId, { date, startTime, endTime }) {
    const pool = await getDbPool();
    if (!pool) return [];

    // Get coach sport
    const sportRes = await pool.request()
        .input('coach_id', sql.Int, coachId)
        .query(`SELECT sport_id FROM dbo.coach WHERE user_id = @coach_id`);

    const sportId = sportRes.recordset[0]?.sport_id || 3;

    const courtsRes = await pool.request()
        .input('sport_id', sql.Int, sportId)
        .query(`SELECT court_id, name, status, price_per_hour FROM dbo.court WHERE sport_id = @sport_id ORDER BY court_id`);

    const courts = courtsRes.recordset;
    if (!date || !startTime || !endTime) {
        return courts.map((c) => ({
            id: c.court_id,
            name: c.name,
            status: c.status,
            available: c.status === 'available',
        }));
    }

    const result = [];
    for (const c of courts) {
        try {
            await checkCourtAvailabilityInDb({
                courtId: c.court_id,
                sessionDate: date,
                startTime,
                endTime,
            });
            result.push({ id: c.court_id, name: c.name, status: c.status, available: true });
        } catch (err) {
            result.push({ id: c.court_id, name: c.name, status: c.status, available: false, reason: err.message, code: err.code });
        }
    }
    return result;
}

/**
 * 6. Create a Training Program
 */
export async function createTrainingProgramInDb(coachId, { title, sportId, courtId, price, capacity, startDate, endDate, status = 'pending', courtName = '' }) {
    const pool = await getDbPool();
    if (!pool) return null;

    // Resolve sportId if not passed
    let resolvedSportId = sportId;
    if (!resolvedSportId) {
        const coachSportRes = await pool.request()
            .input('coach_id', sql.Int, coachId)
            .query(`SELECT sport_id FROM dbo.coach WHERE user_id = @coach_id`);
        resolvedSportId = coachSportRes.recordset[0]?.sport_id || 3;
    }

    // Resolve courtId if not passed
    let resolvedCourtId = courtId;
    if (!resolvedCourtId && courtName) {
        const courtRes = await pool.request()
            .input('court_name', sql.NVarChar(100), courtName)
            .query(`SELECT court_id FROM dbo.court WHERE name = @court_name`);
        resolvedCourtId = courtRes.recordset[0]?.court_id;
    }
    if (!resolvedCourtId) {
        const courtRes = await pool.request()
            .input('sport_id', sql.Int, resolvedSportId)
            .query(`SELECT TOP 1 court_id FROM dbo.court WHERE sport_id = @sport_id ORDER BY court_id`);
        resolvedCourtId = courtRes.recordset[0]?.court_id || 4;
    }

    const insertRes = await pool.request()
        .input('coach_id', sql.Int, coachId)
        .input('sport_id', sql.Int, resolvedSportId)
        .input('title', sql.NVarChar(150), title.trim())
        .input('price', sql.Decimal(10, 2), price)
        .input('capacity', sql.Int, capacity)
        .input('start_date', sql.Date, startDate)
        .input('end_date', sql.Date, endDate)
        .input('status', sql.VarChar(20), status)
        .query(`
            INSERT INTO dbo.training_program (coach_id, sport_id, title, price, capacity, start_date, end_date, status)
            VALUES (@coach_id, @sport_id, @title, @price, @capacity, @start_date, @end_date, @status);
            SELECT SCOPE_IDENTITY() AS program_id;
        `);

    const newProgId = insertRes.recordset[0].program_id;

    // Add notification for coach
    await pool.request()
        .input('msg', sql.NVarChar(500), `Your program "${title.trim()}" has been submitted for admin approval.`)
        .input('type', sql.VarChar(50), 'program')
        .input('user_id', sql.Int, coachId)
        .query(`
            INSERT INTO dbo.notification (message, type, sent_at)
            VALUES (@msg, @type, SYSUTCDATETIME());
            DECLARE @nid INT = SCOPE_IDENTITY();
            INSERT INTO dbo.user_notification (notification_id, user_id, is_read)
            VALUES (@nid, @user_id, 0);
        `);

    return {
        id: `prog-${newProgId}`,
        rawId: newProgId,
        title: title.trim(),
        price: Number(price),
        capacity: Number(capacity),
        enrolled: 0,
        startDate,
        endDate,
        status,
        court: courtName || 'Center Court (Clay)',
        courtId: resolvedCourtId,
        sessions: [],
    };
}

/**
 * 7. Add a Session to a Program (Books Court & Checks Availability)
 */
export async function addProgramSessionInDb(coachId, programId, { sessionNumber, courtId, courtName, date, startTime, endTime }) {
    const pool = await getDbPool();
    if (!pool) return null;

    // Verify program belongs to coach
    const progRes = await pool.request()
        .input('program_id', sql.Int, programId)
        .input('coach_id', sql.Int, coachId)
        .query(`SELECT program_id, sport_id, title FROM dbo.training_program WHERE program_id = @program_id AND coach_id = @coach_id`);

    if (progRes.recordset.length === 0) {
        const err = new Error('PROGRAM_NOT_FOUND');
        err.code = 'PROGRAM_NOT_FOUND';
        throw err;
    }
    const prog = progRes.recordset[0];

    // Determine courtId
    let resolvedCourtId = courtId;
    if (!resolvedCourtId && courtName) {
        const cRes = await pool.request().input('name', sql.NVarChar(100), courtName).query(`SELECT court_id, name FROM dbo.court WHERE name = @name`);
        resolvedCourtId = cRes.recordset[0]?.court_id;
    }
    if (!resolvedCourtId) {
        const cRes = await pool.request().input('sport_id', sql.Int, prog.sport_id).query(`SELECT TOP 1 court_id FROM dbo.court WHERE sport_id = @sport_id ORDER BY court_id`);
        resolvedCourtId = cRes.recordset[0]?.court_id || 4;
    }

    // Determine sessionNumber if not given
    let resolvedNum = sessionNumber;
    if (!resolvedNum) {
        const maxNumRes = await pool.request().input('program_id', sql.Int, programId).query(`SELECT ISNULL(MAX(session_number), 0) + 1 AS next_num FROM dbo.training_session WHERE program_id = @program_id`);
        resolvedNum = maxNumRes.recordset[0].next_num;
    }

    // STRICT COURT AVAILABILITY CHECK & BOOKING
    const availabilityCheck = await checkCourtAvailabilityInDb({
        courtId: resolvedCourtId,
        sessionDate: date,
        startTime,
        endTime,
    });

    // Book court by inserting training session
    await pool.request()
        .input('program_id', sql.Int, programId)
        .input('session_number', sql.Int, resolvedNum)
        .input('court_id', sql.Int, resolvedCourtId)
        .input('session_date', sql.Date, date)
        .input('start_time', sql.VarChar(10), startTime)
        .input('end_time', sql.VarChar(10), endTime)
        .query(`
            INSERT INTO dbo.training_session (program_id, session_number, court_id, session_date, start_time, end_time, status)
            VALUES (@program_id, @session_number, @court_id, @session_date, @start_time, @end_time, 'scheduled');
        `);

    return {
        sessionNumber: resolvedNum,
        courtId: resolvedCourtId,
        court: availabilityCheck.court?.name || courtName || 'Court A',
        date,
        startTime,
        endTime,
        status: 'scheduled',
    };
}

/**
 * 8. Reschedule a Session (Checks Court Availability)
 */
export async function updateProgramSessionInDb(coachId, programId, sessionNumber, { courtId, courtName, date, startTime, endTime }) {
    const pool = await getDbPool();
    if (!pool) return null;

    // Get existing session court
    const sessRes = await pool.request()
        .input('program_id', sql.Int, programId)
        .input('session_number', sql.Int, sessionNumber)
        .query(`SELECT court_id FROM dbo.training_session WHERE program_id = @program_id AND session_number = @session_number`);

    let targetCourtId = courtId;
    if (!targetCourtId && courtName) {
        const cRes = await pool.request().input('name', sql.NVarChar(100), courtName).query(`SELECT court_id, name FROM dbo.court WHERE name = @name`);
        targetCourtId = cRes.recordset[0]?.court_id;
    }
    if (!targetCourtId) {
        targetCourtId = sessRes.recordset[0]?.court_id || 4;
    }

    // STRICT COURT AVAILABILITY CHECK
    await checkCourtAvailabilityInDb({
        courtId: targetCourtId,
        sessionDate: date,
        startTime,
        endTime,
        excludeProgramId: programId,
        excludeSessionNumber: sessionNumber,
    });

    await pool.request()
        .input('program_id', sql.Int, programId)
        .input('session_number', sql.Int, sessionNumber)
        .input('court_id', sql.Int, targetCourtId)
        .input('session_date', sql.Date, date)
        .input('start_time', sql.VarChar(10), startTime)
        .input('end_time', sql.VarChar(10), endTime)
        .query(`
            UPDATE dbo.training_session
            SET 
                court_id = @court_id,
                session_date = @session_date,
                start_time = @start_time,
                end_time = @end_time,
                status = 'scheduled'
            WHERE program_id = @program_id AND session_number = @session_number;
        `);

        const courtNameRes = await pool.request()
        .input('court_id', sql.Int, targetCourtId)
        .query(`SELECT name FROM dbo.court WHERE court_id = @court_id`);
    const resolvedCourtName = courtNameRes.recordset[0]?.name || courtName || 'Court A';

    return { sessionNumber, courtId: targetCourtId, court: resolvedCourtName, date, startTime, endTime, status: 'scheduled' };
}

/**
 * 7. Cancel a Session
 */
export async function cancelProgramSessionInDb(coachId, programId, sessionNumber) {
    const pool = await getDbPool();
    if (!pool) return null;

    await pool.request()
        .input('program_id', sql.Int, programId)
        .input('session_number', sql.Int, sessionNumber)
        .query(`
            UPDATE dbo.training_session
            SET status = 'cancelled'
            WHERE program_id = @program_id AND session_number = @session_number;
        `);

    return { success: true };
}

/**
 * 8. Cancel a Training Program
 */
export async function cancelTrainingProgramInDb(coachId, programId) {
    const pool = await getDbPool();
    if (!pool) return null;

    await pool.request()
        .input('program_id', sql.Int, programId)
        .input('coach_id', sql.Int, coachId)
        .query(`
            UPDATE dbo.training_program
            SET status = 'cancelled', cancelled_at = SYSUTCDATETIME()
            WHERE program_id = @program_id AND coach_id = @coach_id;
        `);

    return { success: true };
}

/**
 * 9. Approve a Training Program (Admin simulation / Quick approve)
 */
export async function approveTrainingProgramInDb(programId) {
    const pool = await getDbPool();
    if (!pool) return null;

    await pool.request()
        .input('program_id', sql.Int, programId)
        .query(`
            UPDATE dbo.training_program
            SET status = 'upcoming'
            WHERE program_id = @program_id;
        `);

    return { success: true };
}

/**
 * 10. Get Coach Trainees
 */
export async function getCoachTraineesFromDb(coachId) {
    const pool = await getDbPool();
    if (!pool) return [];

    const traineesRes = await pool.request()
        .input('coach_id', sql.Int, coachId)
        .query(`
            SELECT 
                u.user_id,
                u.first_name,
                u.last_name,
                u.email,
                tp.title AS program_title,
                CONVERT(VARCHAR(10), pe.enrollment_date, 23) AS enroll_date,
                pe.amount_paid
            FROM dbo.program_enrollment pe
            JOIN dbo.training_program tp ON pe.program_id = tp.program_id
            JOIN dbo.[user] u ON pe.member_id = u.user_id
            WHERE tp.coach_id = @coach_id
            ORDER BY pe.enrollment_date DESC;
        `);

    return traineesRes.recordset.map((t) => ({
        id: `m-${t.user_id}`,
        rawId: t.user_id,
        name: `${t.first_name} ${t.last_name}`.trim(),
        email: t.email,
        program: t.program_title,
        enrollDate: t.enroll_date,
        amountPaid: parseFloat(t.amount_paid),
    }));
}

/**
 * 11. Get Coach Ratings & Reviews
 */
export async function getCoachRatingsFromDb(coachId) {
    const pool = await getDbPool();
    if (!pool) return [];

    const ratingsRes = await pool.request()
        .input('coach_id', sql.Int, coachId)
        .query(`
            SELECT 
                cr.member_id,
                cr.score,
                cr.comment,
                CONVERT(VARCHAR(10), cr.created_at, 23) AS review_date,
                u.first_name,
                u.last_name,
                s.name AS sport_name
            FROM dbo.coach_rating cr
            JOIN dbo.[user] u ON cr.member_id = u.user_id
            JOIN dbo.coach c ON cr.coach_id = c.user_id
            JOIN dbo.sport s ON c.sport_id = s.sport_id
            WHERE cr.coach_id = @coach_id
            ORDER BY cr.created_at DESC;
        `);

    return ratingsRes.recordset.map((r) => ({
        id: `r-${r.member_id}-${coachId}`,
        member: `${r.first_name} ${r.last_name}`.trim(),
        score: r.score,
        comment: r.comment || '',
        date: r.review_date,
        program: `${r.sport_name} Training`,
    }));
}

/**
 * 12. Get Coach Wallet & Activity
 */
export async function getCoachWalletDataFromDb(coachId) {
    const pool = await getDbPool();
    if (!pool) return { balance: 0, totalEarnings: 0, activity: [] };

    // Get current balance
    const balRes = await pool.request()
        .input('user_id', sql.Int, coachId)
        .query(`SELECT wallet_balance FROM dbo.[user] WHERE user_id = @user_id`);
    const balance = parseFloat(balRes.recordset[0]?.wallet_balance || 0);

    // Get activity history
    const txRes = await pool.request()
        .input('user_id', sql.Int, coachId)
        .query(`
            SELECT 
                transaction_id,
                amount,
                type,
                status,
                description,
                description_ar,
                CONVERT(VARCHAR(10), created_at, 23) AS tx_date
            FROM dbo.wallet_transaction
            WHERE user_id = @user_id
            ORDER BY created_at DESC;
        `);

    const activity = txRes.recordset.map((tx) => ({
        id: `w-${tx.transaction_id}`,
        amount: parseFloat(tx.amount),
        date: tx.tx_date,
        status: tx.status,
        type: tx.type === 'earning' ? 'earning' : 'withdrawal',
        description: tx.description || 'Transaction',
        descriptionAr: tx.description_ar || 'معاملة مالية',
    }));

    const totalEarnings = activity
        .filter((item) => item.type === 'earning' && item.status === 'completed')
        .reduce((sum, item) => sum + item.amount, 0);

    return { balance, totalEarnings, activity };
}

/**
 * 13. Request Coach Withdrawal (Persists transaction & updates balance)
 */
export async function requestCoachWithdrawalInDb(coachId, amount) {
    if (amount <= 0) {
        const err = new Error('INVALID_AMOUNT');
        err.code = 'INVALID_AMOUNT';
        throw err;
    }

    const pool = await getDbPool();
    if (!pool) return null;

    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
        const userRes = await new sql.Request(transaction)
            .input('coach_id', sql.Int, coachId)
            .query(`SELECT wallet_balance FROM dbo.[user] WHERE user_id = @coach_id`);

        const currentBalance = parseFloat(userRes.recordset[0]?.wallet_balance || 0);
        if (currentBalance < amount) {
            const err = new Error('INSUFFICIENT_BALANCE');
            err.code = 'INSUFFICIENT_BALANCE';
            throw err;
        }

        // Deduct balance
        await new sql.Request(transaction)
            .input('coach_id', sql.Int, coachId)
            .input('amount', sql.Decimal(10, 2), amount)
            .query(`UPDATE dbo.[user] SET wallet_balance = wallet_balance - @amount WHERE user_id = @coach_id;`);

        // Insert withdrawal transaction
        const insTx = await new sql.Request(transaction)
            .input('user_id', sql.Int, coachId)
            .input('amount', sql.Decimal(10, 2), amount)
            .query(`
                INSERT INTO dbo.wallet_transaction (user_id, amount, type, status, description, description_ar)
                VALUES (@user_id, @amount, 'withdrawal', 'completed', N'Bank transfer withdrawal', N'طلب سحب بتحويل بنكي');
                SELECT SCOPE_IDENTITY() AS tx_id;
            `);

        await transaction.commit();

        return {
            id: `w-${insTx.recordset[0].tx_id}`,
            amount,
            date: new Date().toISOString().slice(0, 10),
            status: 'completed',
            type: 'withdrawal',
            description: 'Bank transfer withdrawal',
            descriptionAr: 'طلب سحب بتحويل بنكي',
            newBalance: currentBalance - amount,
        };
    } catch (err) {
        await transaction.rollback();
        throw err;
    }
}

/**
 * 14. Get Coach Notifications
 */
export async function getCoachNotificationsFromDb(coachId) {
    const pool = await getDbPool();
    if (!pool) return [];

    const notifsRes = await pool.request()
        .input('user_id', sql.Int, coachId)
        .query(`
            SELECT 
                n.notification_id,
                n.message,
                n.type,
                n.sent_at,
                un.is_read
            FROM dbo.user_notification un
            JOIN dbo.notification n ON un.notification_id = n.notification_id
            WHERE un.user_id = @user_id
            ORDER BY n.sent_at DESC;
        `);

    return notifsRes.recordset.map((n) => ({
        id: `n-${n.notification_id}`,
        rawId: n.notification_id,
        message: n.message,
        type: n.type,
        sentAt: new Date(n.sent_at).toISOString(),
        read: Boolean(n.is_read),
    }));
}

/**
 * 15. Mark Notifications Read
 */
export async function markCoachNotificationsReadInDb(coachId, notificationId = null) {
    const pool = await getDbPool();
    if (!pool) return { success: false };

    if (notificationId) {
        await pool.request()
            .input('user_id', sql.Int, coachId)
            .input('notification_id', sql.Int, notificationId)
            .query(`
                UPDATE dbo.user_notification
                SET is_read = 1, read_at = SYSUTCDATETIME()
                WHERE user_id = @user_id AND notification_id = @notification_id;
            `);
    } else {
        await pool.request()
            .input('user_id', sql.Int, coachId)
            .query(`
                UPDATE dbo.user_notification
                SET is_read = 1, read_at = SYSUTCDATETIME()
                WHERE user_id = @user_id;
            `);
    }

    return { success: true };
}

/**
 * 16. Save Session Attendance
 */
export async function saveSessionAttendanceInDb(coachId, programId, sessionNumber, records) {
    const pool = await getDbPool();
    if (!pool) return { success: false };

    // records: [{ memberId, present, rating }]
    for (const rec of records) {
        const rawMemberId = typeof rec.memberId === 'string' && rec.memberId.startsWith('m-')
            ? parseInt(rec.memberId.replace('m-', ''), 10)
            : parseInt(rec.memberId, 10);

        await pool.request()
            .input('program_id', sql.Int, programId)
            .input('session_number', sql.Int, sessionNumber)
            .input('member_id', sql.Int, rawMemberId)
            .input('present', sql.Bit, rec.present ? 1 : 0)
            .input('rating', sql.Int, rec.rating || null)
            .query(`
                MERGE INTO dbo.session_attendance AS target
                USING (VALUES (@program_id, @session_number, @member_id)) AS source (program_id, session_number, member_id)
                ON target.program_id = source.program_id AND target.session_number = source.session_number AND target.member_id = source.member_id
                WHEN MATCHED THEN
                    UPDATE SET present = @present, rating = @rating, confirmed_at = SYSUTCDATETIME()
                WHEN NOT MATCHED THEN
                    INSERT (program_id, session_number, member_id, present, rating, confirmed_at)
                    VALUES (@program_id, @session_number, @member_id, @present, @rating, SYSUTCDATETIME());
            `);
    }

    return { success: true };
}

/**
 * 17. Submit Coach Rating (persists in dbo.coach_rating)
 */
export async function submitCoachRatingInDb({ memberId, coachId, score, comment }) {
    if (score < 1 || score > 5) {
        const err = new Error('Rating score must be between 1 and 5.');
        err.code = 'INVALID_SCORE';
        throw err;
    }

    const pool = await getDbPool();
    if (!pool) return null;

    await pool.request()
        .input('member_id', sql.Int, memberId)
        .input('coach_id', sql.Int, coachId)
        .input('score', sql.Int, score)
        .input('comment', sql.NVarChar(500), comment || null)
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

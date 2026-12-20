import { getDbPool, sql } from '../src/config/db.js';
import { seedCoachRatings } from './seed_coach_ratings.js';

async function seedCoachData() {
    console.log('🚀 Seeding realistic data for Coach Dashboard...');
    const pool = await getDbPool();
    if (!pool) {
        console.error('❌ Could not connect to database.');
        process.exit(1);
    }

    try {
        // The schema is deployed by setup-db; this script only inserts demo dashboard data.
        // 1. Identify coaches
        const coachesRes = await pool.request().query(`
            SELECT u.user_id, u.user_name, u.first_name, u.last_name, c.sport_id, s.name as sport_name
            FROM dbo.[user] u
            JOIN dbo.coach c ON u.user_id = c.user_id
            JOIN dbo.sport s ON c.sport_id = s.sport_id
            WHERE u.user_type = 'coach' AND c.is_accepted = 1
        `);
        console.log(`Found ${coachesRes.recordset.length} accepted coaches.`);
        if (coachesRes.recordset.length === 0) {
            console.error('No coaches found in DB.');
            process.exit(1);
        }

        // Target coaches: 'coach' (user_id 7) or first coach
        const targetCoach = coachesRes.recordset.find(c => c.user_name === 'coach') || coachesRes.recordset[0];
        const coachId = targetCoach.user_id;
        const tennisSportId = targetCoach.sport_id;
        console.log(`🎯 Populating coach dashboard data for coach: ${targetCoach.user_name} (ID: ${coachId}, Sport: ${targetCoach.sport_name})`);

        // Update coach profile & availability
        await pool.request()
            .input('coach_id', sql.Int, coachId)
            .query(`
                UPDATE dbo.coach
                SET bio = N'Certified professional tennis coach with 8 years of club experience. Former national collegiate tournament finalist.',
                    availability_days = N'Sunday,Monday,Tuesday,Wednesday,Thursday',
                    availability_start_time = '09:00',
                    availability_end_time = '17:00'
                WHERE user_id = @coach_id;
            `);

        // 3. Seed realistic members
        console.log('2️⃣ Seeding realistic trainees/members...');
        const membersData = [
            { first_name: 'Omar', last_name: 'Khalil', email: 'omar@example.com', phone: '+201099000001', user_name: 'omar_k' },
            { first_name: 'Nour', last_name: 'Hassan', email: 'nour@example.com', phone: '+201099000002', user_name: 'nour_h' },
            { first_name: 'Youssef', last_name: 'Ali', email: 'youssef@example.com', phone: '+201099000003', user_name: 'youssef_a' },
            { first_name: 'Menna', last_name: 'Samir', email: 'menna@example.com', phone: '+201099000004', user_name: 'menna_s' },
            { first_name: 'Karim', last_name: 'Farouk', email: 'karim.f@example.com', phone: '+201099000005', user_name: 'karim_f' },
            { first_name: 'Layla', last_name: 'Ibrahim', email: 'layla@example.com', phone: '+201099000006', user_name: 'layla_i' },
            { first_name: 'Hana', last_name: 'Mostafa', email: 'hana@example.com', phone: '+201099000007', user_name: 'hana_m' },
            { first_name: 'Ziad', last_name: 'Fathy', email: 'ziad@example.com', phone: '+201099000008', user_name: 'ziad_f' },
            { first_name: 'Salma', last_name: 'Adel', email: 'salma@example.com', phone: '+201099000009', user_name: 'salma_a' },
            { first_name: 'Adam', last_name: 'Nabil', email: 'adam@example.com', phone: '+201099000010', user_name: 'adam_n' },
            { first_name: 'Farida', last_name: 'Hossam', email: 'farida@example.com', phone: '+201099000011', user_name: 'farida_h' },
            { first_name: 'Mariam', last_name: 'Ezz', email: 'mariam@example.com', phone: '+201099000012', user_name: 'mariam_e' },
            { first_name: 'Omar', last_name: 'Tarek', email: 'omar.tarek@example.com', phone: '+201099000013', user_name: 'omar_t' },
            { first_name: 'Lina', last_name: 'Sameh', email: 'lina@example.com', phone: '+201099000014', user_name: 'lina_s' },
            { first_name: 'Yara', last_name: 'Emad', email: 'yara@example.com', phone: '+201099000015', user_name: 'yara_e' },
            { first_name: 'Seif', last_name: 'Rami', email: 'seif@example.com', phone: '+201099000016', user_name: 'seif_r' },
            { first_name: 'Jana', last_name: 'Wael', email: 'jana@example.com', phone: '+201099000017', user_name: 'jana_w' },
        ];

        const memberUserIds = [];
        for (const m of membersData) {
            let uRes = await pool.request()
                .input('email', sql.VarChar(100), m.email)
                .query(`SELECT user_id FROM dbo.[user] WHERE email = @email`);
            
            let userId;
            if (uRes.recordset.length === 0) {
                const insRes = await pool.request()
                    .input('user_name', sql.VarChar(50), m.user_name)
                    .input('password_hash', sql.VarChar(255), '$2b$10$JG2N0UuxLBJGPk8SYlEJDucT1yIcd782W2ZIgmQ131rgRRe.5s83G')
                    .input('first_name', sql.NVarChar(50), m.first_name)
                    .input('last_name', sql.NVarChar(50), m.last_name)
                    .input('email', sql.VarChar(100), m.email)
                    .input('phone', sql.VarChar(25), m.phone)
                    .query(`
                        INSERT INTO dbo.[user] (user_name, password_hash, first_name, last_name, email, phone, user_type, wallet_balance)
                        VALUES (@user_name, @password_hash, @first_name, @last_name, @email, @phone, 'member', 500.00);
                        SELECT SCOPE_IDENTITY() as user_id;
                    `);
                userId = insRes.recordset[0].user_id;
                await pool.request().input('user_id', sql.Int, userId).query(`INSERT INTO dbo.[member] (user_id) VALUES (@user_id)`);
            } else {
                userId = uRes.recordset[0].user_id;
            }
            memberUserIds.push({ ...m, userId });
        }
        console.log(`✅ Ensured ${memberUserIds.length} members in DB.`);

        // 4. Tennis Courts
        const courtsRes = await pool.request()
            .query(`SELECT court_id, name FROM dbo.court WHERE sport_id = @sport_id ORDER BY court_id`);
        
        const court1Id = courtsRes.recordset[0]?.court_id || 4;
        const court2Id = courtsRes.recordset[1]?.court_id || 5;
        const court3Id = courtsRes.recordset[2]?.court_id || 6;

        // Clean previous coach dashboard test data if exists
        await pool.request().input('coach_id', sql.Int, coachId).query(`
            DELETE FROM dbo.wallet_transaction WHERE user_id = @coach_id;
            DELETE FROM dbo.user_notification WHERE user_id = @coach_id;
            DELETE FROM dbo.training_program WHERE coach_id = @coach_id;
        `);

        // 5. Seed Training Programs
        console.log('3️⃣ Seeding Training Programs and Sessions...');
        
        // Program 1: Tennis Beginner Course (Active)
        const prog1 = await pool.request()
            .input('coach_id', sql.Int, coachId)
            .input('title', sql.NVarChar(150), 'Tennis Beginner Course')
            .input('price', sql.Decimal(10,2), 150.00)
            .input('capacity', sql.Int, 10)
            .input('start_date', sql.Date, '2026-12-01')
            .input('end_date', sql.Date, '2026-12-31')
            .input('status', sql.VarChar(20), 'active')
            .query(`
                INSERT INTO dbo.training_program (coach_id, title, price, capacity, start_date, end_date, status)
                VALUES (@coach_id, @title, @price, @capacity, @start_date, @end_date, @status);
                SELECT SCOPE_IDENTITY() AS program_id;
            `);
        const p1Id = prog1.recordset[0].program_id;

        const p1Sessions = [
            { num: 1, date: '2026-12-02', start: '09:00', end: '10:30', status: 'scheduled' },
            { num: 2, date: '2026-12-05', start: '09:00', end: '10:30', status: 'scheduled' },
            { num: 3, date: '2026-12-09', start: '09:00', end: '10:30', status: 'scheduled' },
            { num: 4, date: '2026-12-12', start: '09:00', end: '10:30', status: 'scheduled' },
        ];
        for (const s of p1Sessions) {
            await pool.request()
                .input('program_id', sql.Int, p1Id)
                .input('session_number', sql.Int, s.num)
                .input('court_id', sql.Int, court1Id)
                .input('session_date', sql.Date, s.date)
                .input('start_time', sql.VarChar(10), s.start)
                .input('end_time', sql.VarChar(10), s.end)
                .input('status', sql.VarChar(20), s.status)
                .query(`
                    INSERT INTO dbo.training_session (program_id, session_number, court_id, session_date, start_time, end_time, status)
                    VALUES (@program_id, @session_number, @court_id, @session_date, @start_time, @end_time, @status);
                `);
        }

        // Program 2: Advanced Tennis Workshop (Completed)
        const prog2 = await pool.request()
            .input('coach_id', sql.Int, coachId)
            .input('title', sql.NVarChar(150), 'Advanced Tennis Workshop')
            .input('price', sql.Decimal(10,2), 250.00)
            .input('capacity', sql.Int, 6)
            .input('start_date', sql.Date, '2026-11-01')
            .input('end_date', sql.Date, '2026-11-30')
            .input('status', sql.VarChar(20), 'completed')
            .query(`
                INSERT INTO dbo.training_program (coach_id, title, price, capacity, start_date, end_date, status)
                VALUES (@coach_id, @title, @price, @capacity, @start_date, @end_date, @status);
                SELECT SCOPE_IDENTITY() AS program_id;
            `);
        const p2Id = prog2.recordset[0].program_id;

        const p2Sessions = [
            { num: 1, date: '2026-11-03', start: '11:00', end: '13:00', status: 'completed' },
            { num: 2, date: '2026-11-10', start: '11:00', end: '13:00', status: 'completed' },
            { num: 3, date: '2026-11-17', start: '11:00', end: '13:00', status: 'completed' },
            { num: 4, date: '2026-11-24', start: '11:00', end: '13:00', status: 'completed' },
        ];
        for (const s of p2Sessions) {
            await pool.request()
                .input('program_id', sql.Int, p2Id)
                .input('session_number', sql.Int, s.num)
                .input('court_id', sql.Int, court2Id)
                .input('session_date', sql.Date, s.date)
                .input('start_time', sql.VarChar(10), s.start)
                .input('end_time', sql.VarChar(10), s.end)
                .input('status', sql.VarChar(20), s.status)
                .query(`
                    INSERT INTO dbo.training_session (program_id, session_number, court_id, session_date, start_time, end_time, status)
                    VALUES (@program_id, @session_number, @court_id, @session_date, @start_time, @end_time, @status);
                `);
        }

        // Program 3: Kids Tennis Fundamentals (Upcoming)
        const prog3 = await pool.request()
            .input('coach_id', sql.Int, coachId)
            .input('title', sql.NVarChar(150), 'Kids Tennis Fundamentals')
            .input('price', sql.Decimal(10,2), 100.00)
            .input('capacity', sql.Int, 12)
            .input('start_date', sql.Date, '2026-12-15')
            .input('end_date', sql.Date, '2027-01-15')
            .input('status', sql.VarChar(20), 'upcoming')
            .query(`
                INSERT INTO dbo.training_program (coach_id, title, price, capacity, start_date, end_date, status)
                VALUES (@coach_id, @title, @price, @capacity, @start_date, @end_date, @status);
                SELECT SCOPE_IDENTITY() AS program_id;
            `);
        const p3Id = prog3.recordset[0].program_id;

        const p3Sessions = [
            { num: 1, date: '2026-12-15', start: '16:00', end: '17:30', status: 'scheduled' },
            { num: 2, date: '2026-12-22', start: '16:00', end: '17:30', status: 'scheduled' },
        ];
        for (const s of p3Sessions) {
            await pool.request()
                .input('program_id', sql.Int, p3Id)
                .input('session_number', sql.Int, s.num)
                .input('court_id', sql.Int, court3Id)
                .input('session_date', sql.Date, s.date)
                .input('start_time', sql.VarChar(10), s.start)
                .input('end_time', sql.VarChar(10), s.end)
                .input('status', sql.VarChar(20), s.status)
                .query(`
                    INSERT INTO dbo.training_session (program_id, session_number, court_id, session_date, start_time, end_time, status)
                    VALUES (@program_id, @session_number, @court_id, @session_date, @start_time, @end_time, @status);
                `);
        }

        // 6. Seed Enrollments
        console.log('4️⃣ Seeding Member Enrollments...');
        // 8 members in prog 1 (indices 0..7)
        for (let i = 0; i < 8; i++) {
            await pool.request()
                .input('program_id', sql.Int, p1Id)
                .input('member_id', sql.Int, memberUserIds[i].userId)
                .input('amount_paid', sql.Decimal(10,2), 150.00)
                .query(`
                    INSERT INTO dbo.program_enrollment (program_id, member_id, amount_paid, enrollment_date)
                    VALUES (@program_id, @member_id, @amount_paid, DATEADD(day, -${10 - i}, SYSUTCDATETIME()));
                `);
        }

        // 6 members in prog 2 (indices 3, 4, 11, 12, 13, 14)
        const p2Members = [3, 4, 11, 12, 13, 14];
        for (const idx of p2Members) {
            await pool.request()
                .input('program_id', sql.Int, p2Id)
                .input('member_id', sql.Int, memberUserIds[idx].userId)
                .input('amount_paid', sql.Decimal(10,2), 250.00)
                .query(`
                    INSERT INTO dbo.program_enrollment (program_id, member_id, amount_paid, enrollment_date)
                    VALUES (@program_id, @member_id, @amount_paid, DATEADD(day, -${35 - idx}, SYSUTCDATETIME()));
                `);
        }

        // 3 members in prog 3 (indices 5, 15, 16)
        const p3Members = [5, 15, 16];
        for (const idx of p3Members) {
            await pool.request()
                .input('program_id', sql.Int, p3Id)
                .input('member_id', sql.Int, memberUserIds[idx].userId)
                .input('amount_paid', sql.Decimal(10,2), 100.00)
                .query(`
                    INSERT INTO dbo.program_enrollment (program_id, member_id, amount_paid, enrollment_date)
                    VALUES (@program_id, @member_id, @amount_paid, DATEADD(day, -${5 - idx % 3}, SYSUTCDATETIME()));
                `);
        }

        // 7. Seed two demo ratings per accepted coach, preserving member reviews.
        await seedCoachRatings(pool);

        // 8. Seed Notifications
        console.log('6️⃣ Seeding Notifications...');
        const notifs = [
            { msg: 'Member Layla Ibrahim enrolled in Kids Tennis Fundamentals.', type: 'enrollment', read: false },
            { msg: 'Your session on Dec 2 is confirmed on Center Court (Clay).', type: 'session', read: false },
            { msg: 'Court 4 is under maintenance on Dec 10. Session 3 may be rescheduled.', type: 'maintenance', read: true },
            { msg: 'You received a new 5-star rating from Menna Samir.', type: 'rating', read: true },
            { msg: 'Advanced Tennis Workshop completed successfully.', type: 'program', read: true },
        ];
        for (let i = 0; i < notifs.length; i++) {
            const n = notifs[i];
            const nRes = await pool.request()
                .input('message', sql.NVarChar(500), n.msg)
                .input('type', sql.VarChar(50), n.type)
                .query(`
                    INSERT INTO dbo.notification (message, type, sent_at)
                    VALUES (@message, @type, DATEADD(hour, -${(i + 1) * 8}, SYSUTCDATETIME()));
                    SELECT SCOPE_IDENTITY() AS notif_id;
                `);
            const notifId = nRes.recordset[0].notif_id;
            await pool.request()
                .input('notif_id', sql.Int, notifId)
                .input('user_id', sql.Int, coachId)
                .input('is_read', sql.Bit, n.read ? 1 : 0)
                .query(`
                    INSERT INTO dbo.user_notification (notification_id, user_id, is_read)
                    VALUES (@notif_id, @user_id, @is_read);
                `);
        }

        // 9. Seed Wallet Transactions & Balance
        console.log('7️⃣ Seeding Wallet Transactions & Balance...');
        const txs = [
            { type: 'earning', amount: 1200.00, desc: 'Tennis Beginner Course enrollments', daysAgo: 10 },
            { type: 'earning', amount: 1500.00, desc: 'Advanced Tennis Workshop enrollments', daysAgo: 30 },
            { type: 'earning', amount: 300.00, desc: 'Kids Tennis Fundamentals enrollments', daysAgo: 3 },
            { type: 'withdrawal', amount: 500.00, desc: 'Bank transfer withdrawal', daysAgo: 15 },
            { type: 'withdrawal', amount: 1000.00, desc: 'Bank transfer withdrawal', daysAgo: 25 },
            { type: 'withdrawal', amount: 750.00, desc: 'Bank transfer withdrawal', daysAgo: 40 },
        ];

        for (const tx of txs) {
            await pool.request()
                .input('user_id', sql.Int, coachId)
                .input('amount', sql.Decimal(10,2), tx.amount)
                .input('type', sql.VarChar(30), tx.type)
                .input('desc', sql.NVarChar(255), tx.desc)
                .query(`
                    INSERT INTO dbo.wallet_transaction (user_id, amount, type, description, created_at)
                    VALUES (@user_id, @amount, @type, @desc, DATEADD(day, -${tx.daysAgo}, SYSUTCDATETIME()));
                `);
        }

        // Wallet balance = (1200 + 1500 + 300) - (500 + 1000 + 750) = 750.00
        const calculatedBalance = 750.00;
        await pool.request()
            .input('user_id', sql.Int, coachId)
            .input('balance', sql.Decimal(10,2), calculatedBalance)
            .query(`UPDATE dbo.[user] SET wallet_balance = @balance WHERE user_id = @user_id`);

        console.log(`✅ Finished seeding! Coach ID ${coachId} balance set to EGP ${calculatedBalance}.`);
        process.exit(0);
    } catch (err) {
        console.error('❌ Error during seeding:', err);
        process.exit(1);
    }
}

seedCoachData();

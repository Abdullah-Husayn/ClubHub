import app from '../app.js';
import http from 'http';
import { getDbPool } from '../src/config/db.js';

let testPort = 0;
let server;

function apiRequest(path, options = {}) {
    return new Promise((resolve, reject) => {
        const postData = options.body ? JSON.stringify(options.body) : null;
        const reqOptions = {
            hostname: 'localhost',
            port: testPort,
            path: path,
            method: options.method || 'GET',
            headers: {
                'Content-Type': 'application/json',
                ...(postData ? { 'Content-Length': Buffer.byteLength(postData) } : {}),
                ...(options.headers || {}),
            },
        };

        const req = http.request(reqOptions, (res) => {
            let data = '';
            res.on('data', (chunk) => { data += chunk; });
            res.on('end', () => {
                let parsed = null;
                try {
                    parsed = JSON.parse(data);
                } catch (e) {
                    parsed = data;
                }
                resolve({ status: res.statusCode, data: parsed });
            });
        });

        req.on('error', reject);
        if (postData) req.write(postData);
        req.end();
    });
}

async function runCoachTests() {
    console.log('====================================================');
    console.log('   STARTING COACH DASHBOARD SERVICES TEST SUITE     ');
    console.log('====================================================');

    const pool = await getDbPool();
    if (pool) {
        await pool.request().query(`
            DELETE FROM dbo.training_session WHERE program_id IN (SELECT program_id FROM dbo.training_program WHERE title LIKE 'Weekend Tennis Masterclass%');
            DELETE FROM dbo.training_program WHERE title LIKE 'Weekend Tennis Masterclass%';
            UPDATE dbo.[user] SET wallet_balance = 750.00 WHERE user_id = 7 AND wallet_balance < 200;
        `);
    }

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    testPort = server.address().port;

    let passed = 0;
    let failed = 0;

    function assert(condition, message) {
        if (condition) {
            console.log(`  ✅ PASS: ${message}`);
            passed++;
        } else {
            console.error(`  ❌ FAIL: ${message}`);
            failed++;
        }
    }

    try {
        // 1. Authenticate as coach
        console.log('\n--- Step 1: Login as Coach ---');
        const loginRes = await apiRequest('/api/auth/login', {
            method: 'POST',
            body: { identifier: 'coach', password: 'Coach2026' },
        });

        assert(loginRes.status === 200 && loginRes.data?.token, 'Coach logged in successfully and received JWT');
        const coachToken = loginRes.data.token;
        const authHeader = { Authorization: `Bearer ${coachToken}` };

        // 2. Fetch Profile & Aggregate Stats
        console.log('\n--- Step 2: Coach Profile & Stats ---');
        const profRes = await apiRequest('/api/coach/profile', { headers: authHeader });

        assert(profRes.status === 200, 'GET /api/coach/profile returns 200 OK');
        assert(profRes.data?.profile?.sport === 'Tennis', `Profile sport is Tennis (received: ${profRes.data?.profile?.sport})`);
        assert(Array.isArray(profRes.data?.profile?.availability?.days), 'Availability days is an array');
        assert(typeof profRes.data?.profile?.walletBalance === 'number', `Wallet balance is a number (${profRes.data?.profile?.walletBalance})`);
        assert(profRes.data?.profile?.totalTrainees > 0, `Total trainees count from DB > 0 (${profRes.data?.profile?.totalTrainees})`);
        assert(profRes.data?.profile?.ratingCount > 0, `Rating count from DB > 0 (${profRes.data?.profile?.ratingCount})`);

        // 3. Update Profile (Bio & Availability)
        console.log('\n--- Step 3: Update Profile ---');
        const updateProfRes = await apiRequest('/api/coach/profile', {
            method: 'PUT',
            headers: authHeader,
            body: {
                bio: 'Updated bio: Elite tournament tennis coach.',
                days: ['Sunday', 'Tuesday', 'Thursday'],
                startTime: '08:00',
                endTime: '16:00',
            },
        });

        assert(updateProfRes.status === 200, 'PUT /api/coach/profile returns 200 OK');
        assert(updateProfRes.data?.profile?.bio?.includes('Elite'), 'Updated bio saved in database');
        assert(updateProfRes.data?.profile?.availability?.startTime === '08:00', 'Updated start time saved');

        // 4. Fetch Programs & Sessions
        console.log('\n--- Step 4: Programs & Sessions ---');
        const progsRes = await apiRequest('/api/coach/programs', { headers: authHeader });

        assert(progsRes.status === 200, 'GET /api/coach/programs returns 200 OK');
        assert(Array.isArray(progsRes.data?.programs) && progsRes.data?.programs?.length >= 3, `Retrieved ${progsRes.data?.programs?.length} programs from DB`);
        const firstProg = progsRes.data?.programs[0];
        assert(Array.isArray(firstProg?.sessions), 'Program includes array of sessions');

        // 5. Query Courts & Availability
        console.log('\n--- Step 5: Coach Courts & Availability ---');
        const courtsRes = await apiRequest('/api/coach/courts?date=2026-12-25&startTime=10:00&endTime=12:00', { headers: authHeader });
        assert(courtsRes.status === 200, 'GET /api/coach/courts returns 200 OK');
        assert(Array.isArray(courtsRes.data?.courts) && courtsRes.data?.courts?.length > 0, `Found ${courtsRes.data?.courts?.length} courts for coach sport`);

        // 6. Create Program
        console.log('\n--- Step 6: Create Program ---');
        const newProgRes = await apiRequest('/api/coach/programs', {
            method: 'POST',
            headers: authHeader,
            body: {
                title: 'Weekend Tennis Masterclass ' + Date.now(),
                price: 220,
                capacity: 8,
                startDate: '2026-12-20',
                endDate: '2026-12-28',
                court: 'Center Court (Clay)',
                status: 'pending',
            },
        });

        assert(newProgRes.status === 201, 'POST /api/coach/programs creates new program with status pending (201)');
        const createdProgId = newProgRes.data?.program?.rawId;

        // 7. Add Session with Court Booking
        console.log('\n--- Step 7: Add Session & Court Availability Checks ---');
        const addSessRes = await apiRequest(`/api/coach/programs/${createdProgId}/sessions`, {
            method: 'POST',
            headers: authHeader,
            body: {
                sessionNumber: 1,
                court: 'Center Court (Clay)',
                date: '2026-12-21',
                startTime: '10:00',
                endTime: '11:30',
            },
        });

        assert(addSessRes.status === 201, 'POST /api/coach/programs/:id/sessions books available court (201)');
        assert(addSessRes.data?.session?.court === 'Center Court (Clay)', 'Session is assigned to requested court');

        // Conflicting session on the same court and time slot
        const conflictSessRes = await apiRequest(`/api/coach/programs/${createdProgId}/sessions`, {
            method: 'POST',
            headers: authHeader,
            body: {
                sessionNumber: 2,
                court: 'Center Court (Clay)',
                date: '2026-12-21',
                startTime: '10:30', // overlaps 10:00 - 11:30
                endTime: '12:00',
            },
        });

        assert(conflictSessRes.status === 409 && conflictSessRes.data?.code === 'COURT_SESSION_OVERLAP', 'Conflicting session on booked court rejected with 409 COURT_SESSION_OVERLAP');

        // Reschedule session to non-conflicting time slot
        const updateSessRes = await apiRequest(`/api/coach/programs/${createdProgId}/sessions/1`, {
            method: 'PUT',
            headers: authHeader,
            body: {
                court: 'Court 2 (Hard Court)',
                date: '2026-12-22',
                startTime: '14:00',
                endTime: '15:30',
            },
        });

        assert(updateSessRes.status === 200, 'PUT /api/coach/programs/:id/sessions/:num reschedules session to new court (200)');
        assert(updateSessRes.data?.session?.court === 'Court 2 (Hard Court)', 'Rescheduled court updated in database');

        // 8. Trainees & Real Ratings
        console.log('\n--- Step 8: Trainees & Real Ratings from DB ---');
        const traineesRes = await apiRequest('/api/coach/trainees', { headers: authHeader });

        assert(traineesRes.status === 200, 'GET /api/coach/trainees returns 200 OK');
        assert(traineesRes.data?.trainees?.length > 0, `Found ${traineesRes.data?.trainees?.length} enrolled trainees`);

        // Submit new rating to database
        const newRatingRes = await apiRequest('/api/coach/ratings', {
            method: 'POST',
            headers: authHeader,
            body: {
                memberId: 2,
                score: 5,
                comment: 'Superb footwork coaching and personalized feedback!',
            },
        });

        assert(newRatingRes.status === 201, 'POST /api/coach/ratings records review in live database (201)');

        const ratingsRes = await apiRequest('/api/coach/ratings', { headers: authHeader });

        assert(ratingsRes.status === 200, 'GET /api/coach/ratings returns 200 OK');
        assert(ratingsRes.data?.ratings?.length >= 5, `Retrieved ${ratingsRes.data?.ratings?.length} real reviews from database`);
        const foundNewReview = ratingsRes.data?.ratings?.some((r) => r.comment && r.comment.includes('Superb footwork coaching'));
        assert(foundNewReview, 'Newly submitted review retrieved in ratings list from database');

        // 9. Wallet Data & Non-Negative Withdrawal Validation
        console.log('\n--- Step 9: Wallet & Non-Negative Balance Enforcement ---');
        const walletRes = await apiRequest('/api/coach/wallet', { headers: authHeader });

        assert(walletRes.status === 200, 'GET /api/coach/wallet returns 200 OK');
        const initialBalance = walletRes.data?.wallet?.balance;
        assert(typeof initialBalance === 'number' && initialBalance >= 0, `Wallet balance is non-negative (${initialBalance})`);
        assert(walletRes.data?.wallet?.activity?.length > 0, `Wallet activity contains transactions (${walletRes.data?.wallet?.activity?.length})`);

        // Test 1: Negative amount refused
        const negWithdrawRes = await apiRequest('/api/coach/wallet/withdraw', {
            method: 'POST',
            headers: authHeader,
            body: { amount: -50.00 },
        });
        assert(negWithdrawRes.status === 400 && negWithdrawRes.data?.code === 'INVALID_AMOUNT', 'Negative withdrawal refused with 400 INVALID_AMOUNT');

        // Test 2: Zero amount refused
        const zeroWithdrawRes = await apiRequest('/api/coach/wallet/withdraw', {
            method: 'POST',
            headers: authHeader,
            body: { amount: 0 },
        });
        assert(zeroWithdrawRes.status === 400 && zeroWithdrawRes.data?.code === 'INVALID_AMOUNT', 'Zero withdrawal refused with 400 INVALID_AMOUNT');

        // Test 3: Withdrawal exceeding available balance refused
        const overWithdrawRes = await apiRequest('/api/coach/wallet/withdraw', {
            method: 'POST',
            headers: authHeader,
            body: { amount: initialBalance + 1000 },
        });
        assert(overWithdrawRes.status === 400 && overWithdrawRes.data?.code === 'INSUFFICIENT_BALANCE', 'Over-withdrawal refused with 400 INSUFFICIENT_BALANCE');

        // Test 4: Valid withdrawal within available balance
        const withdrawAmount = 25.00;
        if (initialBalance >= withdrawAmount) {
            const validWithdrawRes = await apiRequest('/api/coach/wallet/withdraw', {
                method: 'POST',
                headers: authHeader,
                body: { amount: withdrawAmount },
            });
            assert(validWithdrawRes.status === 200, 'Valid withdrawal within balance succeeds (200)');
            assert(validWithdrawRes.data?.withdrawal?.newBalance === initialBalance - withdrawAmount, 'New balance correctly calculated and returned');

            // Verify balance in database
            const afterWalletRes = await apiRequest('/api/coach/wallet', { headers: authHeader });
            assert(afterWalletRes.data?.wallet?.balance >= 0, `Balance after withdrawal remains non-negative (${afterWalletRes.data?.wallet?.balance})`);
        }

        // 10. Notifications
        console.log('\n--- Step 10: Notifications ---');
        const notifsRes = await apiRequest('/api/coach/notifications', { headers: authHeader });

        assert(notifsRes.status === 200, 'GET /api/coach/notifications returns 200 OK');
        assert(notifsRes.data?.notifications?.length > 0, `Found ${notifsRes.data?.notifications?.length} notifications`);

        const markAllRes = await apiRequest('/api/coach/notifications/read-all', {
            method: 'PATCH',
            headers: authHeader,
        });

        assert(markAllRes.status === 200, 'PATCH /api/coach/notifications/read-all marks all read (200)');

        console.log('\n====================================================');
        console.log(`   TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
        console.log('====================================================\n');

        server.close();
        if (failed > 0) {
            process.exit(1);
        } else {
            process.exit(0);
        }
    } catch (err) {
        console.error('Test execution error:', err);
        if (server) server.close();
        process.exit(1);
    }
}

runCoachTests();

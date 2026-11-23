import http from 'http';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import app from '../app.js';
import { getDbPool, sql } from '../src/config/db.js';

const JWT_SECRET = process.env.SESSION_SECRET || 'clubhub_super_secret_jwt_key_2026';

function generateToken(userId, role, username) {
    return jwt.sign(
        { userId, user_id: userId, role, username },
        JWT_SECRET,
        { expiresIn: '2h' }
    );
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function runTests() {
    console.log('====================================================');
    console.log('🧪 Running "Book A Court" End-to-End Automated Tests');
    console.log('====================================================\n');

    let server;
    let pool;
    let baseUrl;

    try {
        // 1. Connect to Database
        pool = await getDbPool();
        if (!pool) {
            throw new Error('Could not connect to database.');
        }

        // 2. Start Express Server on random port
        await new Promise((resolve) => {
            server = http.createServer(app);
            server.listen(0, '127.0.0.1', () => {
                const port = server.address().port;
                baseUrl = `http://127.0.0.1:${port}`;
                console.log(`📡 Test server running at ${baseUrl}\n`);
                resolve();
            });
        });

        // 3. Prepare Test Users
        console.log('👤 Setting up test users in database...');
        const passwordHash = await bcrypt.hash('TestPass123!', 8);

        // Ensure 10 test users for concurrency test
        const testUsers = [];
        for (let i = 1; i <= 10; i++) {
            const email = `conc_user_${i}_${Date.now()}@testclub.com`;
            const username = `conc_user_${i}_${Date.now()}`;
            const insertRes = await pool.request()
                .input('user_name', sql.VarChar(50), username)
                .input('password_hash', sql.VarChar(255), passwordHash)
                .input('first_name', sql.NVarChar(50), `ConcUser${i}`)
                .input('last_name', sql.NVarChar(50), 'Tester')
                .input('email', sql.VarChar(100), email)
                .input('phone', sql.VarChar(25), `+20109999000${i}`)
                .input('wallet_balance', sql.Decimal(10,2), 5000.00)
                .query(`
                    INSERT INTO dbo.[user] (user_name, password_hash, first_name, last_name, email, phone, wallet_balance, user_type)
                    OUTPUT INSERTED.user_id, INSERTED.wallet_balance
                    VALUES (@user_name, @password_hash, @first_name, @last_name, @email, @phone, @wallet_balance, 'member');
                `);
            const u = insertRes.recordset[0];
            testUsers.push({
                userId: u.user_id,
                email,
                username,
                token: generateToken(u.user_id, 'member', username),
            });
        }
        console.log(`✅ Created ${testUsers.length} test users with 5000 EGP balance.\n`);

        // Test Court: Court 3 (Padel Court 1)
        const courtId = 3;
        const testDate = '2027-01-15'; // Far future date to avoid any existing conflicts

        // Clean any leftovers on this test date
        await pool.request()
            .input('court_id', sql.Int, courtId)
            .input('play_date', sql.Date, testDate)
            .query(`
                DELETE FROM dbo.booking WHERE court_id = @court_id AND play_date = @play_date;
                DELETE FROM dbo.slot_hold WHERE court_id = @court_id AND play_date = @play_date;
            `);

        // ====================================================================
        // TEST 1: Concurrency (10 parallel hold requests for the exact same slot)
        // ====================================================================
        console.log('👉 [TEST 1] Concurrency: 10 parallel hold requests from different users...');
        const slot1StartTime = '10:00:00';
        const slot1EndTime = '11:00:00';

        const holdPromises = testUsers.map(u => 
            fetch(`${baseUrl}/api/holds`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${u.token}`
                },
                body: JSON.stringify({
                    court_id: courtId,
                    play_date: testDate,
                    start_time: slot1StartTime,
                    end_time: slot1EndTime
                })
            }).then(async res => ({
                status: res.status,
                data: await res.json(),
                userId: u.userId
            }))
        );

        const results = await Promise.all(holdPromises);
        const successes = results.filter(r => r.status === 201);
        const conflicts = results.filter(r => r.status === 409);

        console.log(`   - 201 Created count: ${successes.length}`);
        console.log(`   - 409 Conflict count: ${conflicts.length}`);

        if (successes.length !== 1 || conflicts.length !== 9) {
            throw new Error(`TEST 1 FAILED: Expected exactly 1 success (201) and 9 conflicts (409), but got ${successes.length} successes and ${conflicts.length} conflicts.`);
        }
        console.log('✅ TEST 1 PASSED: Exactly 1 hold succeeded, 9 were blocked with 409 Conflict.\n');

        // Winner of Test 1: release or keep
        const winningHold = successes[0].data.hold;

        // ====================================================================
        // TEST 2: Hold blocks others until expiry (configured with 3 seconds)
        // ====================================================================
        console.log('👉 [TEST 2] Hold blocks others & expires after HOLD_SECONDS...');
        const slot2StartTime = '12:00:00';
        const slot2EndTime = '13:00:00';
        const userA = testUsers[0];
        const userB = testUsers[1];

        // User A places hold directly via DAO with 3 seconds lifetime
        const { holdSlotInDb } = await import('../src/data/holdDao.js');
        const holdA = await holdSlotInDb({
            userId: userA.userId,
            courtId,
            playDate: testDate,
            startTime: slot2StartTime,
            endTime: slot2EndTime,
            holdSeconds: 3
        });
        console.log(`   - User A placed hold #${holdA.hold_id} with 3 seconds lifetime.`);

        // User B immediately attempts to hold the same slot -> must fail with 409
        const blockRes = await fetch(`${baseUrl}/api/holds`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${userB.token}`
            },
            body: JSON.stringify({
                court_id: courtId,
                play_date: testDate,
                start_time: slot2StartTime,
                end_time: slot2EndTime
            })
        });
        const blockData = await blockRes.json();
        console.log(`   - User B immediate attempt: HTTP ${blockRes.status} (${blockData.code})`);
        if (blockRes.status !== 409 || blockData.code !== 'SLOT_ALREADY_HELD') {
            throw new Error(`TEST 2 FAILED: Expected 409 SLOT_ALREADY_HELD while hold is active, got ${blockRes.status}`);
        }

        // Wait 3.5 seconds for DB clock to pass expiry
        console.log('   - Waiting 3.5 seconds for hold to expire on DB clock...');
        await sleep(3500);

        // User B attempts again -> must succeed with 201
        const afterExpiryRes = await fetch(`${baseUrl}/api/holds`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${userB.token}`
            },
            body: JSON.stringify({
                court_id: courtId,
                play_date: testDate,
                start_time: slot2StartTime,
                end_time: slot2EndTime
            })
        });
        const afterExpiryData = await afterExpiryRes.json();
        console.log(`   - User B attempt after expiry: HTTP ${afterExpiryRes.status} (${afterExpiryData.message})`);
        if (afterExpiryRes.status !== 201) {
            throw new Error(`TEST 2 FAILED: Expected 201 after expiry, got ${afterExpiryRes.status}: ${JSON.stringify(afterExpiryData)}`);
        }
        console.log('✅ TEST 2 PASSED: Active hold blocked user B, and slot became free automatically after expiry.\n');

        const holdB = afterExpiryData.hold;

        // ====================================================================
        // TEST 3: Confirm inside transaction, wallet deduction & booking creation
        // ====================================================================
        console.log('👉 [TEST 3] Confirm hold: wallet deduction & booking insertion...');
        // Check User B balance before confirm
        const balanceBeforeRes = await pool.request()
            .input('user_id', sql.Int, userB.userId)
            .query('SELECT wallet_balance FROM dbo.[user] WHERE user_id = @user_id');
        const initialBalance = Number(balanceBeforeRes.recordset[0].wallet_balance);

        const confirmRes = await fetch(`${baseUrl}/api/holds/${holdB.hold_id}/confirm`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${userB.token}`
            }
        });
        const confirmData = await confirmRes.json();
        console.log(`   - Confirm response: HTTP ${confirmRes.status}`);
        if (confirmRes.status !== 200 || !confirmData.booking) {
            throw new Error(`TEST 3 FAILED: Confirm failed with ${confirmRes.status}: ${JSON.stringify(confirmData)}`);
        }

        // Verify balance after deduction
        const balanceAfterRes = await pool.request()
            .input('user_id', sql.Int, userB.userId)
            .query('SELECT wallet_balance FROM dbo.[user] WHERE user_id = @user_id');
        const finalBalance = Number(balanceAfterRes.recordset[0].wallet_balance);
        const pricePaid = Number(confirmData.booking.final_price);

        console.log(`   - Initial: ${initialBalance} EGP, Price Paid: ${pricePaid} EGP, Final Balance: ${finalBalance} EGP`);
        if (Math.abs(finalBalance - (initialBalance - pricePaid)) > 0.01) {
            throw new Error(`TEST 3 FAILED: Expected wallet balance ${initialBalance - pricePaid}, but DB shows ${finalBalance}`);
        }

        // Verify hold status is 'Converted'
        const holdCheck = await pool.request()
            .input('hold_id', sql.Int, holdB.hold_id)
            .query('SELECT status FROM dbo.slot_hold WHERE hold_id = @hold_id');
        if (holdCheck.recordset[0]?.status !== 'Converted') {
            throw new Error(`TEST 3 FAILED: Expected hold status 'Converted', got ${holdCheck.recordset[0]?.status}`);
        }
        console.log('✅ TEST 3 PASSED: Booking confirmed, hold Converted, wallet correctly deducted.\n');

        // ====================================================================
        // TEST 4: Double confirm fails cleanly without charging twice
        // ====================================================================
        console.log('👉 [TEST 4] Double confirm calling twice must not charge twice...');
        const doubleConfirmRes = await fetch(`${baseUrl}/api/holds/${holdB.hold_id}/confirm`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${userB.token}`
            }
        });
        const doubleConfirmData = await doubleConfirmRes.json();
        console.log(`   - Second confirm attempt: HTTP ${doubleConfirmRes.status} (${doubleConfirmData.code})`);
        if (doubleConfirmRes.status !== 409 || doubleConfirmData.code !== 'HOLD_ALREADY_CONFIRMED') {
            throw new Error(`TEST 4 FAILED: Expected 409 HOLD_ALREADY_CONFIRMED on second confirm, got ${doubleConfirmRes.status}`);
        }

        // Verify balance was NOT deducted again
        const balanceCheck2 = await pool.request()
            .input('user_id', sql.Int, userB.userId)
            .query('SELECT wallet_balance FROM dbo.[user] WHERE user_id = @user_id');
        if (Number(balanceCheck2.recordset[0].wallet_balance) !== finalBalance) {
            throw new Error('TEST 4 FAILED: User was charged twice on double confirm!');
        }
        console.log('✅ TEST 4 PASSED: Second confirm cleanly refused with 409, balance untouched.\n');

        // ====================================================================
        // TEST 5: Cancel releases hold and slot becomes free again
        // ====================================================================
        console.log('👉 [TEST 5] Cancel releases hold and frees slot...');
        const slot3StartTime = '14:00:00';
        const slot3EndTime = '15:00:00';

        // User A holds slot
        const hold3Res = await fetch(`${baseUrl}/api/holds`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${userA.token}`
            },
            body: JSON.stringify({
                court_id: courtId,
                play_date: testDate,
                start_time: slot3StartTime,
                end_time: slot3EndTime
            })
        });
        const hold3Data = await hold3Res.json();
        const hold3Id = hold3Data.hold.hold_id;

        // User B cannot hold it
        const cantHoldRes = await fetch(`${baseUrl}/api/holds`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${userB.token}`
            },
            body: JSON.stringify({
                court_id: courtId,
                play_date: testDate,
                start_time: slot3StartTime,
                end_time: slot3EndTime
            })
        });
        if (cantHoldRes.status !== 409) {
            throw new Error('TEST 5 FAILED: Slot was not held by User A.');
        }

        // User A cancels hold
        const cancelRes = await fetch(`${baseUrl}/api/holds/${hold3Id}/cancel`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${userA.token}`
            }
        });
        console.log(`   - Cancel response: HTTP ${cancelRes.status}`);
        if (cancelRes.status !== 200) {
            throw new Error(`TEST 5 FAILED: Cancel returned ${cancelRes.status}`);
        }

        // Now User B holds it -> must succeed
        const userBHoldRes = await fetch(`${baseUrl}/api/holds`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${userB.token}`
            },
            body: JSON.stringify({
                court_id: courtId,
                play_date: testDate,
                start_time: slot3StartTime,
                end_time: slot3EndTime
            })
        });
        console.log(`   - User B hold after cancellation: HTTP ${userBHoldRes.status}`);
        if (userBHoldRes.status !== 201) {
            throw new Error(`TEST 5 FAILED: User B could not hold released slot: ${userBHoldRes.status}`);
        }
        console.log('✅ TEST 5 PASSED: Hold cancelled and slot became immediately free for other users.\n');

        // ====================================================================
        // TEST 6: Insufficient balance blocks confirm (402)
        // ====================================================================
        console.log('👉 [TEST 6] Insufficient balance blocks confirm with HTTP 402...');
        const poorUserRes = await pool.request()
            .input('user_name', sql.VarChar(50), `poor_user_${Date.now()}`)
            .input('password_hash', sql.VarChar(255), passwordHash)
            .input('first_name', sql.NVarChar(50), 'Poor')
            .input('last_name', sql.NVarChar(50), 'User')
            .input('email', sql.VarChar(100), `poor_${Date.now()}@testclub.com`)
            .input('phone', sql.VarChar(25), '+201011112222')
            .input('wallet_balance', sql.Decimal(10,2), 5.00) // Only 5 EGP
            .query(`
                INSERT INTO dbo.[user] (user_name, password_hash, first_name, last_name, email, phone, wallet_balance, user_type)
                OUTPUT INSERTED.user_id, INSERTED.wallet_balance
                VALUES (@user_name, @password_hash, @first_name, @last_name, @email, @phone, @wallet_balance, 'member');
            `);
        const poorUser = poorUserRes.recordset[0];
        const poorToken = generateToken(poorUser.user_id, 'member', 'poor_user');

        const slot4StartTime = '16:00:00';
        const slot4EndTime = '17:00:00';

        // Poor user holds slot (holding does not charge)
        const poorHoldRes = await fetch(`${baseUrl}/api/holds`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${poorToken}`
            },
            body: JSON.stringify({
                court_id: courtId,
                play_date: testDate,
                start_time: slot4StartTime,
                end_time: slot4EndTime
            })
        });
        const poorHoldData = await poorHoldRes.json();
        console.log(`   - Poor user placed hold #${poorHoldData.hold.hold_id} (Price: ${poorHoldData.hold.final_price} EGP, Wallet: 5.00 EGP)`);

        // Poor user attempts to confirm -> must fail with HTTP 402
        const poorConfirmRes = await fetch(`${baseUrl}/api/holds/${poorHoldData.hold.hold_id}/confirm`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${poorToken}`
            }
        });
        const poorConfirmData = await poorConfirmRes.json();
        console.log(`   - Confirm attempt: HTTP ${poorConfirmRes.status} (${poorConfirmData.code})`);
        if (poorConfirmRes.status !== 402 || poorConfirmData.code !== 'INSUFFICIENT_WALLET_BALANCE') {
            throw new Error(`TEST 6 FAILED: Expected HTTP 402 INSUFFICIENT_WALLET_BALANCE, got ${poorConfirmRes.status}: ${JSON.stringify(poorConfirmData)}`);
        }
        console.log('✅ TEST 6 PASSED: Insufficient balance cleanly blocked confirm with HTTP 402.\n');

        // Clean up test data
        console.log('🧹 Cleaning up test users and test reservations...');
        await pool.request()
            .input('court_id', sql.Int, courtId)
            .input('play_date', sql.Date, testDate)
            .query(`
                DELETE FROM dbo.booking WHERE court_id = @court_id AND play_date = @play_date;
                DELETE FROM dbo.slot_hold WHERE court_id = @court_id AND play_date = @play_date;
            `);
        for (const u of testUsers) {
            await pool.request().input('user_id', sql.Int, u.userId).query('DELETE FROM dbo.[user] WHERE user_id = @user_id');
        }
        await pool.request().input('user_id', sql.Int, poorUser.user_id).query('DELETE FROM dbo.[user] WHERE user_id = @user_id');

        console.log('====================================================');
        console.log('🎉 ALL 6 BOOK-A-COURT TESTS PASSED PERFECTLY!');
        console.log('====================================================');

    } catch (err) {
        console.error('\n❌ TEST RUNNER ERROR:');
        console.error(err.message);
        process.exitCode = 1;
    } finally {
        if (server) {
            server.close();
        }
        if (pool) {
            await pool.close();
        }
    }
}

runTests();

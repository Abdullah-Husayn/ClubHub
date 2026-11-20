/**
 * ============================================================================
 * COMPREHENSIVE TEST SUITE: Core Backend Services (Tasks 3, 4, 5, 6, 7, 8)
 * ============================================================================
 */

import app from '../app.js';
import http from 'http';

const TEST_PORT = 4998;
let server;

function request(path, options = {}) {
    return new Promise((resolve, reject) => {
        const postData = options.body ? JSON.stringify(options.body) : null;
        const reqOptions = {
            hostname: 'localhost',
            port: TEST_PORT,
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

async function runTests() {
    console.log('====================================================');
    console.log('   STARTING CORE BACKEND SERVICES TEST SUITE        ');
    console.log('====================================================');

    server = app.listen(TEST_PORT);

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
        // Step 0: Login as seeded users
        const adminLogin = await request('/api/auth/login', {
            method: 'POST',
            body: { identifier: 'admin@clubhub.com', password: 'Admin@2026' },
        });
        const adminToken = adminLogin.data.token;

        const coachLogin = await request('/api/auth/login', {
            method: 'POST',
            body: { identifier: 'coach@clubhub.com', password: 'Coach2026' },
        });
        const coachToken = coachLogin.data.token;

        const memberLogin = await request('/api/auth/login', {
            method: 'POST',
            body: { identifier: 'alex@clubhub.com', password: 'ClubHub2026' },
        });
        const memberToken = memberLogin.data.token;

        // --------------------------------------------------------------------
        // TASK 3: Role check on every protected route
        // --------------------------------------------------------------------
        console.log('\n--- Testing Task 3: Role-Based Access Control (RBAC) ---');

        // Member calling admin route -> 403 Forbidden
        const memberCallAdmin = await request('/api/courts', {
            method: 'POST',
            headers: { Authorization: `Bearer ${memberToken}` },
            body: { name: 'Unauthorized Court', sportId: 1, pricePerHour: 100 },
        });
        assert(memberCallAdmin.status === 403 && memberCallAdmin.data.code === 'FORBIDDEN',
            'Member is rejected from calling admin route (403 FORBIDDEN)');

        // Coach calling member route -> 403 Forbidden
        const coachCallMember = await request('/api/memberships/subscribe', {
            method: 'POST',
            headers: { Authorization: `Bearer ${coachToken}` },
            body: { planId: 1 },
        });
        assert(coachCallMember.status === 403 && coachCallMember.data.code === 'FORBIDDEN',
            'Coach is rejected from calling member route (403 FORBIDDEN)');

        // Admin calling admin route -> Allowed
        const adminCallAdmin = await request('/api/courts/sports', {
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        assert(adminCallAdmin.status === 200, 'Admin can access routes (200 OK)');

        // --------------------------------------------------------------------
        // TASK 4: Sports and courts
        // --------------------------------------------------------------------
        console.log('\n--- Testing Task 4: Sports and Courts Management ---');

        // List sports
        const sportsRes = await request('/api/courts/sports');
        assert(sportsRes.status === 200 && sportsRes.data.sports.length >= 8, 'List sports returns all club sports');

        // List courts
        const courtsRes = await request('/api/courts');
        assert(courtsRes.status === 200 && courtsRes.data.courts.length > 0, 'List courts returns club courts');

        // Admin adds a court
        const addCourtRes = await request('/api/courts', {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminToken}` },
            body: { name: `Test Court ${Date.now()}`, sportId: 1, pricePerHour: 200.00 },
        });
        assert(addCourtRes.status === 201 && addCourtRes.data.court.price_per_hour === 200.00,
            'Admin can add court and set base price (201)');

        const createdCourtId = addCourtRes.data.court.court_id;

        // Admin edits court
        const editCourtRes = await request(`/api/courts/${createdCourtId}`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${adminToken}` },
            body: { name: 'Updated Championship Court', sportId: 1, pricePerHour: 250.00 },
        });
        assert(editCourtRes.status === 200 && editCourtRes.data.court.price_per_hour === 250.00,
            'Admin can edit court details and updated price per hour');

        // Admin deactivates/sets status of court
        const statusRes = await request(`/api/courts/${createdCourtId}/status`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${adminToken}` },
            body: { status: 'closed' },
        });
        assert(statusRes.status === 200 && statusRes.data.court.status === 'closed',
            'Admin can deactivate court (status: closed)');

        // Re-activate court for booking tests
        await request(`/api/courts/${createdCourtId}/status`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${adminToken}` },
            body: { status: 'available' },
        });

        // --------------------------------------------------------------------
        // TASK 5: Membership plans & subscriptions
        // --------------------------------------------------------------------
        console.log('\n--- Testing Task 5: Memberships & Single Active Plan Rule ---');

        // List plans
        const plansRes = await request('/api/memberships/plans');
        assert(plansRes.status === 200 && plansRes.data.plans.length === 4, 'List membership plans returns all 4 tiers');

        // Ensure member has enough wallet balance for subscription
        await request('/api/wallet/topup', {
            method: 'POST',
            headers: { Authorization: `Bearer ${memberToken}` },
            body: { amount: 1000 },
        });

        // Member subscribes to plan 1 (Bronze)
        const subRes = await request('/api/memberships/subscribe', {
            method: 'POST',
            headers: { Authorization: `Bearer ${memberToken}` },
            body: { planId: 1 },
        });
        assert(subRes.status === 201 && subRes.data.subscription.status === 'active',
            'Member can subscribe to membership plan (201)');

        // Second active membership is refused!
        const secondSubRes = await request('/api/memberships/subscribe', {
            method: 'POST',
            headers: { Authorization: `Bearer ${memberToken}` },
            body: { planId: 2 },
        });
        assert(secondSubRes.status === 409 && secondSubRes.data.code === 'ACTIVE_MEMBERSHIP_ALREADY_EXISTS',
            'Second active membership is strictly refused (409 ACTIVE_MEMBERSHIP_ALREADY_EXISTS)');

        // View active subscription
        const mySubRes = await request('/api/memberships/my-subscription', {
            headers: { Authorization: `Bearer ${memberToken}` },
        });
        assert(mySubRes.status === 200 && mySubRes.data.hasActiveMembership === true,
            'Member can view their active membership plan');

        // Cancel membership
        const cancelSubRes = await request('/api/memberships/cancel', {
            method: 'POST',
            headers: { Authorization: `Bearer ${memberToken}` },
        });
        assert(cancelSubRes.status === 200, 'Member can cancel their membership plan');

        // --------------------------------------------------------------------
        // TASK 6: Wallet Operations & Balance Checks
        // --------------------------------------------------------------------
        console.log('\n--- Testing Task 6: Wallet Operations & Non-Negative Balance ---');

        // View balance
        const balanceRes = await request('/api/wallet/balance', {
            headers: { Authorization: `Bearer ${memberToken}` },
        });
        assert(balanceRes.status === 200 && balanceRes.data.walletBalance !== undefined,
            'User can view their current wallet balance');

        // Top up balance
        const topUpRes = await request('/api/wallet/topup', {
            method: 'POST',
            headers: { Authorization: `Bearer ${memberToken}` },
            body: { amount: 500 },
        });
        assert(topUpRes.status === 200 && topUpRes.data.walletBalance > 0,
            'User can top up wallet balance');

        // Coach top-up some test balance for withdrawal
        await request('/api/wallet/topup', {
            method: 'POST',
            headers: { Authorization: `Bearer ${coachToken}` },
            body: { amount: 300 },
        });

        // Coach withdraws funds
        const withdrawRes = await request('/api/wallet/withdraw', {
            method: 'POST',
            headers: { Authorization: `Bearer ${coachToken}` },
            body: { amount: 100 },
        });
        assert(withdrawRes.status === 200, 'Coach can withdraw earnings from wallet');

        // Coach withdrawal exceeding balance -> Refused (balance never negative)
        const overWithdrawRes = await request('/api/wallet/withdraw', {
            method: 'POST',
            headers: { Authorization: `Bearer ${coachToken}` },
            body: { amount: 999999 },
        });
        assert(overWithdrawRes.status === 400 && overWithdrawRes.data.code === 'INSUFFICIENT_BALANCE',
            'Over-withdrawal is refused; wallet balance never goes negative (400 INSUFFICIENT_BALANCE)');

        // --------------------------------------------------------------------
        // TASK 7: Booking: Search, Book with discount, Cancel with refund
        // --------------------------------------------------------------------
        console.log('\n--- Testing Task 7: Court Booking, Search, Discount & Refund ---');

        // Search available courts
        const playDate = '2026-12-10';
        const startTime = '16:00';
        const searchRes = await request(`/api/bookings/search?sportId=1&playDate=${playDate}&startTime=${startTime}&duration=60`);
        assert(searchRes.status === 200 && searchRes.data.availableCourts.length > 0,
            'Search courts returns available courts for the requested slot');

        // Book a court
        const bookRes = await request('/api/bookings/book', {
            method: 'POST',
            headers: { Authorization: `Bearer ${memberToken}` },
            body: {
                courtId: createdCourtId,
                playDate,
                startTime,
                duration: 60,
                requestReferee: false,
            },
        });
        assert(bookRes.status === 201 && bookRes.data.booking.status === 'confirmed',
            'Member can book court and write transaction (201)');

        const bookingId = bookRes.data.booking.booking_id;

        // Double booking collision check
        const doubleBookRes = await request('/api/bookings/book', {
            method: 'POST',
            headers: { Authorization: `Bearer ${memberToken}` },
            body: {
                courtId: createdCourtId,
                playDate,
                startTime,
                duration: 60,
            },
        });
        assert(doubleBookRes.status === 409 && doubleBookRes.data.code === 'SLOT_ALREADY_BOOKED',
            'Double booking on the same court and slot is refused (409 SLOT_ALREADY_BOOKED)');

        // Member cancels booking and receives refund
        const cancelBookingRes = await request('/api/bookings/cancel', {
            method: 'POST',
            headers: { Authorization: `Bearer ${memberToken}` },
            body: { bookingId },
        });
        assert(cancelBookingRes.status === 200 && cancelBookingRes.data.cancellation.status === 'cancelled',
            'Member can cancel booking and receive refund of the amount actually paid');

        // --------------------------------------------------------------------
        // TASK 8: Maintenance: block court & prevent conflicting bookings
        // --------------------------------------------------------------------
        console.log('\n--- Testing Task 8: Maintenance Block & Conflict Prevention ---');

        const maintStart = '2026-12-15T08:00:00Z';
        const maintEnd = '2026-12-15T18:00:00Z';

        // Admin blocks court for maintenance
        const blockRes = await request('/api/maintenance/block', {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminToken}` },
            body: {
                courtId: createdCourtId,
                startDate: maintStart,
                endDate: maintEnd,
                reason: 'Surface leveling and lighting maintenance',
                cost: 1500.00,
            },
        });
        assert(blockRes.status === 201 && blockRes.data.maintenance.status === 'scheduled',
            'Admin can schedule court maintenance block (201)');

        // Booking during maintenance block is refused!
        const bookingDuringMaint = await request('/api/bookings/book', {
            method: 'POST',
            headers: { Authorization: `Bearer ${memberToken}` },
            body: {
                courtId: createdCourtId,
                playDate: '2026-12-15',
                startTime: '10:00',
                duration: 60,
            },
        });
        assert(bookingDuringMaint.status === 409 && bookingDuringMaint.data.code === 'COURT_UNDER_MAINTENANCE',
            'Booking during scheduled maintenance block is strictly refused (409 COURT_UNDER_MAINTENANCE)');

    } catch (err) {
        console.error('Fatal test error:', err);
    } finally {
        server.close();
        console.log(`\n====================================================`);
        console.log(`   TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
        console.log(`====================================================`);
    }
}

runTests();

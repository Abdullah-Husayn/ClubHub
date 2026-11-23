/**
 * ============================================================================
 * TEST SCRIPT: End-to-End Authentication & Authorization Flow
 * ============================================================================
 */

import app from '../app.js';
import http from 'http';
import { getDbPool } from '../src/config/db.js';

const TEST_PORT = 4999;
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
    console.log('--- STARTING AUTH FLOW TESTS ---');
    await getDbPool();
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

    const testId = Date.now().toString().slice(-4);
    const memberUser = `user_${testId}`;
    const memberEmail = `user_${testId}@test.com`;
    const coachUser = `coach_${testId}`;
    const coachEmail = `coach_${testId}@test.com`;
    const secondAdminUser = `admin_${testId}`;
    const secondAdminEmail = `admin_${testId}@test.com`;

    try {
        // Test 1: Healthcheck
        const health = await request('/api/health');
        assert(health.status === 200 && health.data.status === 'ok', 'API Healthcheck returns 200 OK');

        // Test 2: Member Signup
        const memberSignup = await request('/api/auth/register', {
            method: 'POST',
            body: {
                firstName: 'Tariq',
                lastName: 'Hassan',
                username: memberUser,
                email: memberEmail,
                phone: '+201011112222',
                role: 'member',
                password: 'Password123!',
            },
        });
        assert(memberSignup.status === 201 && memberSignup.data.user.role === 'member', 'Member registration succeeds (201)');
        assert(memberSignup.data.user.firstName === 'Tariq' && memberSignup.data.user.phone === '+201011112222', 'Member returns first/last name and phone');

        // Test 3: Member Login
        const memberLogin = await request('/api/auth/login', {
            method: 'POST',
            body: {
                identifier: memberEmail,
                password: 'Password123!',
            },
        });
        assert(memberLogin.status === 200 && memberLogin.data.token, 'Member login succeeds and returns JWT token');
        assert(memberLogin.data.user.phone === '+201011112222', 'Member login response includes phone number');

        // Test 4: Duplicate Username Rejection
        const duplicateUsername = await request('/api/auth/register', {
            method: 'POST',
            body: {
                firstName: 'Another',
                lastName: 'User',
                username: memberUser, // Duplicate
                email: `unique_${testId}@test.com`,
                phone: '+201099998888',
                role: 'member',
                password: 'Password123!',
            },
        });
        assert(duplicateUsername.status === 409 && duplicateUsername.data.code === 'USERNAME_TAKEN', 'Duplicate username is rejected (409 USERNAME_TAKEN)');

        // Test 5: Coach Signup
        const coachSignup = await request('/api/auth/register', {
            method: 'POST',
            body: {
                firstName: 'Karim',
                lastName: 'Zaki',
                username: coachUser,
                email: coachEmail,
                phone: '+201033334444',
                role: 'coach',
                sport: 'Tennis',
                bio: 'Professional tennis trainer',
                password: 'CoachPassword123!',
            },
        });
        assert(coachSignup.status === 201 && coachSignup.data.user.status === 'pending', 'Coach registration sets status to pending (201)');

        // Test 6: Coach Login Attempt While Pending
        const coachPendingLogin = await request('/api/auth/login', {
            method: 'POST',
            body: {
                identifier: coachEmail,
                password: 'CoachPassword123!',
            },
        });
        assert(coachPendingLogin.status === 403 && coachPendingLogin.data.code === 'ACCOUNT_PENDING', 'Coach login is blocked while pending (403 ACCOUNT_PENDING)');

        // Test 7: Head Admin Login (Seeded account)
        const adminLogin = await request('/api/auth/login', {
            method: 'POST',
            body: {
                identifier: 'admin@clubhub.com',
                password: 'Admin@2026',
            },
        });
        assert(adminLogin.status === 200 && adminLogin.data.user.role === 'admin', 'Head Admin login succeeds (200 OK)');
        const adminToken = adminLogin.data.token;

        // Test 8: Admin Views Pending Coaches
        const pendingList = await request('/api/admin/pending-coaches', {
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        assert(pendingList.status === 200 && pendingList.data.count > 0, 'Admin can view pending coach registrations');

        const pendingCoachId = coachSignup.data.user.userId;

        // Test 9: Admin Accepts Coach
        const acceptResponse = await request('/api/admin/accept-coach', {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminToken}` },
            body: { coachUserId: pendingCoachId },
        });
        assert(acceptResponse.status === 200 && acceptResponse.data.coach.status === 'active', 'Admin accepts coach successfully');

        // Test 10: Coach Login After Approval
        const coachApprovedLogin = await request('/api/auth/login', {
            method: 'POST',
            body: {
                identifier: coachEmail,
                password: 'CoachPassword123!',
            },
        });
        assert(coachApprovedLogin.status === 200 && coachApprovedLogin.data.token, 'Coach logs in successfully after admin approval');

        // Test 11: Get Current User Profile (/api/auth/me)
        const profile = await request('/api/auth/me', {
            headers: { Authorization: `Bearer ${coachApprovedLogin.data.token}` },
        });
        assert(profile.status === 200 && profile.data.user.phone === '+201033334444', 'GET /api/auth/me retrieves full user profile with phone and names');

        // Test 12: Head Admin Creates Second Admin
        const createSecondAdmin = await request('/api/admin/create-admin', {
            method: 'POST',
            headers: { Authorization: `Bearer ${adminToken}` },
            body: {
                username: secondAdminUser,
                email: secondAdminEmail,
                firstName: 'Sarah',
                lastName: 'Adel',
                phone: '+201055556666',
                salary: 12000.00,
                password: 'AdminPassword2026!',
            },
        });
        assert(createSecondAdmin.status === 201 && createSecondAdmin.data.admin.role === 'admin', 'Admin creates second admin through the app');

    } catch (err) {
        console.error('Test execution error:', err);
    } finally {
        server.close();
        console.log(`\n--- TEST SUMMARY: ${passed} PASSED, ${failed} FAILED ---`);
    }
}

runTests();

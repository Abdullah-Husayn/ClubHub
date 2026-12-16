import http from 'http';
import jwt from 'jsonwebtoken';
import app from '../app.js';
import { getDbPool, sql } from '../src/config/db.js';

const JWT_SECRET = process.env.SESSION_SECRET || 'clubhub_super_secret_jwt_key_2026';

async function runTests() {
    let server;
    let pool;
    try {
        pool = await getDbPool();
        if (!pool) throw new Error('DB connection failed');

        // Find demo member alex@clubhub.com
        const userRes = await pool.request()
            .query(`SELECT user_id, user_name, user_type FROM dbo.[user] WHERE email = 'alex@clubhub.com'`);
        const member = userRes.recordset[0];
        if (!member) throw new Error('alex@clubhub.com not found in DB');

        const token = jwt.sign(
            { userId: member.user_id, user_id: member.user_id, role: 'member', username: member.user_name },
            JWT_SECRET,
            { expiresIn: '1h' }
        );

        await new Promise((resolve) => {
            server = http.createServer(app);
            server.listen(0, '127.0.0.1', resolve);
        });
        const baseUrl = `http://127.0.0.1:${server.address().port}`;

        // 1. GET /api/member/dashboard
        const dashRes = await fetch(`${baseUrl}/api/member/dashboard`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        const dashData = await dashRes.json();
        if (dashRes.status !== 200 || !dashData.dashboard) {
            throw new Error(`Dashboard failed: ${dashRes.status} ${JSON.stringify(dashData)}`);
        }
        const d = dashData.dashboard;
        console.log(`✅ GET /api/member/dashboard -> 200 OK`);
        console.log(`   walletBalance: ${d.walletBalance}, courts: ${d.courts.length}, plans: ${d.membershipPlans.length}, bookings: ${d.upcomingBookings.length}, programs: ${d.trainingPrograms.length}, coaches: ${d.rateableCoaches.length}, notifications: ${d.notifications.length}`);

        // 2. GET /api/member/court-slots
        if (d.courts.length > 0) {
            const courtId = d.courts[0].id;
            const slotsRes = await fetch(`${baseUrl}/api/member/court-slots?courtId=${courtId}&date=2027-02-01&duration=1`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const slotsData = await slotsRes.json();
            if (slotsRes.status !== 200 || !Array.isArray(slotsData.slots)) {
                throw new Error(`Court slots failed: ${slotsRes.status}`);
            }
            console.log(`✅ GET /api/member/court-slots -> 200 OK (${slotsData.slots.length} slots returned)`);
        }

        // 3. Test POST /api/member/bookings & POST /api/member/bookings/:id/cancel
        const testDate = '2027-02-10';
        const courtId = d.courts[0].id;
        const bookRes = await fetch(`${baseUrl}/api/member/bookings`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
                courtId,
                playDate: testDate,
                startTime: '11:00',
                duration: 60,
            }),
        });
        const bookData = await bookRes.json();
        if (bookRes.status !== 201 || !bookData.booking) {
            throw new Error(`Create booking failed: ${bookRes.status} ${JSON.stringify(bookData)}`);
        }
        const bookingId = bookData.booking.booking_id;
        console.log(`✅ POST /api/member/bookings -> 201 Created (booking_id=${bookingId}, final_price=${bookData.booking.final_price})`);

        // Cancel that booking so balance & slots stay clean
        const cancelRes = await fetch(`${baseUrl}/api/member/bookings/${bookingId}/cancel`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
        });
        const cancelData = await cancelRes.json();
        if (cancelRes.status !== 200) {
            throw new Error(`Cancel booking failed: ${cancelRes.status} ${JSON.stringify(cancelData)}`);
        }
        console.log(`✅ POST /api/member/bookings/${bookingId}/cancel -> 200 OK (refunded=${cancelData.cancellation.refunded_amount})`);

        const updatedDashRes = await fetch(`${baseUrl}/api/member/dashboard`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        const updatedDashData = await updatedDashRes.json();
        const cancelledBooking = updatedDashData.dashboard?.upcomingBookings?.find(
            (booking) => booking.id === bookingId,
        );
        if (cancelledBooking?.status !== 'cancelled' || !cancelledBooking.cancelledAt) {
            throw new Error('Cancelled booking details were not returned from booking_cancellation.');
        }
        const refundActivity = updatedDashData.dashboard?.transactions?.find(
            (transaction) => transaction.description === `Booking #${bookingId} cancellation refund`,
        );
        if (!refundActivity ||
            Math.abs(refundActivity.amount - Number(cancelData.cancellation.refunded_amount)) > 0.01) {
            throw new Error('Booking refund was not added to recent wallet activity.');
        }

        // Clean up test booking & test notifications/transactions created by this test
        await pool.request()
            .input('booking_id', sql.Int, bookingId)
            .input('user_id', sql.Int, member.user_id)
            .input('description', sql.NVarChar(255), `Booking #${bookingId} cancellation refund`)
            .query(`
                DELETE FROM dbo.wallet_transaction
                WHERE user_id = @user_id AND description = @description;
                DELETE FROM dbo.booking_cancellation WHERE booking_id = @booking_id;
                DELETE FROM dbo.[booking] WHERE booking_id = @booking_id;
            `);

        console.log('\n🎉 Member Dashboard backend integration verified!');
    } finally {
        if (server) server.close();
        if (pool) await pool.close();
    }
}

runTests().catch((err) => {
    console.error('❌ Test failed:', err.message);
    process.exit(1);
});

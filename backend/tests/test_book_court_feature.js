import http from 'node:http';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import app from '../app.js';
import { getDbPool, sql } from '../src/config/db.js';

const JWT_SECRET = process.env.SESSION_SECRET || 'clubhub_super_secret_jwt_key_2026';
const testDate = '2099-01-15';

function generateToken(userId, username) {
    return jwt.sign({ userId, user_id: userId, role: 'member', username }, JWT_SECRET, { expiresIn: '2h' });
}

async function runTests() {
    let server;
    let pool;
    const createdUserIds = [];
    try {
        pool = await getDbPool();
        if (!pool) throw new Error('Could not connect to database.');

        server = http.createServer(app);
        await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
        const baseUrl = `http://127.0.0.1:${server.address().port}`;

        const courts = await pool.request().query(`
            SELECT TOP 1 c.court_id
            FROM dbo.[court] c
            WHERE c.status = 'available'
              AND NOT EXISTS (
                  SELECT 1 FROM dbo.[booking] b
                  WHERE b.court_id = c.court_id AND b.play_date = '${testDate}'
                    AND b.start_time = '10:00' AND b.status = 'confirmed'
              )
              AND NOT EXISTS (
                  SELECT 1 FROM dbo.[court_maintenance] m
                  WHERE m.court_id = c.court_id AND m.status IN ('scheduled', 'in_progress')
                    AND m.start_date < '${testDate}T11:00:00' AND m.end_date > '${testDate}T10:00:00'
              )
            ORDER BY c.court_id;
        `);
        const courtId = courts.recordset[0]?.court_id;
        if (!courtId) throw new Error('Could not find a court free on the test date.');

        const passwordHash = await bcrypt.hash('TestPass123!', 8);
        const users = [];
        for (let index = 1; index <= 5; index += 1) {
            const username = `race_member_${Date.now()}_${index}`;
            const result = await pool.request()
                .input('user_name', sql.VarChar(50), username)
                .input('password_hash', sql.VarChar(255), passwordHash)
                .input('first_name', sql.NVarChar(50), 'Race')
                .input('last_name', sql.NVarChar(50), `Member${index}`)
                .input('email', sql.VarChar(100), `${username}@testclub.invalid`)
                .input('phone', sql.VarChar(25), `+20100000${String(index).padStart(4, '0')}`)
                .query(`
                    INSERT INTO dbo.[user] (user_name, password_hash, first_name, last_name, email, phone, wallet_balance, user_type)
                    OUTPUT INSERTED.user_id
                    VALUES (@user_name, @password_hash, @first_name, @last_name, @email, @phone, 100000.00, 'member');
                `);
            const userId = result.recordset[0].user_id;
            createdUserIds.push(userId);
            await pool.request().input('user_id', sql.Int, userId)
                .query('INSERT INTO dbo.[member] (user_id) VALUES (@user_id);');
            users.push({ userId, username, token: generateToken(userId, username) });
        }

        const responses = await Promise.all(users.map(async (user) => {
            const response = await fetch(`${baseUrl}/api/member/bookings`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${user.token}`,
                },
                body: JSON.stringify({ courtId, playDate: testDate, startTime: '10:00', duration: 60 }),
            });
            return { status: response.status, data: await response.json() };
        }));

        const successes = responses.filter((response) => response.status === 201);
        const conflicts = responses.filter((response) => response.status === 409);
        if (successes.length !== 1 || conflicts.length !== users.length - 1) {
            throw new Error(`Expected one booking and ${users.length - 1} conflicts; got ${successes.length} bookings and ${conflicts.length} conflicts.`);
        }

        const confirmed = await pool.request()
            .input('court_id', sql.Int, courtId)
            .input('play_date', sql.Date, testDate)
            .query(`SELECT COUNT(*) AS booking_count FROM dbo.[booking]
                    WHERE court_id = @court_id AND play_date = @play_date
                      AND start_time = '10:00' AND status = 'confirmed';`);
        if (confirmed.recordset[0].booking_count !== 1) {
            throw new Error(`Expected one confirmed database row, got ${confirmed.recordset[0].booking_count}.`);
        }

        console.log('PASS: Concurrent direct booking requests created one booking; other requests received conflicts.');
    } catch (error) {
        console.error('Booking concurrency check failed:', error.message);
        process.exitCode = 1;
    } finally {
        if (pool) {
            for (const userId of createdUserIds) {
                await pool.request().input('user_id', sql.Int, userId).query(`
                    DELETE FROM dbo.[booking] WHERE member_id = @user_id;
                    DELETE FROM dbo.wallet_transaction WHERE user_id = @user_id;
                    DELETE FROM dbo.user_notification WHERE user_id = @user_id;
                    DELETE FROM dbo.[member] WHERE user_id = @user_id;
                    DELETE FROM dbo.[user] WHERE user_id = @user_id;
                `).catch(() => {});
            }
        }
        if (server) await new Promise((resolve) => server.close(resolve));
        if (pool) await pool.close();
    }
}

runTests();

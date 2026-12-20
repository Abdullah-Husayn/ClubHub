import http from 'http';
import jwt from 'jsonwebtoken';
import app from '../app.js';
import { getDbPool, sql } from '../src/config/db.js';

const JWT_SECRET = process.env.SESSION_SECRET || 'clubhub_super_secret_jwt_key_2026';

async function runRatingIntegrationTest() {
    let pool;
    let server;
    let previousRating = null;
    let memberId;
    let coachId;

    try {
        pool = await getDbPool();
        if (!pool) throw new Error('Database connection not available.');

        const memberRes = await pool.request()
            .query(`SELECT user_id, user_name FROM dbo.[user] WHERE email = 'alex@clubhub.com'`);
        const member = memberRes.recordset[0];
        if (!member) throw new Error('Demo member alex@clubhub.com was not found.');
        memberId = member.user_id;

        const coachRes = await pool.request()
            .query(`SELECT TOP 1 user_id FROM dbo.coach WHERE is_accepted = 1 ORDER BY user_id`);
        coachId = coachRes.recordset[0]?.user_id;
        if (!coachId) throw new Error('No accepted coach is available for the integration test.');

        const oldRatingRes = await pool.request()
            .input('member_id', sql.Int, memberId)
            .input('coach_id', sql.Int, coachId)
            .query(`
                SELECT score, comment, created_at
                FROM dbo.coach_rating
                WHERE member_id = @member_id AND coach_id = @coach_id
            `);
        previousRating = oldRatingRes.recordset[0] || null;

        server = http.createServer(app);
        await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
        const baseUrl = `http://127.0.0.1:${server.address().port}`;
        const memberToken = jwt.sign(
            { userId: memberId, user_id: memberId, role: 'member', username: member.user_name },
            JWT_SECRET,
            { expiresIn: '1h' },
        );

        async function submitRating(score, comment) {
            const response = await fetch(`${baseUrl}/api/member/ratings`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${memberToken}`,
                },
                body: JSON.stringify({ coachId, score, comment }),
            });
            if (response.status !== 200) {
                throw new Error(`Rating submission failed (${response.status}): ${JSON.stringify(await response.json())}`);
            }
            const result = await response.json();
            if (!result.rating ||
                result.rating.member_id !== memberId ||
                result.rating.coach_id !== coachId) {
                throw new Error('Rating submission did not return the saved rating.');
            }
            return result.rating;
        }

        await submitRating(2, 'Initial rating integration test.');
        const updatedRating = await submitRating(4, 'Updated rating integration test.');
        if (updatedRating.score !== 4 ||
            updatedRating.comment !== 'Updated rating integration test.') {
            throw new Error('Rating submission did not return the updated values.');
        }

        const memberDashboardRes = await fetch(`${baseUrl}/api/member/dashboard`, {
            headers: { Authorization: `Bearer ${memberToken}` },
        });
        const memberDashboard = await memberDashboardRes.json();
        const savedRatings = memberDashboard.dashboard?.ratings?.filter(
            (rating) => rating.coachId === coachId,
        ) || [];
        if (savedRatings.length !== 1 || savedRatings[0].score !== 4 ||
            savedRatings[0].comment !== 'Updated rating integration test.') {
            throw new Error('Edited rating was not returned from the member dashboard.');
        }

        const coachToken = jwt.sign(
            { userId: coachId, user_id: coachId, role: 'coach' },
            JWT_SECRET,
            { expiresIn: '1h' },
        );
        const coachRatingsRes = await fetch(`${baseUrl}/api/coach/ratings`, {
            headers: { Authorization: `Bearer ${coachToken}` },
        });
        const coachRatings = await coachRatingsRes.json();
        if (coachRatingsRes.status !== 200 ||
            !coachRatings.ratings?.some((rating) =>
                rating.score === 4 && rating.comment === 'Updated rating integration test.',
            )) {
            throw new Error('The coach could not read the member-submitted rating.');
        }

        console.log('Member rating create/edit persisted and appeared in the coach dashboard.');
    } finally {
        try {
            if (pool && memberId && coachId) {
                const request = pool.request()
                    .input('member_id', sql.Int, memberId)
                    .input('coach_id', sql.Int, coachId);
                if (previousRating) {
                    await request
                        .input('score', sql.Int, previousRating.score)
                        .input('comment', sql.NVarChar(500), previousRating.comment)
                        .input('created_at', sql.DateTime2, previousRating.created_at)
                        .query(`
                            UPDATE dbo.coach_rating
                            SET score = @score, comment = @comment, created_at = @created_at
                            WHERE member_id = @member_id AND coach_id = @coach_id
                        `);
                } else {
                    await request.query(`
                        DELETE FROM dbo.coach_rating
                        WHERE member_id = @member_id AND coach_id = @coach_id
                    `);
                }
            }
        } finally {
            if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
            if (pool) await pool.close();
        }
    }
}

runRatingIntegrationTest().catch((error) => {
    console.error('Member rating integration test failed:', error.message);
    process.exitCode = 1;
});

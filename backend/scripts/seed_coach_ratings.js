import { pathToFileURL } from 'url';
import { getDbPool, sql } from '../src/config/db.js';

const legacyReviewComments = [
    'Amazing coach, very patient and professional!',
    'Learned so much in a short time. Highly recommend!',
    'Great sessions, clear instructions.',
    'Best coach at ClubHub!',
    'Very knowledgeable. Looking forward to the next program.',
];

export async function seedCoachRatings(pool) {
    const [coachesRes, membersRes] = await Promise.all([
        pool.request().query(`
            SELECT c.user_id
            FROM dbo.coach c
            WHERE c.is_accepted = 1
        `),
        pool.request().query(`
            SELECT m.user_id, u.user_name
            FROM dbo.[member] m
            JOIN dbo.[user] u ON u.user_id = m.user_id
            WHERE u.user_name IN ('omar_k', 'nour_h', 'youssef_a', 'menna_s', 'karim_f')
        `),
    ]);

    if (coachesRes.recordset.length === 0) {
        throw new Error('No accepted coaches found. Seed or approve coaches before adding demo ratings.');
    }

    const membersByName = new Map(
        membersRes.recordset.map((member) => [member.user_name, member.user_id]),
    );
    const demoMembers = ['omar_k', 'nour_h'].map((username) => membersByName.get(username));
    if (demoMembers.some((memberId) => !memberId)) {
        throw new Error('Demo rating members are missing. Run the coach dashboard seed first.');
    }

    const legacyMemberIds = ['omar_k', 'nour_h', 'youssef_a', 'menna_s', 'karim_f']
        .map((username) => membersByName.get(username))
        .filter(Boolean);
    if (legacyMemberIds.length > 0) {
        const request = pool.request();
        legacyMemberIds.forEach((memberId, index) => {
            request.input(`legacy_member_${index}`, sql.Int, memberId);
        });
        await request.query(`
            DELETE FROM dbo.coach_rating
            WHERE member_id IN (${legacyMemberIds.map((_, index) => `@legacy_member_${index}`).join(', ')})
              AND comment IN (
                N'Amazing coach, very patient and professional!',
                N'Learned so much in a short time. Highly recommend!',
                N'Great sessions, clear instructions.',
                N'Best coach at ClubHub!',
                N'Very knowledgeable. Looking forward to the next program.'
              );
        `);
    }

    const demoReviews = [
        { memberId: demoMembers[0], comment: 'Demo rating: coaching sessions could be improved.' },
        { memberId: demoMembers[1], comment: 'Demo rating: room for improvement in the training program.' },
    ];

    for (const coach of coachesRes.recordset) {
        for (const review of demoReviews) {
            await pool.request()
                .input('member_id', sql.Int, review.memberId)
                .input('coach_id', sql.Int, coach.user_id)
                .input('comment', sql.NVarChar(500), review.comment)
                .query(`
                    IF NOT EXISTS (
                        SELECT 1 FROM dbo.coach_rating
                        WHERE member_id = @member_id AND coach_id = @coach_id
                    )
                    BEGIN
                        INSERT INTO dbo.coach_rating (member_id, coach_id, score, comment)
                        VALUES (@member_id, @coach_id, 2, @comment);
                    END;
                `);
        }
    }

    const ratingCountsRes = await pool.request().query(`
        SELECT c.user_id AS coach_id, COUNT(cr.member_id) AS rating_count
        FROM dbo.coach c
        LEFT JOIN dbo.coach_rating cr ON cr.coach_id = c.user_id
        WHERE c.is_accepted = 1
        GROUP BY c.user_id
    `);
    const coachesBelowMinimum = ratingCountsRes.recordset.filter((coach) => coach.rating_count < 2);
    if (coachesBelowMinimum.length > 0) {
        throw new Error(`Could not ensure two ratings for coach IDs: ${coachesBelowMinimum.map((coach) => coach.coach_id).join(', ')}`);
    }

    console.log(`Verified at least two database ratings for ${ratingCountsRes.recordset.length} accepted coaches.`);
}

async function run() {
    let pool;
    try {
        pool = await getDbPool();
        if (!pool) throw new Error('Database connection not available.');
        await seedCoachRatings(pool);
    } catch (error) {
        console.error('Coach rating seed failed:', error.message);
        process.exitCode = 1;
    } finally {
        if (pool) await pool.close();
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    run();
}

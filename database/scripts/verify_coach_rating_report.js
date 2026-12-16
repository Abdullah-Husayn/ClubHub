import { getDbPool, sql } from '../../backend/src/config/db.js';

async function verifyCoachRatingReport() {
    const pool = await getDbPool();
    if (!pool) throw new Error('Could not connect to the configured SQL Server database.');
    try {
        const admin = await pool.request().query('SELECT TOP (1) user_id FROM dbo.[admin] ORDER BY user_id;');
        const adminId = admin.recordset[0]?.user_id;
        if (!adminId) throw new Error('No admin account found.');

        const direct = await pool.request().query(`
            SELECT COUNT(*) AS score_count, SUM(score) AS score_sum,
                   AVG(CAST(score AS DECIMAL(10,4))) AS database_average
            FROM dbo.coach_rating;
            SELECT score, COUNT(*) AS rows_at_score
            FROM dbo.coach_rating GROUP BY score ORDER BY score;
        `);
        let reportScores = [];
        let reportError = null;
        try {
            const report = await pool.request().input('admin_id', sql.Int, adminId).execute('dbo.sp_admin_reports');
            reportScores = (report.recordsets[6] || []).map((row) => Number(row.score));
        } catch (error) {
            reportError = error.message;
        }

        console.log(JSON.stringify({
            reportRowCount: reportScores.length,
            reportScoreSum: reportScores.reduce((sum, score) => sum + score, 0),
            reportAverage: reportScores.length ? reportScores.reduce((sum, score) => sum + score, 0) / reportScores.length : 0,
            reportError,
            databaseAggregate: direct.recordsets[0]?.[0],
            databaseScoreCounts: direct.recordsets[1],
        }, null, 2));
    } finally {
        await pool.close();
    }
}

verifyCoachRatingReport().catch((error) => {
    console.error(`Coach rating report verification failed: ${error.message}`);
    process.exitCode = 1;
});

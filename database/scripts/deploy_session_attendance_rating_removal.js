import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbPool, sql } from '../../backend/src/config/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.resolve(here, '../schema/028_remove_session_attendance_rating.sql');

async function deploy() {
    const pool = await getDbPool();
    if (!pool) throw new Error('Could not connect to the configured SQL Server database.');

    const transaction = new sql.Transaction(pool);
    try {
        await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        const batches = fs.readFileSync(migrationPath, 'utf8')
            .split(/^\s*GO\s*$/gim)
            .map((batch) => batch.trim())
            .filter(Boolean);
        for (const batch of batches) await new sql.Request(transaction).batch(batch);

        const verification = await new sql.Request(transaction).query(`
            SELECT COL_LENGTH(N'dbo.session_attendance', N'rating') AS rating_column_length;
        `);
        if (verification.recordset[0]?.rating_column_length != null) {
            throw new Error('Verification failed: dbo.session_attendance.rating still exists.');
        }

        await transaction.commit();
        console.log('Dropped dbo.session_attendance.rating; presence and attendance timestamps remain.');
    } catch (error) {
        try { await transaction.rollback(); } catch { /* transaction may already be rolled back */ }
        throw error;
    } finally {
        await pool.close();
    }
}

deploy().catch((error) => {
    console.error(`Session attendance rating migration failed: ${error.message}`);
    process.exitCode = 1;
});

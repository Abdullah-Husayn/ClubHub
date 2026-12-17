import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbPool } from '../../backend/src/config/db.js';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));

async function executeSqlFile(pool, relativePath) {
    const filePath = path.resolve(scriptDir, '..', relativePath);
    const sqlText = fs.readFileSync(filePath, 'utf8');
    const batches = sqlText.split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
    for (const batch of batches) await pool.request().batch(batch);
}

async function deploy() {
    let pool;
    try {
        pool = await getDbPool();
        if (!pool) throw new Error('Failed to acquire database pool.');

        // Update every procedure that reads or writes bookings before dropping the column.
        await executeSqlFile(pool, 'procedures/sp_book_court.sql');
        await executeSqlFile(pool, 'procedures/sp_admin_reports.sql');
        await executeSqlFile(pool, 'schema/030_remove_booking_duration.sql');
        const verification = await pool.request().query(`
            SELECT COL_LENGTH('dbo.booking', 'duration') AS duration_column_id;
        `);
        if (verification.recordset[0]?.duration_column_id !== null) {
            throw new Error('Verification failed: dbo.booking.duration still exists.');
        }
        console.log('Booking duration column removed; duration remains derivable from start_time and end_time.');
    } finally {
        if (pool) await pool.close();
    }
}

deploy().catch((error) => {
    console.error('Booking duration migration failed:', error.message);
    process.exitCode = 1;
});

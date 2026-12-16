import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbPool } from '../../backend/src/config/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const sqlFiles = [
    path.resolve(here, '../procedures/sp_schedule_maintenance.sql'),
    path.resolve(here, '../procedures/sp_get_courts.sql'),
    path.resolve(here, '../procedures/sp_update_court_maintenance.sql'),
    path.resolve(here, '../procedures/sp_manage_active_court_maintenance.sql'),
    path.resolve(here, '../procedures/sp_complete_expired_court_maintenance.sql'),
];

async function deploy() {
    const pool = await getDbPool();
    if (!pool) throw new Error('Could not connect to the configured SQL Server database.');
    try {
        for (const sqlFile of sqlFiles) {
            const batches = fs.readFileSync(sqlFile, 'utf8')
                .split(/^\s*GO\s*$/gim)
                .map((batch) => batch.trim())
                .filter(Boolean);
            for (const batch of batches) await pool.request().batch(batch);
            console.log(`${path.basename(sqlFile)} deployed.`);
        }
        const result = await pool.request().execute('dbo.sp_complete_expired_court_maintenance');
        console.log(`Completed ${Number(result.recordset?.[0]?.completed_count || 0)} expired maintenance records.`);
    } finally {
        await pool.close();
    }
}

deploy().catch((error) => {
    console.error(`Maintenance database deployment failed: ${error.message}`);
    process.exitCode = 1;
});

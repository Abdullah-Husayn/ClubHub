import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbPool } from '../../backend/src/config/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const sqlFiles = [
    path.resolve(here, '../schema/027_maintenance_cairo_wall_time.sql'),
    path.resolve(here, '../procedures/sp_schedule_maintenance.sql'),
    path.resolve(here, '../procedures/sp_get_courts.sql'),
    path.resolve(here, '../procedures/sp_update_court_maintenance.sql'),
    path.resolve(here, '../procedures/sp_manage_active_court_maintenance.sql'),
    path.resolve(here, '../procedures/sp_sync_court_maintenance_status.sql'),
    path.resolve(here, '../procedures/sp_get_court_slots.sql'),
    path.resolve(here, '../procedures/sp_book_court.sql'),
    path.resolve(here, '../procedures/sp_add_coach_training_session.sql'),
    path.resolve(here, '../procedures/sp_reschedule_coach_training_session.sql'),
    path.resolve(here, '../procedures/sp_cancel_coach_training_session.sql'),
    path.resolve(here, '../procedures/sp_cancel_coach_training_program.sql'),
    path.resolve(here, '../procedures/sp_admin_reports.sql'),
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
        const result = await pool.request().execute('dbo.sp_sync_court_maintenance_status');
        console.log(`Synchronized ${Number(result.recordset?.[0]?.updated_count || 0)} maintenance records.`);
        const active = await pool.request().query(`
            SELECT maintenance_id, court_id, start_date, end_date, status
            FROM dbo.court_maintenance
            WHERE status = 'in_progress'
            ORDER BY start_date, maintenance_id;
        `);
        console.log(JSON.stringify({ activeMaintenance: active.recordset }));
    } finally {
        await pool.close();
    }
}

deploy().catch((error) => {
    console.error(`Maintenance database deployment failed: ${error.message}`);
    process.exitCode = 1;
});

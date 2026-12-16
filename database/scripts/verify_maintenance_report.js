import { getDbPool } from '../../backend/src/config/db.js';

async function verifyMaintenanceReport() {
    const pool = await getDbPool();
    if (!pool) throw new Error('Could not connect to the configured SQL Server database.');

    try {
        const result = await pool.request().query(`
            SELECT maintenance_id,
                   CAST(DATEDIFF(MINUTE, start_date, end_date) / 60.0 AS DECIMAL(10,2)) AS duration_hours,
                   status
            FROM dbo.court_maintenance
            ORDER BY start_date DESC, maintenance_id DESC;
        `);
        const rows = result.recordset;
        const durations = rows.map((row) => Number(row.duration_hours || 0));
        const avg = durations.length
            ? durations.reduce((sum, duration) => sum + duration, 0) / durations.length
            : 0;

        console.log(JSON.stringify({
            maintenanceRecords: rows,
            count: rows.length,
            calculatedAverageHours: avg,
            displayedAverageHours: `${avg.toFixed(1)}h`,
        }, null, 2));
    } finally {
        await pool.close();
    }
}

verifyMaintenanceReport().catch((error) => {
    console.error(`Maintenance report verification failed: ${error.message}`);
    process.exitCode = 1;
});

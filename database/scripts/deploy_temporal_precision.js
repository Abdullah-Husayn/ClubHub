import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbPool, sql } from '../../backend/src/config/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.resolve(here, '../schema/026_temporal_precision_seconds.sql');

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

        const check = await new sql.Request(transaction).query(`
            SELECT s.name AS schema_name, t.name AS table_name, c.name AS column_name,
                   ty.name AS type_name, c.scale
            FROM sys.columns c
            JOIN sys.tables t ON t.object_id = c.object_id
            JOIN sys.schemas s ON s.schema_id = t.schema_id
            JOIN sys.types ty ON ty.user_type_id = c.user_type_id
            WHERE s.name = N'dbo' AND ty.name IN (N'time', N'datetime2')
              AND c.scale > 0
            ORDER BY t.name, c.column_id;
        `);
        if (check.recordset.length) {
            throw new Error(`Temporal columns still have fractional precision: ${JSON.stringify(check.recordset)}`);
        }

        const bookingIndex = await new sql.Request(transaction).query(`
            SELECT i.name, i.filter_definition
            FROM sys.indexes i
            WHERE i.object_id = OBJECT_ID(N'dbo.booking')
              AND i.name = N'UQ_Booking_Court_Slot_Confirmed';
        `);
        if (bookingIndex.recordset.length !== 1) {
            throw new Error('The confirmed booking slot uniqueness index was not restored.');
        }

        await transaction.commit();
        console.log('Temporal columns now use whole-second precision (TIME(0)/DATETIME2(0)).');
        console.log('Confirmed booking slot uniqueness index is present.');
    } catch (error) {
        try { await transaction.rollback(); } catch { /* transaction may already be rolled back */ }
        throw error;
    } finally {
        await pool.close();
    }
}

deploy().catch((error) => {
    console.error(`Temporal precision deployment failed: ${error.message}`);
    process.exitCode = 1;
});

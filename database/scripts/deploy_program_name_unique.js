import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbPool, sql } from '../../backend/src/config/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.resolve(here, '../schema/029_unique_program_name_per_coach.sql');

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

        const result = await new sql.Request(transaction).query(`
            SELECT i.name, i.is_unique
            FROM sys.indexes i
            WHERE i.object_id = OBJECT_ID(N'dbo.training_program')
              AND i.name = N'UQ_TrainingProgram_Coach_Title';
        `);
        if (result.recordset.length !== 1 || !result.recordset[0].is_unique) {
            throw new Error('Verification failed: unique coach/program-name index is missing.');
        }

        await transaction.commit();
        console.log('Verified: a coach cannot create two programs with the same name.');
    } catch (error) {
        try { await transaction.rollback(); } catch { /* transaction may already be rolled back */ }
        throw error;
    } finally {
        await pool.close();
    }
}

deploy().catch((error) => {
    console.error(`Program name uniqueness deployment failed: ${error.message}`);
    process.exitCode = 1;
});

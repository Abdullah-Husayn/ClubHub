import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbPool, sql } from '../../backend/src/config/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const files = [
    '../procedures/sp_add_coach_training_session.sql',
    '../procedures/sp_reschedule_coach_training_session.sql',
];

async function deploy() {
    const pool = await getDbPool();
    if (!pool) throw new Error('Could not connect to the configured SQL Server database.');

    const transaction = new sql.Transaction(pool);
    try {
        await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        for (const relativeFile of files) {
            const fullPath = path.resolve(here, relativeFile);
            const batches = fs.readFileSync(fullPath, 'utf8')
                .split(/^\s*GO\s*$/gim)
                .map((batch) => batch.trim())
                .filter(Boolean);
            for (const batch of batches) await new sql.Request(transaction).batch(batch);
            console.log(`${path.basename(fullPath)} deployed.`);
        }

        const verification = await new sql.Request(transaction).query(`
            SELECT OBJECT_DEFINITION(OBJECT_ID('dbo.sp_add_coach_training_session')) AS add_definition,
                   OBJECT_DEFINITION(OBJECT_ID('dbo.sp_reschedule_coach_training_session')) AS reschedule_definition;
        `);
        for (const [name, definition] of Object.entries(verification.recordset[0] || {})) {
            if (!definition || /DATEPART\s*\(\s*HOUR[^\n]*<\s*8/i.test(definition)) {
                throw new Error(`The 8 AM restriction is still present in ${name}.`);
            }
        }

        await transaction.commit();
        console.log('Both coach session procedures allow starts from midnight through 11 PM.');
    } catch (error) {
        try { await transaction.rollback(); } catch { /* transaction may already be rolled back */ }
        throw error;
    } finally {
        await pool.close();
    }
}

deploy().catch((error) => {
    console.error(`Coach session hours deployment failed: ${error.message}`);
    process.exitCode = 1;
});

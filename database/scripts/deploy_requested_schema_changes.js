import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbPool, sql } from '../../backend/src/config/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const files = [
    '../schema/024_normalize_training_program.sql',
    '../schema/023_remove_tournament_format.sql',
    '../schema/025_remove_wallet_transaction_status.sql',
    '../procedures/sp_add_coach_training_session.sql',
    '../procedures/sp_reschedule_coach_training_session.sql',
    '../procedures/sp_cancel_coach_training_session.sql',
    '../procedures/sp_cancel_coach_training_program.sql',
    '../procedures/sp_manage_sports.sql',
    '../procedures/sp_admin_tournament_management.sql',
    '../procedures/sp_tournament_create.sql',
    '../procedures/sp_tournament_get.sql',
    '../procedures/sp_tournament_list.sql',
    '../procedures/sp_team_lifecycle.sql',
    '../procedures/sp_tournament_team_membership.sql',
    '../procedures/sp_cancel_booking.sql',
    '../procedures/sp_coach_wallet_topup.sql',
    '../procedures/sp_admin_wallet.sql',
    '../procedures/sp_admin_credit_wallet.sql',
    '../procedures/sp_admin_reports.sql',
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
            console.log(`Deploying ${path.basename(fullPath)} (${batches.length} batches)`);
            for (const batch of batches) {
                await new sql.Request(transaction).batch(batch);
            }
        }
        await transaction.commit();
        const verification = await pool.request().query(`
            SELECT
                OBJECT_ID('dbo.tournament', 'U') AS tournament_table,
                COL_LENGTH('dbo.tournament', 'format') AS tournament_format_column,
                OBJECT_ID('dbo.training_program', 'U') AS training_program_table,
                COL_LENGTH('dbo.training_program', 'sport_id') AS program_sport_column,
                COL_LENGTH('dbo.training_program', 'cancelled_at') AS program_cancelled_at_column,
                OBJECT_ID('dbo.wallet_transaction', 'U') AS wallet_transaction_table,
                COL_LENGTH('dbo.wallet_transaction', 'status') AS wallet_status_column,
                OBJECT_ID('dbo.program_cancellation', 'U') AS program_cancellation_table;
        `);
        const schema = verification.recordset[0];
        if (schema.tournament_table === null || schema.training_program_table === null
            || schema.wallet_transaction_table === null || schema.tournament_format_column !== null || schema.program_sport_column !== null
            || schema.program_cancelled_at_column !== null || schema.wallet_status_column !== null
            || schema.program_cancellation_table === null) {
            throw new Error('Schema verification failed after deployment.');
        }
        console.log('Requested schema changes deployed and verified:', JSON.stringify(schema));
    } catch (error) {
        try { await transaction.rollback(); } catch { /* transaction may already be rolled back */ }
        throw error;
    } finally {
        await pool.close();
    }
}

deploy().catch((error) => {
    console.error(`Focused database deployment failed: ${error.message}`);
    process.exitCode = 1;
});

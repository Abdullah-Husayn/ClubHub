import { getDbPool } from '../../backend/src/config/db.js';

async function verify() {
    const pool = await getDbPool();
    if (!pool) throw new Error('Could not connect to the configured SQL Server database.');
    try {
        const result = await pool.request().query(`
            SELECT
                OBJECT_ID('dbo.tournament', 'U') AS tournament_table,
                COL_LENGTH('dbo.tournament', 'format') AS tournament_format_column,
                OBJECT_ID('dbo.training_program', 'U') AS training_program_table,
                COL_LENGTH('dbo.training_program', 'sport_id') AS program_sport_column,
                COL_LENGTH('dbo.training_program', 'cancelled_at') AS program_cancelled_at_column,
                OBJECT_ID('dbo.program_cancellation', 'U') AS program_cancellation_table,
                OBJECT_ID('dbo.wallet_transaction', 'U') AS wallet_transaction_table,
                COL_LENGTH('dbo.wallet_transaction', 'status') AS wallet_status_column,
                CASE WHEN OBJECT_DEFINITION(OBJECT_ID('dbo.sp_admin_get_tournament_data')) LIKE '%t.format%' THEN 1 ELSE 0 END AS admin_tournament_proc_has_format,
                CASE WHEN OBJECT_DEFINITION(OBJECT_ID('dbo.sp_cancel_coach_training_program')) LIKE '%program_cancellation%' THEN 1 ELSE 0 END AS program_cancel_proc_uses_log,
                CASE WHEN OBJECT_DEFINITION(OBJECT_ID('dbo.sp_admin_wallet_history')) LIKE '%status%' THEN 1 ELSE 0 END AS wallet_history_proc_has_status;
        `);
        console.log(JSON.stringify(result.recordset[0]));
        const procedure = await pool.request().query(`
            SELECT OBJECT_DEFINITION(OBJECT_ID('dbo.sp_add_coach_training_session')) AS definition;
        `);
        const validationLines = String(procedure.recordset[0]?.definition || '')
            .split(/\r?\n/)
            .filter((line) => /INVALID_SESSION_TIME|DATEPART\(HOUR|<\s*8|24/.test(line));
        console.log('Live add-session validation:', validationLines.join('\n'));
    } finally {
        await pool.close();
    }
}

verify().catch((error) => {
    console.error(`Schema verification failed: ${error.message}`);
    process.exitCode = 1;
});

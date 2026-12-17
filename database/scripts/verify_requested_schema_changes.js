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
        const temporalColumns = await pool.request().query(`
            SELECT s.name AS schema_name, t.name AS table_name, c.name AS column_name,
                   ty.name AS type_name, c.scale, c.is_nullable,
                   CASE WHEN dc.object_id IS NULL THEN 0 ELSE 1 END AS has_default,
                   (SELECT COUNT(*) FROM sys.index_columns ic
                    WHERE ic.object_id = c.object_id AND ic.column_id = c.column_id) AS index_count
            FROM sys.columns c
            JOIN sys.tables t ON t.object_id = c.object_id
            JOIN sys.schemas s ON s.schema_id = t.schema_id
            JOIN sys.types ty ON ty.user_type_id = c.user_type_id
            LEFT JOIN sys.default_constraints dc
              ON dc.parent_object_id = c.object_id AND dc.parent_column_id = c.column_id
            WHERE ty.name IN ('time', 'datetime2', 'datetimeoffset', 'smalldatetime', 'datetime')
            ORDER BY s.name, t.name, c.column_id;
        `);
        console.log('Temporal database columns:', JSON.stringify(temporalColumns.recordset));
        const temporalIndexes = await pool.request().query(`
            SELECT s.name AS schema_name, t.name AS table_name, i.name AS index_name,
                   i.type_desc, i.is_unique, i.is_primary_key, i.is_unique_constraint,
                   i.filter_definition, c.name AS column_name, ic.key_ordinal, ic.is_included_column
            FROM sys.indexes i
            JOIN sys.tables t ON t.object_id = i.object_id
            JOIN sys.schemas s ON s.schema_id = t.schema_id
            JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
            JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            JOIN sys.types ty ON ty.user_type_id = c.user_type_id
            WHERE i.index_id > 0 AND ty.name IN ('time', 'datetime2', 'datetimeoffset', 'smalldatetime', 'datetime')
            ORDER BY s.name, t.name, i.name, ic.key_ordinal;
        `);
        console.log('Indexes on temporal database columns:', JSON.stringify(temporalIndexes.recordset));
    } finally {
        await pool.close();
    }
}

verify().catch((error) => {
    console.error(`Schema verification failed: ${error.message}`);
    process.exitCode = 1;
});

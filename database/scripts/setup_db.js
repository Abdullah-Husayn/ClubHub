import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sql from 'mssql';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
const backendEnvPath = path.resolve(here, '../../backend/.env');
const rootEnvPath = path.resolve(here, '../../.env');

if (fs.existsSync(backendEnvPath)) dotenv.config({ path: backendEnvPath });
else if (fs.existsSync(rootEnvPath)) dotenv.config({ path: rootEnvPath });
else dotenv.config();

const databaseName = process.env.DB_NAME || 'clubhub';
const isRemote = process.env.DB_HOST
    && !process.env.DB_HOST.includes('localhost')
    && !process.env.DB_HOST.includes('127.0.0.1');
const connection = {
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD || 'Password123!',
    server: process.env.DB_HOST || 'localhost',
    port: Number.parseInt(process.env.DB_PORT || '1433', 10),
    options: {
        encrypt: Boolean(isRemote),
        trustServerCertificate: true,
        enableArithAbort: true,
    },
};

const splitBatches = (sqlText) => sqlText
    .split(/^\s*GO\s*$/gim)
    .map((batch) => batch.trim())
    .filter(Boolean);

async function executeSqlFile(pool, absolutePath) {
    const sqlText = fs.readFileSync(absolutePath, 'utf8');
    for (const batch of splitBatches(sqlText)) {
        await pool.request().batch(batch);
    }
}

async function dropExistingProjectSchema(pool) {
    await pool.request().batch(`
        DECLARE @drop_sql NVARCHAR(MAX) = N'';
        SELECT @drop_sql += N'DROP PROCEDURE ' + QUOTENAME(s.name) + N'.' + QUOTENAME(p.name) + N';' + CHAR(10)
        FROM sys.procedures p
        JOIN sys.schemas s ON s.schema_id = p.schema_id
        WHERE p.is_ms_shipped = 0 AND s.name = N'dbo';
        IF LEN(@drop_sql) > 0 EXEC sys.sp_executesql @drop_sql;

        SET @drop_sql = N'';
        SELECT @drop_sql += N'ALTER TABLE ' + QUOTENAME(OBJECT_SCHEMA_NAME(fk.parent_object_id)) + N'.'
            + QUOTENAME(OBJECT_NAME(fk.parent_object_id)) + N' DROP CONSTRAINT ' + QUOTENAME(fk.name) + N';' + CHAR(10)
        FROM sys.foreign_keys fk;
        IF LEN(@drop_sql) > 0 EXEC sys.sp_executesql @drop_sql;

        SET @drop_sql = N'';
        SELECT @drop_sql += N'DROP TABLE ' + QUOTENAME(SCHEMA_NAME(t.schema_id)) + N'.' + QUOTENAME(t.name) + N';' + CHAR(10)
        FROM sys.tables t WHERE t.is_ms_shipped = 0;
        IF LEN(@drop_sql) > 0 EXEC sys.sp_executesql @drop_sql;
    `);
}

async function ensureDatabaseExists() {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(databaseName)) {
        throw new Error('DB_NAME may contain only letters, digits, underscores, and hyphens.');
    }

    const masterPool = await new sql.ConnectionPool({ ...connection, database: 'master' }).connect();
    try {
        const result = await masterPool.request()
            .input('database_name', sql.NVarChar(128), databaseName)
            .query('SELECT DB_ID(@database_name) AS database_id;');

        if (result.recordset[0]?.database_id == null) {
            await masterPool.request().batch(`CREATE DATABASE [${databaseName}];`);
            console.log(`Created database [${databaseName}].`);
        }
    } finally {
        await masterPool.close();
    }
}

async function setupDatabase() {
    let pool;
    try {
        console.log(`Preparing ClubHub database [${databaseName}]...`);
        await ensureDatabaseExists();
        pool = await new sql.ConnectionPool({ ...connection, database: databaseName }).connect();

        if (process.env.DB_REBUILD_SCHEMA === 'true') {
            console.log('Rebuilding all ClubHub tables and stored procedures...');
            await dropExistingProjectSchema(pool);
        }

        const schemaDirectory = path.resolve(here, '../schema');
        for (const schemaFile of [
            '001_sport.sql',
            '002_user.sql',
            '003_admin.sql',
            '004_coach.sql',
            '005_member.sql',
            '006_referee.sql',
            '007_court.sql',
            '008_court_maintenance.sql',
            '009_membership_plan.sql',
            '010_member_membership.sql',
            '011_booking.sql',
            '012_booking_cancellation.sql',
            '013_wallet_transaction.sql',
            '014_training_program.sql',
            '015_program_cancellation.sql',
            '016_training_session.sql',
            '017_session_attendance.sql',
            '018_program_enrollment.sql',
            '019_coach_rating.sql',
            '020_team.sql',
            '021_team_member.sql',
            '022_tournament.sql',
            '023_team_join_request.sql',
            '024_tournament_cancellation.sql',
            '025_match.sql',
            '026_notification.sql',
            '027_user_notification.sql',
            '028_tournament_wallet_operation.sql',
        ]) {
            await executeSqlFile(pool, path.join(schemaDirectory, schemaFile));
            console.log(`Created/verified schema: ${schemaFile}`);
        }

        // Retire tables from earlier database versions. These tables are not
        // part of the final schema and no current procedure depends on them.
        for (const legacyTable of [
            'app_schema_migrations',
            'tournament_wallet_ledger',
            'tournament_match_audit',
        ]) {
            await pool.request().input('table_name', sql.NVarChar(128), legacyTable).query(`
                DECLARE @qualified_name NVARCHAR(260) = QUOTENAME(N'dbo') + N'.' + QUOTENAME(@table_name);
                IF OBJECT_ID(@qualified_name, N'U') IS NOT NULL
                BEGIN
                    DECLARE @drop_statement NVARCHAR(300) = N'DROP TABLE ' + @qualified_name;
                    EXEC sys.sp_executesql @drop_statement;
                END;
            `);
            console.log(`Removed legacy table if present: dbo.${legacyTable}`);
        }

        const procedureDirectory = path.resolve(here, '../procedures');
        const procedureFiles = fs.readdirSync(procedureDirectory)
            .filter((fileName) => fileName.startsWith('sp_') && fileName.endsWith('.sql'))
            .sort((left, right) => left.localeCompare(right));

        for (const procedureFile of procedureFiles) {
            await executeSqlFile(pool, path.join(procedureDirectory, procedureFile));
            console.log(`Deployed procedures: ${procedureFile}`);
        }

        await pool.request().execute('dbo.sp_sync_training_program_status');
        console.log('Synchronized training program statuses.');

        const retiredProcedures = [
            'sp_team_create', 'sp_tournament_register_team',
            'sp_admin_register_tournament_team', 'sp_admin_remove_tournament_team',
            'sp_admin_create_team', 'sp_member_create_team', 'sp_member_leave_team',
            'sp_admin_get_pending_teams', 'sp_admin_decide_team',
            'sp_member_request_team_join', 'sp_member_decide_team_join',
            'sp_member_register_team_tournament', 'sp_admin_create_tournament_match',
            'sp_admin_record_match_result', 'sp_match_schedule', 'sp_match_record_result',
            'sp_admin_create_referee', 'sp_admin_set_referee_availability',
        ];
        for (const procedureName of retiredProcedures) {
            await pool.request().input('procedure_name', sql.NVarChar(128), procedureName).query(`
                DECLARE @qualified_name NVARCHAR(260) = N'dbo.' + QUOTENAME(@procedure_name);
                IF OBJECT_ID(@qualified_name, N'P') IS NOT NULL
                    EXEC(N'DROP PROCEDURE ' + @qualified_name);
            `);
        }

        console.log(`ClubHub schema and ${procedureFiles.length} procedure files are ready.`);
        console.log('Load demo data separately with `npm run seed-db` when desired.');
    } catch (error) {
        console.error(`Database setup failed: ${error.message}`);
        process.exitCode = 1;
    } finally {
        if (pool) await pool.close();
    }
}

setupDatabase();

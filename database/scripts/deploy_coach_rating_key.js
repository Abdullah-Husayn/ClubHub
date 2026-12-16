import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbPool, sql } from '../../backend/src/config/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const tournamentSchemaPath = path.resolve(here, '../schema/005_teams_and_tournaments.sql');
const tournamentReportSchemaPath = path.resolve(here, '../schema/015_tournament_winner_archive.sql');
const migrationPath = path.resolve(here, '../schema/016_coach_rating_composite_primary_key.sql');
const ratingProcedurePath = path.resolve(here, '../procedures/sp_save_coach_rating.sql');
const reportsProcedurePath = path.resolve(here, '../procedures/sp_admin_reports.sql');

async function deployCoachRatingKey() {
    const pool = await getDbPool();
    if (!pool) throw new Error('Could not connect to the configured SQL Server database.');

    try {
        for (const schemaPath of [tournamentSchemaPath, tournamentReportSchemaPath]) {
            const schemaBatches = fs.readFileSync(schemaPath, 'utf8')
                .split(/^\s*GO\s*$/gim)
                .map((batch) => batch.trim())
                .filter(Boolean);
            for (let index = 0; index < schemaBatches.length; index += 1) {
                try {
                    await pool.request().batch(schemaBatches[index]);
                } catch (error) {
                    const sqlMessage = error.precedingErrors?.map((item) => item.message).join(' | ')
                        || error.originalError?.precedingErrors?.map((item) => item.message).join(' | ')
                        || error.originalError?.info?.message
                        || JSON.stringify(error.originalError);
                    throw new Error(`${path.basename(schemaPath)} batch ${index + 1} failed: ${sqlMessage || error.message}`, { cause: error });
                }
            }
        }

        const batches = fs.readFileSync(migrationPath, 'utf8')
            .split(/^\s*GO\s*$/gim)
            .map((batch) => batch.trim())
            .filter(Boolean);

        for (const batch of batches) await pool.request().batch(batch);

        const ratingProcedureBatches = fs.readFileSync(ratingProcedurePath, 'utf8')
            .split(/^\s*GO\s*$/gim)
            .map((batch) => batch.trim())
            .filter(Boolean);
        for (const batch of ratingProcedureBatches) await pool.request().batch(batch);

        const reportsBatches = fs.readFileSync(reportsProcedurePath, 'utf8')
            .split(/^\s*GO\s*$/gim)
            .map((batch) => batch.trim())
            .filter(Boolean);
        for (const batch of reportsBatches) await pool.request().batch(batch);

        const result = await pool.request()
            .input('objectName', sql.NVarChar(256), 'dbo.coach_rating')
            .query(`
                SELECT c.name, c.is_identity, i.is_primary_key, ic.key_ordinal
                FROM sys.columns AS c
                LEFT JOIN sys.index_columns AS ic
                    ON ic.object_id = c.object_id AND ic.column_id = c.column_id
                LEFT JOIN sys.indexes AS i
                    ON i.object_id = ic.object_id AND i.index_id = ic.index_id
                WHERE c.object_id = OBJECT_ID(@objectName)
                  AND c.name IN ('rating_id', 'member_id', 'coach_id')
                ORDER BY c.column_id;
            `);

        const columns = result.recordset;
        const primaryKeyColumns = columns
            .filter((column) => column.is_primary_key)
            .sort((a, b) => a.key_ordinal - b.key_ordinal)
            .map((column) => column.name);

        if (columns.some((column) => column.name === 'rating_id')) {
            throw new Error('Verification failed: rating_id still exists.');
        }
        if (primaryKeyColumns.join(',') !== 'member_id,coach_id') {
            throw new Error(`Verification failed: unexpected primary key (${primaryKeyColumns.join(', ')}).`);
        }

        const adminResult = await pool.request().query(
            'SELECT TOP (1) user_id FROM dbo.[admin] ORDER BY user_id;',
        );
        const adminId = adminResult.recordset[0]?.user_id;
        if (!adminId) throw new Error('Could not verify reports: no admin account exists.');

        const reportsResult = await pool.request()
            .input('admin_id', sql.Int, adminId)
            .execute('dbo.sp_admin_reports');
        if (!reportsResult.recordsets || reportsResult.recordsets.length < 7) {
            throw new Error('Report procedure verification failed: expected report datasets were not returned.');
        }

        console.log('coach_rating migration and admin report procedure deployed and verified.');
        console.log(JSON.stringify({
            columns: columns.map(({ name, is_identity }) => ({ name, is_identity })),
            primaryKey: primaryKeyColumns,
            reportDatasetCount: reportsResult.recordsets.length,
            coachRatingRows: reportsResult.recordsets[6]?.length ?? 0,
        }));
    } finally {
        await pool.close();
    }
}

deployCoachRatingKey().catch((error) => {
    console.error(`Coach rating migration failed: ${error.message}`);
    process.exitCode = 1;
});

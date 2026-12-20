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

        const schemaDirectory = path.resolve(here, '../schema');
        for (const schemaFile of [
            '001_users_and_roles.sql',
            '002_courts_and_maintenance.sql',
            '003_memberships_and_bookings.sql',
            '004_training_programs.sql',
            '005_teams_and_tournaments.sql',
            '006_notifications.sql',
        ]) {
            await executeSqlFile(pool, path.join(schemaDirectory, schemaFile));
            console.log(`Created/verified schema: ${schemaFile}`);
        }

        const procedureDirectory = path.resolve(here, '../procedures');
        const procedureFiles = fs.readdirSync(procedureDirectory)
            .filter((fileName) => fileName.startsWith('sp_') && fileName.endsWith('.sql'))
            .sort((left, right) => left.localeCompare(right));

        for (const procedureFile of procedureFiles) {
            await executeSqlFile(pool, path.join(procedureDirectory, procedureFile));
            console.log(`Deployed procedures: ${procedureFile}`);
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

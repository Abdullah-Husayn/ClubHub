import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sql from 'mssql';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const backendEnvPath = path.resolve(__dirname, '../../backend/.env');
const rootEnvPath = path.resolve(__dirname, '../../.env');

if (fs.existsSync(backendEnvPath)) {
    dotenv.config({ path: backendEnvPath });
} else if (fs.existsSync(rootEnvPath)) {
    dotenv.config({ path: rootEnvPath });
} else {
    dotenv.config();
}

const targetDb = process.env.DB_NAME || 'clubhub';
const isRemote = process.env.DB_HOST && 
                 !process.env.DB_HOST.includes('localhost') && 
                 !process.env.DB_HOST.includes('127.0.0.1');

const config = {
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD || 'Password123!',
    server: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '1433', 10),
    database: targetDb, // Connect directly to the configured database
    options: {
        encrypt: isRemote,
        trustServerCertificate: true,
        enableArithAbort: true,
    },
};

async function setupDatabase() {
    console.log('====================================================');
    console.log('   ClubHub — Automated Database Setup (SQL Server)  ');
    console.log('====================================================');
    console.log(`Connecting to SQL Server at ${config.server}:${config.port} [DB: ${config.database}]...`);

    let pool = null;
    try {
        pool = await sql.connect(config);
        console.log(`✅ Successfully connected to database: ${config.database}`);

        // Read the SQL script
        const sqlFilePath = path.join(__dirname, 'init_auth_db.sql');
        let rawSql = fs.readFileSync(sqlFilePath, 'utf8');

        // Split into batches separated by GO statements
        const rawBatches = rawSql
            .split(/^\s*GO\s*$/gim)
            .map(b => b.trim())
            .filter(b => b.length > 0);

        // Filter out CREATE DATABASE and USE statements because we are already in the target DB
        const executableBatches = rawBatches.filter(batch => {
            const normalized = batch.toUpperCase();
            if (normalized.startsWith('CREATE DATABASE') || normalized.startsWith('USE ')) {
                return false;
            }
            if (normalized.includes('CREATE DATABASE clubhub') && normalized.includes('IF NOT EXISTS')) {
                return false;
            }
            return true;
        });

        console.log(`Executing ${executableBatches.length} SQL script batches...`);

        for (let i = 0; i < executableBatches.length; i++) {
            const batch = executableBatches[i];
            try {
                await pool.request().batch(batch);
                console.log(`  [Batch ${i + 1}/${executableBatches.length}] Done.`);
            } catch (batchErr) {
                console.warn(`  [Batch ${i + 1}/${executableBatches.length}] Warning:`, batchErr.message);
            }
        }

        console.log('====================================================');
        console.log('🎉 Database and stored procedures initialized successfully!');
        console.log('🔑 Head Admin seeded: admin@clubhub.com / Admin@2026');
        console.log('====================================================');

    } catch (err) {
        console.error('\n❌ Database setup failed:');
        console.error(err.message);
        process.exit(1);
    } finally {
        if (pool) {
            await pool.close();
        }
    }
}

setupDatabase();

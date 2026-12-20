import sql from 'mssql';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// Resolve directory of current file
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Look for .env in backend/ or root
const backendEnv = path.resolve(__dirname, '../../.env');
const rootEnv = path.resolve(__dirname, '../../../.env');

if (fs.existsSync(backendEnv)) {
    dotenv.config({ path: backendEnv });
} else if (fs.existsSync(rootEnv)) {
    dotenv.config({ path: rootEnv });
} else {
    dotenv.config();
}

/**
 * ============================================================================
 * DATABASE CONFIGURATION (Microsoft SQL Server)
 * ============================================================================
 */
const isRemote = process.env.DB_HOST && 
                 !process.env.DB_HOST.includes('localhost') && 
                 !process.env.DB_HOST.includes('127.0.0.1');

const dbConfig = {
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD || 'Password123!',
    server: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '1433', 10),
    database: process.env.DB_NAME || 'clubhub',
    connectionTimeout: 30000,
    requestTimeout: 30000,
    options: {
        encrypt: isRemote,            // Enable SSL encryption for remote cloud hosts
        trustServerCertificate: true,
        enableArithAbort: true,
    },
    pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000,
    },
};

let pool = null;

/**
 * Connect to SQL Server
 */
export async function getDbPool() {
    if (pool && pool.connected) {
        return pool;
    }

    try {
        pool = await sql.connect(dbConfig);
        console.log(`✅ Connected to SQL Server [${dbConfig.server}] -> Database: [${dbConfig.database}]`);
        return pool;
    } catch (error) {
        console.warn('⚠️ SQL Server connection failed:', error.message);
        console.warn('👉 Note for developers: Make sure database host/credentials in .env are correct.');
        pool = null;
        return null;
    }
}

/**
 * Helper to check if database is live
 */
export function isDbConnected() {
    return Boolean(pool && pool.connected);
}

export { sql };

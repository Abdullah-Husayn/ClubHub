import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDbPool } from '../../backend/src/config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function executeSqlFile(pool, relativeFilePath) {
    const fullPath = path.resolve(__dirname, '..', relativeFilePath);
    console.log(`\nExecuting file: ${relativeFilePath}...`);
    const rawSql = fs.readFileSync(fullPath, 'utf8');

    // Split batches by GO statements
    const batches = rawSql
        .split(/^\s*GO\s*$/gim)
        .map(b => b.trim())
        .filter(b => b.length > 0);

    for (let i = 0; i < batches.length; i++) {
        const batch = batches[i];
        try {
            await pool.request().batch(batch);
            console.log(`  [Batch ${i + 1}/${batches.length}] Done.`);
        } catch (err) {
            console.error(`  [Batch ${i + 1}/${batches.length}] Error:`, err.message);
            throw err;
        }
    }
}

async function run() {
    let pool = null;
    try {
        console.log('Connecting via getDbPool()...');
        pool = await getDbPool();
        if (!pool) {
            throw new Error('Failed to acquire database pool.');
        }

        // 1. Run migration 007
        await executeSqlFile(pool, 'schema/007_slot_holds_and_booking_updates.sql');

        // 2. Run procedures sp_slot_holds
        await executeSqlFile(pool, 'procedures/sp_slot_holds.sql');

        // 3. Add team ownership, approvals, and member join-request procedures
        await executeSqlFile(pool, 'schema/008_team_lifecycle.sql');
        await executeSqlFile(pool, 'procedures/sp_team_lifecycle.sql');

        // 4. Run admin tournament workspace procedures
        await executeSqlFile(pool, 'procedures/sp_admin_tournament_management.sql');

        // 5. Run seed 004
        await executeSqlFile(pool, 'seed/004_court_booking_seed.sql');

        console.log('\n🎉 All database schema updates, stored procedures, and seed data deployed successfully!');
    } catch (err) {
        console.error('❌ Deployment error:', err.message);
        process.exit(1);
    } finally {
        if (pool) {
            await pool.close();
        }
    }
}

run();

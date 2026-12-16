import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDbPool } from '../src/config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function deployCoachWalletTopupProcedure() {
    let pool;
    try {
        pool = await getDbPool();
        if (!pool) throw new Error('Database connection not available.');

        const procedurePath = path.resolve(
            __dirname,
            '../../database/procedures/sp_coach_wallet_topup.sql',
        );
        const batches = fs.readFileSync(procedurePath, 'utf8')
            .split(/^\s*GO\s*$/gim)
            .map((batch) => batch.trim())
            .filter(Boolean);

        for (const batch of batches) {
            await pool.request().batch(batch);
        }
        console.log('Deployed dbo.sp_coach_wallet_topup.');
    } catch (error) {
        console.error('Coach wallet top-up procedure deployment failed:', error.message);
        process.exitCode = 1;
    } finally {
        if (pool) await pool.close();
    }
}

deployCoachWalletTopupProcedure();

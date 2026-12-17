import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbPool } from '../../backend/src/config/db.js';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const sqlPath = path.resolve(scriptDir, '..', 'procedures', 'sp_enroll_training_program.sql');

async function deploy() {
    let pool;
    try {
        pool = await getDbPool();
        if (!pool) throw new Error('Failed to acquire database pool.');

        const sqlText = fs.readFileSync(sqlPath, 'utf8');
        const batches = sqlText.split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of batches) await pool.request().batch(batch);
        console.log('Training program enrollment discount procedure deployed.');
    } finally {
        if (pool) await pool.close();
    }
}

deploy().catch((error) => {
    console.error('Training program discount deployment failed:', error.message);
    process.exitCode = 1;
});

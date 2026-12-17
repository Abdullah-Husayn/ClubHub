import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbPool } from '../../backend/src/config/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const sqlFiles = [
    '../schema/011_wallet_transactions.sql',
    '../schema/021_wallet_transaction_english_only.sql',
    '../schema/024_normalize_training_program.sql',
    '../schema/025_remove_wallet_transaction_status.sql',
    '../schema/022_training_session_paid_amount.sql',
    'sp_add_coach_training_session.sql',
    'sp_reschedule_coach_training_session.sql',
    'sp_cancel_coach_training_session.sql',
    'sp_cancel_coach_training_program.sql',
    'sp_coach_wallet_topup.sql',
    'sp_admin_credit_wallet.sql',
];

async function deploy() {
    const pool = await getDbPool();
    if (!pool) throw new Error('Could not connect to the configured SQL Server database.');
    try {
        for (const fileName of sqlFiles) {
            const filePath = path.resolve(here, fileName.startsWith('../schema/') ? fileName : `../procedures/${fileName}`);
            const batches = fs.readFileSync(filePath, 'utf8')
                .split(/^\s*GO\s*$/gim)
                .map((batch) => batch.trim())
                .filter(Boolean);
            for (const batch of batches) await pool.request().batch(batch);
            console.log(`${fileName} deployed.`);
        }
    } finally {
        await pool.close();
    }
}

deploy().catch((error) => {
    console.error(`Coach and wallet database deployment failed: ${error.message}`);
    process.exitCode = 1;
});

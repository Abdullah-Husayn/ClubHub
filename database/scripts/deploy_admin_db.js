import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbPool } from '../../backend/src/config/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const sqlFiles = ['sp_create_admin.sql', 'sp_admin_list.sql', 'sp_delete_admin.sql', 'sp_admin_wallet.sql', 'sp_admin_credit_wallet.sql', 'sp_admin_reports.sql'];

async function deploy() {
    const pool = await getDbPool();
    if (!pool) throw new Error('Could not connect to the configured SQL Server database.');
    try {
        for (const fileName of sqlFiles) {
            const filePath = path.resolve(here, '../procedures', fileName);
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
    console.error(`Admin database deployment failed: ${error.message}`);
    process.exitCode = 1;
});

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDbPool } from '../../backend/src/config/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const pool = await getDbPool();
if (!pool) throw new Error('Could not connect to the configured ClubHub database.');

try {
    const seedPath = path.join(here, '..', 'seed', '001_submission_demo_data.sql');
    const sqlText = fs.readFileSync(seedPath, 'utf8');
    const batches = sqlText.split(/^\s*GO\s*$/gim).map(batch => batch.trim()).filter(Boolean);

    for (const [index, batch] of batches.entries()) {
        try {
            await pool.request().batch(batch);
        } catch (error) {
            throw new Error(`Seed batch ${index + 1}/${batches.length} failed: ${error.message}`, { cause: error });
        }
    }

    console.log(`Submission demo data seeded successfully (${batches.length} SQL batches).`);
} finally {
    await pool.close();
}

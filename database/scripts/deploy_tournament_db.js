import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbPool } from '../../backend/src/config/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const files = [
    '../schema/008_team_lifecycle.sql',
    '../procedures/sp_team_lifecycle.sql',
    '../procedures/sp_admin_tournament_management.sql',
];

async function deploy() {
    const pool = await getDbPool();
    if (!pool) throw new Error('Could not connect to the configured SQL Server database.');
    try {
        for (const relativeFile of files) {
            const file = path.resolve(here, relativeFile);
            const batches = fs.readFileSync(file, 'utf8')
                .split(/^\s*GO\s*$/gim)
                .map((batch) => batch.trim())
                .filter(Boolean);
            console.log(`Deploying ${path.basename(file)} (${batches.length} batches)`);
            for (let index = 0; index < batches.length; index += 1) {
                try {
                    await pool.request().batch(batches[index]);
                } catch (error) {
                    throw new Error(`${path.basename(file)} batch ${index + 1} failed: ${error.message}`, { cause: error });
                }
            }
        }
        console.log('Tournament and team lifecycle database updates deployed.');
    } finally {
        await pool.close();
    }
}

deploy().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});

import { spawnSync } from 'node:child_process';

const environment = { ...process.env };
const setup = spawnSync(process.execPath, ['database/scripts/setup_db.js'], {
    stdio: 'inherit',
    env: { ...environment, DB_REBUILD_SCHEMA: 'true' },
});

if (setup.error) throw setup.error;
if (setup.status !== 0) process.exit(setup.status ?? 1);

const seed = spawnSync(process.execPath, ['database/scripts/seed_db.js'], {
    stdio: 'inherit',
    env: environment,
});

if (seed.error) throw seed.error;
if (seed.status !== 0) process.exit(seed.status ?? 1);

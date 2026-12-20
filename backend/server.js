import dotenv from 'dotenv';
import app from './app.js';
import { getDbPool } from './src/config/db.js';
import { syncMaintenanceStatusesInDb } from './src/data/maintenanceDao.js';

// Load environment configuration
dotenv.config();

const PORT = process.env.PORT || 4000;

// Initialize the database pool, then reconcile maintenance whose end time passed
// while the backend was offline.
getDbPool()
    .then(() => syncMaintenanceStatusesInDb())
    .catch(() => {
        console.warn('Initial database connection attempt skipped. Server running with fallback.');
    });

const maintenanceCompletionTimer = setInterval(() => {
    syncMaintenanceStatusesInDb().catch((err) => {
        console.warn('Could not synchronize court maintenance statuses:', err.message);
    });
}, 60_000);
maintenanceCompletionTimer.unref();

app.listen(PORT, () => {
    console.log(`🚀 ClubHub backend listening on http://localhost:${PORT}`);
    console.log(`📡 Healthcheck available at: http://localhost:${PORT}/api/health`);
});

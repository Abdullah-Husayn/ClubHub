import dotenv from 'dotenv';
import app from './app.js';
import { getDbPool } from './src/config/db.js';
import { completeExpiredMaintenanceInDb } from './src/data/maintenanceDao.js';

// Load environment configuration
dotenv.config();

const PORT = process.env.PORT || 4000;

// Initialize the database pool, then reconcile maintenance whose end time passed
// while the backend was offline.
getDbPool()
    .then(() => completeExpiredMaintenanceInDb())
    .catch(() => {
        console.warn('Initial database connection attempt skipped. Server running with fallback.');
    });

const maintenanceCompletionTimer = setInterval(() => {
    completeExpiredMaintenanceInDb().catch((err) => {
        console.warn('Could not update expired court maintenance records:', err.message);
    });
}, 60_000);
maintenanceCompletionTimer.unref();

app.listen(PORT, () => {
    console.log(`🚀 ClubHub backend listening on http://localhost:${PORT}`);
    console.log(`📡 Healthcheck available at: http://localhost:${PORT}/api/health`);
});

import dotenv from 'dotenv';
import app from './app.js';
import { getDbPool } from './src/config/db.js';

// Load environment configuration
dotenv.config();

const PORT = process.env.PORT || 4000;

// Attempt to initialize database pool on server startup
getDbPool().catch((err) => {
    console.warn('Initial database connection attempt skipped. Server running with fallback.');
});

app.listen(PORT, () => {
    console.log(`🚀 ClubHub backend listening on http://localhost:${PORT}`);
    console.log(`📡 Healthcheck available at: http://localhost:${PORT}/api/health`);
});

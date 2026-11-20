import { getDbPool, sql } from '../config/db.js';

/**
 * ============================================================================
 * DATA ACCESS LAYER: Courts & Sports (Task 4)
 * ============================================================================
 */

// In-Memory Dev Store for fallback
const devCourts = [
    { court_id: 1, name: 'Main Stadium Pitch (Grass)', sport_id: 1, sport_name: 'Football', price_per_hour: 350.00, status: 'available' },
    { court_id: 2, name: 'Center Court (Clay)', sport_id: 3, sport_name: 'Tennis', price_per_hour: 180.00, status: 'available' },
    { court_id: 3, name: 'Padel Court 1 (Panoramic Glass)', sport_id: 4, sport_name: 'Padel', price_per_hour: 220.00, status: 'available' },
    { court_id: 4, name: 'Main Indoor Arena (Hardwood)', sport_id: 2, sport_name: 'Basketball', price_per_hour: 200.00, status: 'available' },
];

export async function getAllSportsFromDb() {
    const pool = await getDbPool();
    if (pool) {
        const result = await pool.request().query('SELECT sport_id, name FROM dbo.sport ORDER BY name ASC');
        return result.recordset;
    }
    return [
        { sport_id: 1, name: 'Football' },
        { sport_id: 2, name: 'Basketball' },
        { sport_id: 3, name: 'Tennis' },
        { sport_id: 4, name: 'Padel' },
        { sport_id: 5, name: 'Volleyball' },
        { sport_id: 6, name: 'Badminton' },
        { sport_id: 7, name: 'Squash' },
        { sport_id: 8, name: 'Futsal' },
    ];
}

export async function getAllCourtsFromDb({ sportId, status } = {}) {
    const pool = await getDbPool();
    if (pool) {
        let query = `
            SELECT c.court_id, c.name, c.sport_id, s.name AS sport_name, c.price_per_hour, c.status
            FROM dbo.[court] c
            JOIN dbo.sport s ON c.sport_id = s.sport_id
            WHERE 1=1
        `;
        const req = pool.request();
        if (sportId) {
            query += ` AND c.sport_id = @sport_id`;
            req.input('sport_id', sql.Int, sportId);
        }
        if (status) {
            query += ` AND c.status = @status`;
            req.input('status', sql.VarChar(20), status);
        }
        query += ` ORDER BY s.name ASC, c.name ASC`;
        const result = await req.query(query);
        return result.recordset;
    }
    return devCourts.filter(c => (!sportId || c.sport_id === parseInt(sportId, 10)) && (!status || c.status === status));
}

export async function getCourtByIdFromDb(courtId) {
    const pool = await getDbPool();
    if (pool) {
        const result = await pool.request()
            .input('court_id', sql.Int, courtId)
            .query(`
                SELECT c.court_id, c.name, c.sport_id, s.name AS sport_name, c.price_per_hour, c.status
                FROM dbo.[court] c
                JOIN dbo.sport s ON c.sport_id = s.sport_id
                WHERE c.court_id = @court_id
            `);
        return result.recordset[0] || null;
    }
    return devCourts.find(c => c.court_id === parseInt(courtId, 10)) || null;
}

export async function addCourtInDb({ name, sportId, pricePerHour }) {
    const pool = await getDbPool();
    if (pool) {
        const result = await pool.request()
            .input('name', sql.NVarChar(100), name)
            .input('sport_id', sql.Int, sportId)
            .input('price_per_hour', sql.Decimal(10, 2), pricePerHour)
            .execute('dbo.sp_add_court');
        return result.recordset[0];
    }
    const newCourt = {
        court_id: devCourts.length + 1,
        name,
        sport_id: parseInt(sportId, 10),
        sport_name: 'Sport',
        price_per_hour: parseFloat(pricePerHour),
        status: 'available',
    };
    devCourts.push(newCourt);
    return newCourt;
}

export async function updateCourtInDb({ courtId, name, sportId, pricePerHour }) {
    const pool = await getDbPool();
    if (pool) {
        const result = await pool.request()
            .input('court_id', sql.Int, courtId)
            .input('name', sql.NVarChar(100), name)
            .input('sport_id', sql.Int, sportId)
            .input('price_per_hour', sql.Decimal(10, 2), pricePerHour)
            .query(`
                UPDATE dbo.[court]
                SET name = @name, sport_id = @sport_id, price_per_hour = @price_per_hour
                WHERE court_id = @court_id;

                SELECT c.court_id, c.name, s.name AS sport_name, c.price_per_hour, c.status
                FROM dbo.[court] c
                JOIN dbo.sport s ON c.sport_id = s.sport_id
                WHERE c.court_id = @court_id;
            `);
        return result.recordset[0] || null;
    }
    const court = devCourts.find(c => c.court_id === parseInt(courtId, 10));
    if (!court) return null;
    court.name = name;
    court.sport_id = parseInt(sportId, 10);
    court.price_per_hour = parseFloat(pricePerHour);
    return court;
}

export async function setCourtStatusInDb(courtId, status) {
    const pool = await getDbPool();
    if (pool) {
        const result = await pool.request()
            .input('court_id', sql.Int, courtId)
            .input('status', sql.VarChar(20), status)
            .query(`
                UPDATE dbo.[court]
                SET status = @status
                WHERE court_id = @court_id;

                SELECT court_id, name, status, price_per_hour FROM dbo.[court] WHERE court_id = @court_id;
            `);
        return result.recordset[0] || null;
    }
    const court = devCourts.find(c => c.court_id === parseInt(courtId, 10));
    if (court) court.status = status;
    return court || null;
}

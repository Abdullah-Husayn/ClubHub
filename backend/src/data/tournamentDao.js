import { getDbPool, sql } from '../config/db.js';

function requirePool(pool) {
    if (!pool) throw Object.assign(new Error('Database is unavailable.'), { code: 'DB_UNAVAILABLE' });
    return pool;
}

export async function getTournamentWorkspace() {
    const pool = requirePool(await getDbPool());
    const { recordsets } = await pool.request().execute('dbo.sp_admin_get_tournament_data');
    const [tournaments = [], teams = [], matches = [], referees = []] = recordsets;
    return {
        tournaments: tournaments.map(({ registered_team_ids_csv, ...row }) => ({
            ...row,
            registered_team_ids: registered_team_ids_csv ? registered_team_ids_csv.split(',').map(Number) : [],
        })),
        teams,
        matches,
        referees,
    };
}

export async function saveTournament(input) {
    const pool = requirePool(await getDbPool());
    const req = pool.request()
        .input('tournament_id', sql.Int, input.tournamentId || null)
        .input('name', sql.NVarChar(150), input.name ?? null)
        .input('sport_id', sql.Int, input.sportId ?? null)
        .input('start_date', sql.Date, input.startDate ?? null)
        .input('end_date', sql.Date, input.endDate ?? null)
        .input('format', sql.VarChar(50), input.format ?? null)
        .input('entry_fee', sql.Decimal(10, 2), input.entryFee ?? null)
        .input('max_teams', sql.Int, input.maxTeams ?? null)
        .input('prize', sql.Decimal(10, 2), input.prize ?? null)
        .input('status', sql.VarChar(20), input.status ?? null)
        .input('winner_team_id', sql.Int, input.winnerTeamId ?? null)
        .input('set_winner', sql.Bit, input.winnerTeamId !== undefined ? 1 : 0);
    const result = await req.execute('dbo.sp_admin_save_tournament');
    return result.recordset?.[0];
}

export async function createMatch(input) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request()
        .input('tournament_id', sql.Int, input.tournamentId).input('court_id', sql.Int, input.courtId)
        .input('referee_id', sql.Int, input.refereeId || null).input('team1_id', sql.Int, input.team1Id)
        .input('team2_id', sql.Int, input.team2Id).input('round', sql.NVarChar(50), input.round)
        .input('match_date', sql.Date, input.matchDate).input('start_time', sql.Time, input.startTime)
        .input('end_time', sql.Time, input.endTime).execute('dbo.sp_admin_create_tournament_match');
    return result.recordset?.[0];
}

export async function recordMatch(matchId, input) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request().input('match_id', sql.Int, matchId).input('result', sql.NVarChar(100), input.result)
        .input('winner_team_id', sql.Int, input.winnerTeamId || null).input('status', sql.VarChar(20), input.status)
        .execute('dbo.sp_admin_record_match_result');
    return result.recordset?.[0];
}

export async function createReferee(input) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request().input('first_name', sql.NVarChar(50), input.firstName)
        .input('last_name', sql.NVarChar(50), input.lastName).input('phone', sql.VarChar(25), input.phone)
        .input('salary', sql.Decimal(10, 2), input.salary).input('sport_id', sql.Int, input.sportId)
        .execute('dbo.sp_admin_create_referee');
    return result.recordset?.[0];
}

export async function setRefereeAvailability(refereeId, isAvailable) {
    const pool = requirePool(await getDbPool());
    const result = await pool.request().input('referee_id', sql.Int, refereeId).input('is_available', sql.Bit, isAvailable)
        .execute('dbo.sp_admin_set_referee_availability');
    return result.recordset?.[0];
}

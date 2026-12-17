import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDbPool } from '../../backend/src/config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function executeSqlFile(pool, relativeFilePath) {
    const fullPath = path.resolve(__dirname, '..', relativeFilePath);
    console.log(`\nExecuting file: ${relativeFilePath}...`);
    const rawSql = fs.readFileSync(fullPath, 'utf8');

    // Split batches by GO statements
    const batches = rawSql
        .split(/^\s*GO\s*$/gim)
        .map(b => b.trim())
        .filter(b => b.length > 0);

    for (let i = 0; i < batches.length; i++) {
        const batch = batches[i];
        try {
            await pool.request().batch(batch);
            console.log(`  [Batch ${i + 1}/${batches.length}] Done.`);
        } catch (err) {
            console.error(`  [Batch ${i + 1}/${batches.length}] Error:`, err.message);
            throw err;
        }
    }
}

async function run() {
    let pool = null;
    try {
        console.log('Connecting via getDbPool()...');
        pool = await getDbPool();
        if (!pool) {
            throw new Error('Failed to acquire database pool.');
        }

        // 1. Run booking and team/tournament migrations
        await executeSqlFile(pool, 'schema/007_booking_constraints.sql');
        await executeSqlFile(pool, 'schema/013_remove_referee_from_booking.sql');
        await executeSqlFile(pool, 'schema/014_remove_slot_holds.sql');
        await executeSqlFile(pool, 'schema/015_booking_cancellations.sql');
        await executeSqlFile(pool, 'schema/016_booking_refund_activity_backfill.sql');
        await executeSqlFile(pool, 'schema/017_remove_booking_cancellation_reason.sql');
        await executeSqlFile(pool, 'schema/018_remove_notification_session_columns.sql');
        await executeSqlFile(pool, 'schema/019_remove_booking_cancellation_refund_amount.sql');
        await executeSqlFile(pool, 'schema/020_remove_booking_referee_and_require_match_referee.sql');

        // Deploy booking cancellations before tournament migrations that may not apply to older databases.
        await executeSqlFile(pool, 'procedures/sp_cancel_booking.sql');

        await executeSqlFile(pool, 'schema/016_coach_rating_composite_primary_key.sql');
        await executeSqlFile(pool, 'procedures/sp_save_coach_rating.sql');

        await executeSqlFile(pool, 'schema/008_teams_tournaments_referee_updates.sql');
        await executeSqlFile(pool, 'schema/008_team_lifecycle.sql');
        await executeSqlFile(pool, 'schema/009_team_join_requests.sql');
        await executeSqlFile(pool, 'schema/011_wallet_transactions.sql');
        await executeSqlFile(pool, 'schema/021_wallet_transaction_english_only.sql');
        await executeSqlFile(pool, 'schema/022_training_session_paid_amount.sql');
        await executeSqlFile(pool, 'schema/023_remove_tournament_format.sql');
        await executeSqlFile(pool, 'schema/024_normalize_training_program.sql');
        await executeSqlFile(pool, 'schema/025_remove_wallet_transaction_status.sql');
        await executeSqlFile(pool, 'schema/026_temporal_precision_seconds.sql');
        await executeSqlFile(pool, 'schema/027_maintenance_cairo_wall_time.sql');
        await executeSqlFile(pool, 'schema/028_remove_session_attendance_rating.sql');
        await executeSqlFile(pool, 'schema/029_unique_program_name_per_coach.sql');
        await executeSqlFile(pool, 'schema/030_remove_booking_duration.sql');
        await executeSqlFile(pool, 'procedures/sp_coach_wallet_topup.sql');
        await executeSqlFile(pool, 'schema/012_tournament_scoped_teams.sql');
        await executeSqlFile(pool, 'schema/013_tournament_team_size.sql');
        await executeSqlFile(pool, 'schema/014_tournament_wallet_fee.sql');
        await executeSqlFile(pool, 'schema/015_tournament_winner_archive.sql');
        await executeSqlFile(pool, 'schema/016_tournament_owned_teams.sql');
        await executeSqlFile(pool, 'schema/017_match_result_outcomes.sql');

        // 2. Run booking, team, tournament, and referee procedures
        await executeSqlFile(pool, 'procedures/sp_team_lifecycle.sql');
        await executeSqlFile(pool, 'procedures/sp_book_court.sql');
        await executeSqlFile(pool, 'procedures/sp_get_courts.sql');
        await executeSqlFile(pool, 'procedures/sp_update_court_maintenance.sql');
        await executeSqlFile(pool, 'procedures/sp_manage_active_court_maintenance.sql');
        await executeSqlFile(pool, 'procedures/sp_sync_court_maintenance_status.sql');
        await executeSqlFile(pool, 'procedures/sp_schedule_maintenance.sql');
        await executeSqlFile(pool, 'procedures/sp_manage_active_court_maintenance.sql');
        await executeSqlFile(pool, 'procedures/sp_enroll_training_program.sql');
        await executeSqlFile(pool, 'procedures/sp_get_court_slots.sql');
        await executeSqlFile(pool, 'procedures/sp_add_coach_training_session.sql');
        await executeSqlFile(pool, 'procedures/sp_reschedule_coach_training_session.sql');
        await executeSqlFile(pool, 'procedures/sp_cancel_coach_training_session.sql');
        await executeSqlFile(pool, 'procedures/sp_cancel_coach_training_program.sql');
        await executeSqlFile(pool, 'procedures/sp_admin_reports.sql');
        await executeSqlFile(pool, 'procedures/sp_coach_wallet_topup.sql');
        await executeSqlFile(pool, 'procedures/sp_book_court.sql');
        await executeSqlFile(pool, 'procedures/sp_referee_ops.sql');
        await executeSqlFile(pool, 'procedures/sp_manage_sports.sql');
        await executeSqlFile(pool, 'procedures/sp_team_create.sql');
        await executeSqlFile(pool, 'procedures/sp_team_join.sql');
        await executeSqlFile(pool, 'procedures/sp_team_list_for_member.sql');
        await executeSqlFile(pool, 'procedures/sp_team_join_requests.sql');
        await executeSqlFile(pool, 'procedures/sp_admin_tournament_management.sql');
        await executeSqlFile(pool, 'procedures/sp_tournament_create.sql');
        await executeSqlFile(pool, 'procedures/sp_tournament_get.sql');
        await executeSqlFile(pool, 'procedures/sp_tournament_list.sql');
        await executeSqlFile(pool, 'procedures/sp_tournament_matches_and_admin.sql');
        await executeSqlFile(pool, 'procedures/sp_tournament_register_team.sql');
        await executeSqlFile(pool, 'procedures/sp_tournament_team_membership.sql');
        await executeSqlFile(pool, 'procedures/sp_referee_ops.sql');

        console.log('\n🎉 All database schema updates and stored procedures deployed successfully!');
    } catch (err) {
        console.error('❌ Deployment error:', err.message);
        process.exit(1);
    } finally {
        if (pool) {
            await pool.close();
        }
    }
}

run();

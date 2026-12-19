import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbPool } from '../../backend/src/config/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const files = [
    '../schema/008_teams_tournaments_referee_updates.sql',
    '../schema/020_remove_booking_referee_and_require_match_referee.sql',
    '../schema/008_team_lifecycle.sql',
    '../schema/009_team_join_requests.sql',
    '../schema/011_wallet_transactions.sql',
    '../schema/021_wallet_transaction_english_only.sql',
    '../schema/023_remove_tournament_format.sql',
    '../schema/025_remove_wallet_transaction_status.sql',
    '../schema/012_tournament_scoped_teams.sql',
    '../schema/013_tournament_team_size.sql',
    '../schema/014_tournament_wallet_fee.sql',
    '../schema/015_tournament_winner_archive.sql',
    '../schema/016_tournament_owned_teams.sql',
    '../schema/017_match_result_outcomes.sql',
    '../schema/018_remove_team_creator_column.sql',
    '../schema/019_match_winner_required.sql',
    '../schema/026_allow_eliminated_tournament_teams.sql',
    '../schema/027_tournament_start_time.sql',
    '../procedures/sp_team_lifecycle.sql',
    '../procedures/sp_team_join.sql',
    '../procedures/sp_team_list_for_member.sql',
    '../procedures/sp_team_join_requests.sql',
    '../procedures/sp_admin_tournament_management.sql',
    '../procedures/sp_tournament_matches_and_admin.sql',
    '../procedures/sp_tournament_get.sql',
    '../procedures/sp_tournament_list.sql',
    '../procedures/sp_tournament_create.sql',
    '../procedures/sp_tournament_register_team.sql',
    '../procedures/sp_tournament_team_membership.sql',
    '../procedures/sp_get_courts.sql',
    '../procedures/sp_get_court_slots.sql',
    '../procedures/sp_add_coach_training_session.sql',
    '../procedures/sp_book_court.sql',
    '../procedures/sp_referee_ops.sql',
    '../procedures/sp_reschedule_coach_training_session.sql',
    '../procedures/sp_schedule_maintenance.sql',
    '../procedures/sp_admin_reports.sql',
    '../schema/028_remove_tournament_and_match_flags.sql',
    '../schema/029_single_elimination_tournaments.sql',
    '../schema/030_remove_tournament_scheduling.sql',
    '../schema/031_match_referee_without_scheduling.sql',
    '../schema/032_match_court_without_scheduling.sql',
    '../schema/033_single_step_simulate_and_drop_audit.sql',
    '../procedures/sp_single_elimination_tournaments.sql',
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
        const workspace = await pool.request().execute('dbo.sp_admin_get_tournament_data');
        if (!workspace.recordsets || workspace.recordsets.length < 4) {
            throw new Error('Tournament workspace verification failed: expected four data sets.');
        }
        console.log(JSON.stringify({
            message: 'Tournament and team lifecycle database updates deployed and verified.',
            tournaments: workspace.recordsets[0].length,
            teams: workspace.recordsets[1].length,
            matches: workspace.recordsets[2].length,
            referees: workspace.recordsets[3].length,
        }));
    } finally {
        await pool.close();
    }
}

deploy().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});

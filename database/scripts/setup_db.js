import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sql from 'mssql';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const backendEnvPath = path.resolve(__dirname, '../../backend/.env');
const rootEnvPath = path.resolve(__dirname, '../../.env');

if (fs.existsSync(backendEnvPath)) {
    dotenv.config({ path: backendEnvPath });
} else if (fs.existsSync(rootEnvPath)) {
    dotenv.config({ path: rootEnvPath });
} else {
    dotenv.config();
}

const targetDb = process.env.DB_NAME || 'db81110';
const isRemote = process.env.DB_HOST && 
                 !process.env.DB_HOST.includes('localhost') && 
                 !process.env.DB_HOST.includes('127.0.0.1');

const config = {
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD || 'Password123!',
    server: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '1433', 10),
    database: targetDb,
    options: {
        encrypt: isRemote,
        trustServerCertificate: true,
        enableArithAbort: true,
    },
};

async function setupDatabase() {
    console.log('====================================================');
    console.log('   ClubHub — Deploying Full Database Schema (SQL Server)   ');
    console.log('====================================================');
    console.log(`Connecting to SQL Server at ${config.server}:${config.port} [DB: ${config.database}]...`);

    let pool = null;
    try {
        pool = await sql.connect(config);
        console.log(`✅ Successfully connected to database: ${config.database}`);

        // Read the full SQL script
        const sqlFilePath = path.join(__dirname, 'init_full_db.sql');
        let rawSql = fs.readFileSync(sqlFilePath, 'utf8');

        // Split into batches separated by GO statements
        const rawBatches = rawSql
            .split(/^\s*GO\s*$/gim)
            .map(b => b.trim())
            .filter(b => b.length > 0);

        // Filter out CREATE DATABASE and USE statements
        const executableBatches = rawBatches.filter(batch => {
            const normalized = batch.toUpperCase();
            if (normalized.startsWith('CREATE DATABASE') || normalized.startsWith('USE ')) {
                return false;
            }
            if (normalized.includes('CREATE DATABASE') && normalized.includes('IF NOT EXISTS')) {
                return false;
            }
            return true;
        });

        console.log(`Executing ${executableBatches.length} SQL script batches...`);

        for (let i = 0; i < executableBatches.length; i++) {
            const batch = executableBatches[i];
            try {
                await pool.request().batch(batch);
                console.log(`  [Batch ${i + 1}/${executableBatches.length}] Executed.`);
            } catch (batchErr) {
                throw new Error(`Core database batch ${i + 1}/${executableBatches.length} failed: ${batchErr.message}`, { cause: batchErr });
            }
        }

        const coachRatingMigration = fs.readFileSync(
            path.join(__dirname, '..', 'schema', '016_coach_rating_composite_primary_key.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of coachRatingMigration) await pool.request().batch(batch);

        // Remove retired profile fields from databases initialized before this change.
        const profileFieldMigration = fs.readFileSync(
            path.join(__dirname, '..', 'schema', '012_remove_gender_and_date_of_birth.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of profileFieldMigration) await pool.request().batch(batch);

        const refereeBookingColumnMigration = fs.readFileSync(
            path.join(__dirname, '..', 'schema', '013_remove_referee_from_booking.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of refereeBookingColumnMigration) await pool.request().batch(batch);

        const slotHoldRemoval = fs.readFileSync(
            path.join(__dirname, '..', 'schema', '014_remove_slot_holds.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of slotHoldRemoval) await pool.request().batch(batch);

        const bookingCancellationMigration = fs.readFileSync(
            path.join(__dirname, '..', 'schema', '015_booking_cancellations.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of bookingCancellationMigration) await pool.request().batch(batch);

        const bookingProcedure = fs.readFileSync(path.join(__dirname, '..', 'procedures', 'sp_book_court.sql'), 'utf8')
            .split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of bookingProcedure) await pool.request().batch(batch);

        const refereeProcedures = fs.readFileSync(path.join(__dirname, '..', 'procedures', 'sp_referee_ops.sql'), 'utf8')
            .split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of refereeProcedures) await pool.request().batch(batch);

        // Upgrade team lifecycle tables before deploying team/tournament procedures.
        const teamMigration = fs.readFileSync(
            path.join(__dirname, '..', 'schema', '008_team_lifecycle.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of teamMigration) await pool.request().batch(batch);

        const maintenanceMigration = fs.readFileSync(
            path.join(__dirname, '..', 'schema', '009_remove_maintenance_cost.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of maintenanceMigration) await pool.request().batch(batch);

        const adminOnboardingMigration = fs.readFileSync(
            path.join(__dirname, '..', 'schema', '010_admin_first_login.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of adminOnboardingMigration) await pool.request().batch(batch);

        for (const sqlFile of ['sp_create_admin.sql', 'sp_admin_list.sql', 'sp_delete_admin.sql', 'sp_admin_reports.sql']) {
            const adminProcedure = fs.readFileSync(path.join(__dirname, '..', 'procedures', sqlFile), 'utf8')
                .split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
            for (const batch of adminProcedure) await pool.request().batch(batch);
        }

        const walletMigration = fs.readFileSync(path.join(__dirname, '..', 'schema', '011_wallet_transactions.sql'), 'utf8')
            .split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of walletMigration) await pool.request().batch(batch);

        const walletEnglishOnlyMigration = fs.readFileSync(path.join(__dirname, '..', 'schema', '021_wallet_transaction_english_only.sql'), 'utf8')
            .split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of walletEnglishOnlyMigration) await pool.request().batch(batch);

        for (const migrationFile of ['023_remove_tournament_format.sql', '024_normalize_training_program.sql', '025_remove_wallet_transaction_status.sql', '026_temporal_precision_seconds.sql', '027_maintenance_cairo_wall_time.sql', '028_remove_session_attendance_rating.sql', '029_unique_program_name_per_coach.sql', '030_remove_booking_duration.sql']) {
            const migrationSql = fs.readFileSync(path.join(__dirname, '..', 'schema', migrationFile), 'utf8')
                .split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
            for (const batch of migrationSql) await pool.request().batch(batch);
        }

        const bookingRefundActivityMigration = fs.readFileSync(
            path.join(__dirname, '..', 'schema', '016_booking_refund_activity_backfill.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of bookingRefundActivityMigration) await pool.request().batch(batch);

        const bookingCancellationReasonMigration = fs.readFileSync(
            path.join(__dirname, '..', 'schema', '017_remove_booking_cancellation_reason.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of bookingCancellationReasonMigration) await pool.request().batch(batch);

        const notificationSessionColumnsMigration = fs.readFileSync(
            path.join(__dirname, '..', 'schema', '018_remove_notification_session_columns.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of notificationSessionColumnsMigration) await pool.request().batch(batch);

        const bookingCancellationRefundAmountMigration = fs.readFileSync(
            path.join(__dirname, '..', 'schema', '019_remove_booking_cancellation_refund_amount.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of bookingCancellationRefundAmountMigration) await pool.request().batch(batch);

        const bookingRefereeMigration = fs.readFileSync(
            path.join(__dirname, '..', 'schema', '020_remove_booking_referee_and_require_match_referee.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of bookingRefereeMigration) await pool.request().batch(batch);

        const cancellationProcedure = fs.readFileSync(
            path.join(__dirname, '..', 'procedures', 'sp_cancel_booking.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of cancellationProcedure) await pool.request().batch(batch);

        for (const migrationFile of [
            '012_tournament_scoped_teams.sql',
            '013_tournament_team_size.sql',
            '014_tournament_wallet_fee.sql',
            '015_tournament_winner_archive.sql',
            '016_tournament_owned_teams.sql',
            '017_match_result_outcomes.sql',
            '018_remove_team_creator_column.sql',
        ]) {
            const batches = fs.readFileSync(path.join(__dirname, '..', 'schema', migrationFile), 'utf8')
                .split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
            for (const batch of batches) await pool.request().batch(batch);
        }

        const membershipProcedures = fs.readFileSync(
            path.join(__dirname, '..', 'procedures', 'sp_manage_membership_plan.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of membershipProcedures) await pool.request().batch(batch);

        const notificationProcedures = fs.readFileSync(
            path.join(__dirname, '..', 'procedures', 'sp_get_admin_notifications.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of notificationProcedures) await pool.request().batch(batch);

        const profileProcedures = fs.readFileSync(
            path.join(__dirname, '..', 'procedures', 'sp_update_user_profile.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of profileProcedures) await pool.request().batch(batch);

        const coachRatingProcedure = fs.readFileSync(
            path.join(__dirname, '..', 'procedures', 'sp_save_coach_rating.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of coachRatingProcedure) await pool.request().batch(batch);

        const coachWalletTopupProcedure = fs.readFileSync(
            path.join(__dirname, '..', 'procedures', 'sp_coach_wallet_topup.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of coachWalletTopupProcedure) await pool.request().batch(batch);

        // Deploy tournament procedures after the base schema has created its tables.
        const tournamentProcedures = fs.readFileSync(
            path.join(__dirname, '..', 'procedures', 'sp_admin_tournament_management.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of tournamentProcedures) await pool.request().batch(batch);
        const tournamentMatchProcedures = fs.readFileSync(
            path.join(__dirname, '..', 'procedures', 'sp_tournament_matches_and_admin.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of tournamentMatchProcedures) await pool.request().batch(batch);
        const tournamentTeamMembership = fs.readFileSync(
            path.join(__dirname, '..', 'procedures', 'sp_tournament_team_membership.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of tournamentTeamMembership) await pool.request().batch(batch);
        const teamProcedures = fs.readFileSync(
            path.join(__dirname, '..', 'procedures', 'sp_team_lifecycle.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of teamProcedures) await pool.request().batch(batch);

        for (const sqlFile of ['sp_schedule_maintenance.sql', 'sp_update_court_maintenance.sql', 'sp_manage_active_court_maintenance.sql', 'sp_sync_court_maintenance_status.sql', 'sp_get_courts.sql']) {
            const maintenanceUpdate = fs.readFileSync(path.join(__dirname, '..', 'procedures', sqlFile), 'utf8')
                .split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
            for (const batch of maintenanceUpdate) await pool.request().batch(batch);
        }

        const courtAvailability = fs.readFileSync(
            path.join(__dirname, '..', 'procedures', 'sp_get_courts.sql'),
            'utf8',
        ).split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of courtAvailability) await pool.request().batch(batch);

        const sportProcedures = fs.readFileSync(path.join(__dirname, '..', 'procedures', 'sp_manage_sports.sql'), 'utf8')
            .split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of sportProcedures) await pool.request().batch(batch);

        const courtSlotProcedure = fs.readFileSync(path.join(__dirname, '..', 'procedures', 'sp_get_court_slots.sql'), 'utf8')
            .split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of courtSlotProcedure) await pool.request().batch(batch);

        const adminWalletProcedures = fs.readFileSync(path.join(__dirname, '..', 'procedures', 'sp_admin_wallet.sql'), 'utf8')
            .split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean);
        for (const batch of adminWalletProcedures) await pool.request().batch(batch);

        console.log('====================================================');
        console.log('🎉 Full Database Schema & Stored Procedures Deployed Successfully!');
        console.log('====================================================');

    } catch (err) {
        console.error('\n❌ Database deployment failed:');
        console.error(err.message);
        process.exit(1);
    } finally {
        if (pool) {
            await pool.close();
        }
    }
}

setupDatabase();

-- ============================================================================
-- Migration: 029_single_elimination_tournaments.sql
-- Purpose: Upgrade ClubHub tournament, team, and match tables for strict
--          single-elimination brackets, prize reservation, leader-only
--          payments/payouts, sport-specific tie-break rules, and audit trail.
-- Idempotent: Safe to run multiple times.
-- ============================================================================

-- 1. Tournament columns
IF COL_LENGTH('dbo.tournament', 'match_duration_hours') IS NULL
    ALTER TABLE dbo.tournament ADD match_duration_hours INT NOT NULL
        CONSTRAINT DF_Tournament_MatchDurationHours DEFAULT (1) WITH VALUES;
IF COL_LENGTH('dbo.tournament', 'tie_break_rule') IS NULL
    ALTER TABLE dbo.tournament ADD tie_break_rule NVARCHAR(120) NULL;
IF COL_LENGTH('dbo.tournament', 'reserved_prize_amount') IS NULL
    ALTER TABLE dbo.tournament ADD reserved_prize_amount DECIMAL(10,2) NOT NULL
        CONSTRAINT DF_Tournament_ReservedPrize DEFAULT (0.00) WITH VALUES;
IF COL_LENGTH('dbo.tournament', 'prize_admin_id') IS NULL
    ALTER TABLE dbo.tournament ADD prize_admin_id INT NULL;
IF COL_LENGTH('dbo.tournament', 'prize_paid_at') IS NULL
    ALTER TABLE dbo.tournament ADD prize_paid_at DATETIME2 NULL;
IF COL_LENGTH('dbo.tournament', 'prize_refunded_at') IS NULL
    ALTER TABLE dbo.tournament ADD prize_refunded_at DATETIME2 NULL;
IF COL_LENGTH('dbo.tournament', 'bracket_locked_at') IS NULL
    ALTER TABLE dbo.tournament ADD bracket_locked_at DATETIME2 NULL;
IF COL_LENGTH('dbo.tournament', 'cancelled_at') IS NULL
    ALTER TABLE dbo.tournament ADD cancelled_at DATETIME2 NULL;
IF COL_LENGTH('dbo.tournament', 'cancelled_by_admin_id') IS NULL
    ALTER TABLE dbo.tournament ADD cancelled_by_admin_id INT NULL;
GO

-- Migrate status constraint on dbo.tournament to allow full lifecycle
DECLARE @drop_t_status NVARCHAR(MAX) = N'';
SELECT @drop_t_status = @drop_t_status + N'ALTER TABLE dbo.tournament DROP CONSTRAINT ' + QUOTENAME(cc.name) + N';'
FROM sys.check_constraints cc
WHERE cc.parent_object_id = OBJECT_ID(N'dbo.tournament')
  AND cc.definition LIKE N'%status%';
IF @drop_t_status <> N'' EXEC sys.sp_executesql @drop_t_status;
GO

ALTER TABLE dbo.tournament ALTER COLUMN status VARCHAR(30) NOT NULL;
GO

UPDATE dbo.tournament SET status = 'open' WHERE status = 'upcoming';
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.tournament')
      AND name = N'CK_Tournament_Status'
)
    ALTER TABLE dbo.tournament WITH CHECK ADD CONSTRAINT CK_Tournament_Status
        CHECK (status IN ('draft', 'open', 'full', 'in_progress', 'completed', 'cancelled'));
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.tournament')
      AND name = N'CK_Tournament_MatchDurationHours'
)
    ALTER TABLE dbo.tournament WITH CHECK ADD CONSTRAINT CK_Tournament_MatchDurationHours
        CHECK (match_duration_hours >= 1 AND match_duration_hours <= 12);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.tournament')
      AND name = N'CK_Tournament_ReservedPrize'
)
    ALTER TABLE dbo.tournament WITH CHECK ADD CONSTRAINT CK_Tournament_ReservedPrize
        CHECK (reserved_prize_amount >= 0);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.tournament')
      AND name = N'CK_Tournament_MaxTeams_SE'
)
    ALTER TABLE dbo.tournament WITH NOCHECK ADD CONSTRAINT CK_Tournament_MaxTeams_SE
        CHECK (max_teams IN (2, 4, 8, 16));
GO

-- Update team_size check constraint to allow 1..11 (NOCHECK for legacy rows)
IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.tournament')
      AND name = N'CK_Tournament_TeamSize'
)
    ALTER TABLE dbo.tournament DROP CONSTRAINT CK_Tournament_TeamSize;
GO

ALTER TABLE dbo.tournament WITH NOCHECK ADD CONSTRAINT CK_Tournament_TeamSize
    CHECK (team_size BETWEEN 1 AND 11);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_Tournament_PrizeAdmin'
      AND parent_object_id = OBJECT_ID(N'dbo.tournament')
)
    ALTER TABLE dbo.tournament ADD CONSTRAINT FK_Tournament_PrizeAdmin
        FOREIGN KEY (prize_admin_id) REFERENCES dbo.[admin](user_id) ON DELETE NO ACTION;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_Tournament_CancelledByAdmin'
      AND parent_object_id = OBJECT_ID(N'dbo.tournament')
)
    ALTER TABLE dbo.tournament ADD CONSTRAINT FK_Tournament_CancelledByAdmin
        FOREIGN KEY (cancelled_by_admin_id) REFERENCES dbo.[admin](user_id) ON DELETE NO ACTION;
GO

-- 2. Team columns (keep eliminated teams attached to their tournament)
IF COL_LENGTH('dbo.team', 'is_eliminated') IS NULL
    ALTER TABLE dbo.team ADD is_eliminated BIT NOT NULL
        CONSTRAINT DF_Team_IsEliminated DEFAULT (0) WITH VALUES;
IF COL_LENGTH('dbo.team', 'fee_paid_to_admin_id') IS NULL
    ALTER TABLE dbo.team ADD fee_paid_to_admin_id INT NULL;
IF COL_LENGTH('dbo.team', 'fee_refunded_at') IS NULL
    ALTER TABLE dbo.team ADD fee_refunded_at DATETIME2 NULL;
IF COL_LENGTH('dbo.team', 'registration_status') IS NULL
    ALTER TABLE dbo.team ADD registration_status VARCHAR(20) NOT NULL
        CONSTRAINT DF_Team_RegStatus DEFAULT ('registered') WITH VALUES;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.team')
      AND name = N'CK_Team_RegStatus'
)
    ALTER TABLE dbo.team WITH CHECK ADD CONSTRAINT CK_Team_RegStatus
        CHECK (registration_status IN ('registered', 'refunded'));
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_Team_FeePaidToAdmin'
      AND parent_object_id = OBJECT_ID(N'dbo.team')
)
    ALTER TABLE dbo.team ADD CONSTRAINT FK_Team_FeePaidToAdmin
        FOREIGN KEY (fee_paid_to_admin_id) REFERENCES dbo.[admin](user_id) ON DELETE NO ACTION;
GO

-- 3. Match columns & nullable bracket slot fields
IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.[match]')
      AND name = N'CK_Match_ResultOutcome'
)
    ALTER TABLE dbo.[match] DROP CONSTRAINT CK_Match_ResultOutcome;
IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.[match]')
      AND name = N'CK_Match_DifferentTeams'
)
    ALTER TABLE dbo.[match] DROP CONSTRAINT CK_Match_DifferentTeams;
IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.[match]')
      AND name = N'CK_Match_Times'
)
    ALTER TABLE dbo.[match] DROP CONSTRAINT CK_Match_Times;
GO

ALTER TABLE dbo.[match] ALTER COLUMN court_id INT NULL;
ALTER TABLE dbo.[match] ALTER COLUMN referee_id INT NULL;
ALTER TABLE dbo.[match] ALTER COLUMN team1_id INT NULL;
ALTER TABLE dbo.[match] ALTER COLUMN team2_id INT NULL;
ALTER TABLE dbo.[match] ALTER COLUMN match_date DATE NULL;
ALTER TABLE dbo.[match] ALTER COLUMN start_time TIME NULL;
ALTER TABLE dbo.[match] ALTER COLUMN end_time TIME NULL;
GO

IF COL_LENGTH('dbo.[match]', 'round_number') IS NULL
    ALTER TABLE dbo.[match] ADD round_number INT NULL;
IF COL_LENGTH('dbo.[match]', 'slot_number') IS NULL
    ALTER TABLE dbo.[match] ADD slot_number INT NULL;
IF COL_LENGTH('dbo.[match]', 'next_match_id') IS NULL
    ALTER TABLE dbo.[match] ADD next_match_id INT NULL;
IF COL_LENGTH('dbo.[match]', 'next_match_slot') IS NULL
    ALTER TABLE dbo.[match] ADD next_match_slot TINYINT NULL;
IF COL_LENGTH('dbo.[match]', 'source_match1_id') IS NULL
    ALTER TABLE dbo.[match] ADD source_match1_id INT NULL;
IF COL_LENGTH('dbo.[match]', 'source_match2_id') IS NULL
    ALTER TABLE dbo.[match] ADD source_match2_id INT NULL;
IF COL_LENGTH('dbo.[match]', 'match_status') IS NULL
    ALTER TABLE dbo.[match] ADD match_status VARCHAR(20) NOT NULL
        CONSTRAINT DF_Match_MatchStatus DEFAULT ('pending') WITH VALUES;
IF COL_LENGTH('dbo.[match]', 'started_at') IS NULL
    ALTER TABLE dbo.[match] ADD started_at DATETIME2 NULL;
IF COL_LENGTH('dbo.[match]', 'completed_at') IS NULL
    ALTER TABLE dbo.[match] ADD completed_at DATETIME2 NULL;
IF COL_LENGTH('dbo.[match]', 'team1_score') IS NULL
    ALTER TABLE dbo.[match] ADD team1_score INT NULL;
IF COL_LENGTH('dbo.[match]', 'team2_score') IS NULL
    ALTER TABLE dbo.[match] ADD team2_score INT NULL;
IF COL_LENGTH('dbo.[match]', 'tie_break_type') IS NULL
    ALTER TABLE dbo.[match] ADD tie_break_type NVARCHAR(60) NULL;
IF COL_LENGTH('dbo.[match]', 'tie_break_team1_score') IS NULL
    ALTER TABLE dbo.[match] ADD tie_break_team1_score INT NULL;
IF COL_LENGTH('dbo.[match]', 'tie_break_team2_score') IS NULL
    ALTER TABLE dbo.[match] ADD tie_break_team2_score INT NULL;
IF COL_LENGTH('dbo.[match]', 'tie_break_note') IS NULL
    ALTER TABLE dbo.[match] ADD tie_break_note NVARCHAR(200) NULL;
GO

-- Backfill match_status for any existing match rows
UPDATE dbo.[match]
SET match_status = CASE
    WHEN winner_team_id IS NOT NULL AND NULLIF(LTRIM(RTRIM(result)), N'') IS NOT NULL THEN 'completed'
    WHEN court_id IS NOT NULL AND match_date IS NOT NULL AND start_time IS NOT NULL THEN 'scheduled'
    ELSE 'pending'
END
WHERE match_status = 'pending' AND (winner_team_id IS NOT NULL OR court_id IS NOT NULL);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.[match]')
      AND name = N'CK_Match_MatchStatus'
)
    ALTER TABLE dbo.[match] WITH CHECK ADD CONSTRAINT CK_Match_MatchStatus
        CHECK (match_status IN ('pending', 'scheduled', 'in_progress', 'completed'));
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.[match]')
      AND name = N'CK_Match_DifferentTeams'
)
    ALTER TABLE dbo.[match] WITH CHECK ADD CONSTRAINT CK_Match_DifferentTeams
        CHECK (team1_id IS NULL OR team2_id IS NULL OR team1_id <> team2_id);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.[match]')
      AND name = N'CK_Match_Times'
)
    ALTER TABLE dbo.[match] WITH CHECK ADD CONSTRAINT CK_Match_Times
        CHECK (start_time IS NULL OR end_time IS NULL OR end_time > start_time);
GO

IF OBJECT_ID('dbo.CK_match_score_pair', 'C') IS NOT NULL
    ALTER TABLE dbo.[match] DROP CONSTRAINT CK_match_score_pair;
GO

ALTER TABLE dbo.[match] WITH CHECK ADD CONSTRAINT CK_match_score_pair
    CHECK (
        (team1_score IS NULL AND team2_score IS NULL)
        OR (team1_score IS NOT NULL AND team2_score IS NOT NULL AND team1_score >= 0 AND team2_score >= 0)
    );
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.[match]')
      AND name = N'CK_Match_CompletedHasWinner'
)
    ALTER TABLE dbo.[match] WITH CHECK ADD CONSTRAINT CK_Match_CompletedHasWinner
        CHECK (match_status <> 'completed' OR winner_team_id IS NOT NULL);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.[match]')
      AND name = N'CK_Match_DecisiveResult'
)
    ALTER TABLE dbo.[match] WITH CHECK ADD CONSTRAINT CK_Match_DecisiveResult
        CHECK (
            match_status <> 'completed'
            OR team1_score IS NULL
            OR team2_score IS NULL
            OR team1_score <> team2_score
            OR (
                tie_break_team1_score IS NOT NULL
                AND tie_break_team2_score IS NOT NULL
                AND tie_break_team1_score <> tie_break_team2_score
            )
        );
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_Match_NextMatch'
      AND parent_object_id = OBJECT_ID(N'dbo.[match]')
)
    ALTER TABLE dbo.[match] ADD CONSTRAINT FK_Match_NextMatch
        FOREIGN KEY (next_match_id) REFERENCES dbo.[match](match_id) ON DELETE NO ACTION;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'UX_Match_Tournament_Round_Slot'
      AND object_id = OBJECT_ID(N'dbo.[match]')
)
    CREATE UNIQUE INDEX UX_Match_Tournament_Round_Slot
        ON dbo.[match](tournament_id, round_number, slot_number)
        WHERE round_number IS NOT NULL AND slot_number IS NOT NULL;
GO

-- 4. Audit trail table for match schedules, starts, results & corrections
IF OBJECT_ID('dbo.tournament_match_audit', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.tournament_match_audit (
        audit_id INT IDENTITY(1,1) PRIMARY KEY,
        match_id INT NOT NULL,
        tournament_id INT NOT NULL,
        changed_by_admin_id INT NULL,
        action VARCHAR(40) NOT NULL,
        old_result NVARCHAR(150) NULL,
        new_result NVARCHAR(150) NULL,
        old_winner_team_id INT NULL,
        new_winner_team_id INT NULL,
        note NVARCHAR(300) NULL,
        created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_MatchAudit_Match FOREIGN KEY (match_id)
            REFERENCES dbo.[match](match_id) ON DELETE CASCADE,
        CONSTRAINT FK_MatchAudit_Admin FOREIGN KEY (changed_by_admin_id)
            REFERENCES dbo.[admin](user_id) ON DELETE SET NULL
    );
END;
GO

-- 5. Ledger table to prevent duplicate prize reserves, payouts, fees & refunds
IF OBJECT_ID('dbo.tournament_wallet_ledger', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.tournament_wallet_ledger (
        ledger_id INT IDENTITY(1,1) PRIMARY KEY,
        tournament_id INT NOT NULL,
        team_id INT NULL,
        user_id INT NOT NULL,
        entry_type VARCHAR(30) NOT NULL CHECK (entry_type IN (
            'prize_reserve',
            'prize_release',
            'prize_payout',
            'entry_fee_debit',
            'entry_fee_credit',
            'entry_fee_refund_debit',
            'entry_fee_refund_credit'
        )),
        amount DECIMAL(10,2) NOT NULL CHECK (amount >= 0),
        created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_TourLedger_Tournament FOREIGN KEY (tournament_id)
            REFERENCES dbo.tournament(tournament_id) ON DELETE NO ACTION,
        CONSTRAINT FK_TourLedger_User FOREIGN KEY (user_id)
            REFERENCES dbo.[user](user_id) ON DELETE NO ACTION
    );
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'UX_TourLedger_UniqueOp'
      AND object_id = OBJECT_ID(N'dbo.tournament_wallet_ledger')
)
    CREATE UNIQUE INDEX UX_TourLedger_UniqueOp
        ON dbo.tournament_wallet_ledger(tournament_id, entry_type, team_id, user_id);
GO

-- 6. Allow all tournament wallet transaction types
IF OBJECT_ID('dbo.wallet_transaction', 'U') IS NOT NULL
BEGIN
    DECLARE @drop_wt_type NVARCHAR(MAX) = N'';
    SELECT @drop_wt_type = @drop_wt_type + N'ALTER TABLE dbo.wallet_transaction DROP CONSTRAINT ' + QUOTENAME(cc.name) + N';'
    FROM sys.check_constraints cc
    WHERE cc.parent_object_id = OBJECT_ID(N'dbo.wallet_transaction')
      AND cc.definition LIKE N'%type%';
    IF @drop_wt_type <> N'' EXEC sys.sp_executesql @drop_wt_type;

    ALTER TABLE dbo.wallet_transaction WITH CHECK ADD CONSTRAINT CK_wallet_transaction_type
        CHECK (type IN (
            'earning',
            'withdrawal',
            'topup',
            'booking_fee',
            'booking_refund',
            'membership_fee',
            'tournament_fee',
            'tournament_fee_income',
            'tournament_refund',
            'tournament_prize',
            'tournament_prize_reserve',
            'tournament_prize_release'
        ));
END;
GO

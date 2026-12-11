-- ============================================================================
-- Script: 008_teams_tournaments_referee_updates.sql
-- Description: Adds team creator tracking, tournament entry payment tracking,
--              and match integrity constraints on dbo.team, dbo.tournament_team,
--              and dbo.[match]. Idempotent and safe to run multiple times.
-- Database: Microsoft SQL Server (T-SQL)
-- ============================================================================

-- 1. Add created_by_member_id to dbo.[team] (nullable for pre-seeded teams)
IF COL_LENGTH('dbo.team', 'created_by_member_id') IS NULL
BEGIN
    ALTER TABLE dbo.[team]
    ADD created_by_member_id INT NULL;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = 'FK_Team_Creator' AND parent_object_id = OBJECT_ID('dbo.team')
)
BEGIN
    ALTER TABLE dbo.[team]
    ADD CONSTRAINT FK_Team_Creator FOREIGN KEY (created_by_member_id)
        REFERENCES dbo.[member](user_id);
END
GO

-- 2. Add amount_paid to dbo.[tournament_team]
IF COL_LENGTH('dbo.tournament_team', 'amount_paid') IS NULL
BEGIN
    ALTER TABLE dbo.[tournament_team]
    ADD amount_paid DECIMAL(10,2) NOT NULL
        CONSTRAINT DF_TournamentTeam_AmountPaid DEFAULT (0.00);
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = 'CK_TournamentTeam_AmountPaid' AND parent_object_id = OBJECT_ID('dbo.tournament_team')
)
BEGIN
    ALTER TABLE dbo.[tournament_team]
    ADD CONSTRAINT CK_TournamentTeam_AmountPaid CHECK (amount_paid >= 0);
END
GO

-- 3. Add integrity constraints on dbo.[match]
IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = 'CK_Match_DifferentTeams' AND parent_object_id = OBJECT_ID('dbo.match')
)
BEGIN
    ALTER TABLE dbo.[match]
    ADD CONSTRAINT CK_Match_DifferentTeams CHECK (team1_id <> team2_id);
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = 'CK_Match_Times' AND parent_object_id = OBJECT_ID('dbo.match')
)
BEGIN
    ALTER TABLE dbo.[match]
    ADD CONSTRAINT CK_Match_Times CHECK (end_time > start_time);
END
GO

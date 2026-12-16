-- ============================================================================
-- Script: 008_teams_tournaments_referee_updates.sql
-- Description: Adds match integrity constraints on dbo.team,
--              and dbo.[match]. Idempotent and safe to run multiple times.
-- Database: Microsoft SQL Server (T-SQL)
-- ============================================================================

-- Older deployments created bookings without the nullable referee assignment
-- used by the booking and tournament scheduling procedures.
IF COL_LENGTH('dbo.booking', 'referee_id') IS NULL
    ALTER TABLE dbo.[booking] ADD referee_id INT NULL;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = 'FK_Booking_Referee' AND parent_object_id = OBJECT_ID('dbo.booking')
)
BEGIN
    ALTER TABLE dbo.[booking] WITH CHECK
    ADD CONSTRAINT FK_Booking_Referee FOREIGN KEY (referee_id)
        REFERENCES dbo.[referee](referee_id) ON DELETE SET NULL;
END
GO

-- Add integrity constraints on dbo.[match]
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

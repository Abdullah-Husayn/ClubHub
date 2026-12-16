-- ============================================================================
-- Script: 008_teams_tournaments_referee_updates.sql
-- Description: Adds match integrity constraints on dbo.team,
--              and dbo.[match]. Idempotent and safe to run multiple times.
-- Database: Microsoft SQL Server (T-SQL)
-- ============================================================================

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

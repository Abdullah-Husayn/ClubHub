-- ============================================================================
-- Migration 033:
--   1. Drop tournament audit trail table (dbo.tournament_match_audit).
--      Preserves all tournament, team, and match records.
--   2. Drop obsolete draft/publish and separate start/result procedures
--      (replaced by one-step sp_admin_save_tournament and sp_match_simulate).
--   3. Convert any remaining 'draft' tournaments to 'open' and any 'scheduled'
--      matches to 'pending'.
-- Idempotent and safe to re-run.
-- ============================================================================

IF OBJECT_ID('dbo.tournament_match_audit', 'U') IS NOT NULL
    DROP TABLE dbo.tournament_match_audit;
GO

IF OBJECT_ID('dbo.sp_tournament_publish', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_tournament_publish;
GO

IF OBJECT_ID('dbo.sp_match_start', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_match_start;
GO

IF OBJECT_ID('dbo.sp_match_record_result', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_match_record_result;
GO

UPDATE dbo.tournament
SET status = 'open'
WHERE status = 'draft';
GO

UPDATE dbo.[match]
SET match_status = 'pending'
WHERE match_status IN ('scheduled', 'in_progress');
GO

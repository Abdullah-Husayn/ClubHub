-- ============================================================================
-- Migration 031: Restore required referee assignment on tournament matches
-- (without date/time/court scheduling) and normalize legacy 'scheduled'
-- matches back to 'pending'.
-- Idempotent and safe to re-run.
-- ============================================================================

IF COL_LENGTH('dbo.[match]', 'referee_id') IS NULL
    ALTER TABLE dbo.[match] ADD referee_id INT NULL;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = 'FK_Match_Referee'
      AND parent_object_id = OBJECT_ID('dbo.[match]')
)
    ALTER TABLE dbo.[match] ADD CONSTRAINT FK_Match_Referee
        FOREIGN KEY (referee_id) REFERENCES dbo.[referee](referee_id) ON DELETE NO ACTION;
GO

UPDATE dbo.[match]
SET match_status = 'pending'
WHERE match_status = 'scheduled';
GO

-- ============================================================================
-- Migration 032: Restore court assignment on tournament matches
-- (without date/time scheduling).
-- Idempotent and safe to re-run.
-- ============================================================================

IF COL_LENGTH('dbo.[match]', 'court_id') IS NULL
    ALTER TABLE dbo.[match] ADD court_id INT NULL;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = 'FK_Match_Court'
      AND parent_object_id = OBJECT_ID('dbo.[match]')
)
    ALTER TABLE dbo.[match] ADD CONSTRAINT FK_Match_Court
        FOREIGN KEY (court_id) REFERENCES dbo.[court](court_id) ON DELETE NO ACTION;
GO

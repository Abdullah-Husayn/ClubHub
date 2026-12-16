-- Every team belongs to exactly one tournament. The final relationship is
-- enforced as NOT NULL with ON DELETE CASCADE by migration 016.
IF COL_LENGTH('dbo.team', 'tournament_id') IS NULL
    ALTER TABLE dbo.team ADD tournament_id INT NULL;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = 'FK_Team_Tournament' AND parent_object_id = OBJECT_ID('dbo.team')
)
    ALTER TABLE dbo.team ADD CONSTRAINT FK_Team_Tournament
        FOREIGN KEY (tournament_id) REFERENCES dbo.tournament(tournament_id);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'IX_Team_Tournament' AND object_id = OBJECT_ID('dbo.team')
)
    CREATE INDEX IX_Team_Tournament ON dbo.team(tournament_id);
GO

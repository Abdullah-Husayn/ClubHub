-- Tournament teams are formed for one specific tournament.
-- Nullable keeps existing club-wide teams and their tournament history intact.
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
    WHERE name = 'IX_Team_Tournament_Status' AND object_id = OBJECT_ID('dbo.team')
)
    CREATE INDEX IX_Team_Tournament_Status ON dbo.team(tournament_id, status);
GO

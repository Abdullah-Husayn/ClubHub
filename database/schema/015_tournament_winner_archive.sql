IF COL_LENGTH('dbo.tournament', 'winner_team_name_snapshot') IS NULL
    ALTER TABLE dbo.tournament ADD winner_team_name_snapshot NVARCHAR(100) NULL;
GO

IF COL_LENGTH('dbo.tournament', 'prize_awarded') IS NULL
BEGIN
    ALTER TABLE dbo.tournament
        ADD prize_awarded BIT NOT NULL
            CONSTRAINT DF_Tournament_PrizeAwarded DEFAULT (0) WITH VALUES;
END;
GO

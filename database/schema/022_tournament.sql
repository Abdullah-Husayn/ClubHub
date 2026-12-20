IF OBJECT_ID('dbo.tournament', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.tournament (
        tournament_id INT IDENTITY(1,1) PRIMARY KEY,
        sport_id INT NOT NULL,
        name NVARCHAR(150) NOT NULL,
        entry_fee DECIMAL(10,2) NOT NULL CONSTRAINT DF_Tournament_EntryFee DEFAULT (0.00),
        max_teams INT NOT NULL,
        team_size INT NOT NULL CONSTRAINT DF_Tournament_TeamSize DEFAULT (5),
        prize DECIMAL(10,2) NOT NULL CONSTRAINT DF_Tournament_Prize DEFAULT (0.00),
        winner_team_id INT NULL,
        status VARCHAR(30) NOT NULL CONSTRAINT DF_Tournament_Status DEFAULT ('open'),
        CONSTRAINT CK_Tournament_EntryFee CHECK (entry_fee >= 0),
        CONSTRAINT CK_Tournament_MaxTeams CHECK (max_teams IN (2, 4, 8, 16)),
        CONSTRAINT CK_Tournament_TeamSize CHECK (team_size BETWEEN 1 AND 11),
        CONSTRAINT CK_Tournament_Prize CHECK (prize >= 0),
        CONSTRAINT CK_Tournament_Status CHECK (status IN ('open', 'full', 'in_progress', 'completed', 'cancelled')),
        CONSTRAINT FK_Tournament_Sport FOREIGN KEY (sport_id) REFERENCES dbo.sport(sport_id),
        CONSTRAINT FK_Tournament_Winner FOREIGN KEY (winner_team_id) REFERENCES dbo.team(team_id)
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_Team_Tournament' AND parent_object_id = OBJECT_ID('dbo.team'))
    ALTER TABLE dbo.team ADD CONSTRAINT FK_Team_Tournament
        FOREIGN KEY (tournament_id) REFERENCES dbo.tournament(tournament_id) ON DELETE CASCADE;
GO

IF OBJECT_ID('dbo.[match]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[match] (
        match_id INT IDENTITY(1,1) PRIMARY KEY,
        tournament_id INT NOT NULL,
        court_id INT NULL,
        referee_id INT NULL,
        team1_id INT NULL,
        team2_id INT NULL,
        winner_team_id INT NULL,
        round NVARCHAR(50) NOT NULL,
        round_number INT NULL,
        slot_number INT NULL,
        next_match_id INT NULL,
        next_match_slot TINYINT NULL,
        source_match1_id INT NULL,
        source_match2_id INT NULL,
        match_status VARCHAR(20) NOT NULL CONSTRAINT DF_Match_Status DEFAULT ('pending'),
        started_at DATETIME2(0) NULL,
        completed_at DATETIME2(0) NULL,
        team1_score INT NULL,
        team2_score INT NULL,
        CONSTRAINT CK_Match_Status CHECK (match_status IN ('pending', 'scheduled', 'in_progress', 'completed')),
        CONSTRAINT CK_Match_DifferentTeams CHECK (team1_id IS NULL OR team2_id IS NULL OR team1_id <> team2_id),
        CONSTRAINT CK_Match_ScorePair CHECK (
            (team1_score IS NULL AND team2_score IS NULL)
            OR (team1_score IS NOT NULL AND team2_score IS NOT NULL AND team1_score >= 0 AND team2_score >= 0)
        ),
        CONSTRAINT CK_Match_CompletedOutcome CHECK (
            match_status <> 'completed'
            OR (
                team1_score IS NOT NULL AND team2_score IS NOT NULL AND winner_team_id IS NOT NULL
                AND ((team1_score > team2_score AND winner_team_id = team1_id)
                    OR (team2_score > team1_score AND winner_team_id = team2_id))
            )
        ),
        CONSTRAINT FK_Match_Tournament FOREIGN KEY (tournament_id) REFERENCES dbo.tournament(tournament_id) ON DELETE CASCADE,
        CONSTRAINT FK_Match_Court FOREIGN KEY (court_id) REFERENCES dbo.court(court_id),
        CONSTRAINT FK_Match_Referee FOREIGN KEY (referee_id) REFERENCES dbo.referee(referee_id),
        CONSTRAINT FK_Match_Team1 FOREIGN KEY (team1_id) REFERENCES dbo.team(team_id),
        CONSTRAINT FK_Match_Team2 FOREIGN KEY (team2_id) REFERENCES dbo.team(team_id),
        CONSTRAINT FK_Match_Winner FOREIGN KEY (winner_team_id) REFERENCES dbo.team(team_id),
        CONSTRAINT FK_Match_NextMatch FOREIGN KEY (next_match_id) REFERENCES dbo.[match](match_id)
    );
END;
GO

IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID('dbo.[match]') AND name = 'CK_Match_CompletedWinner'
)
    ALTER TABLE dbo.[match] DROP CONSTRAINT CK_Match_CompletedWinner;
GO

IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID('dbo.[match]') AND name = 'CK_Match_DecisiveResult'
)
    ALTER TABLE dbo.[match] DROP CONSTRAINT CK_Match_DecisiveResult;
GO

IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID('dbo.[match]') AND name = 'CK_Match_CompletedOutcome'
)
    ALTER TABLE dbo.[match] DROP CONSTRAINT CK_Match_CompletedOutcome;
GO

ALTER TABLE dbo.[match] ADD CONSTRAINT CK_Match_CompletedOutcome CHECK (
    match_status <> 'completed'
    OR (
        team1_score IS NOT NULL AND team2_score IS NOT NULL AND winner_team_id IS NOT NULL
        AND ((team1_score > team2_score AND winner_team_id = team1_id)
            OR (team2_score > team1_score AND winner_team_id = team2_id))
    )
);
GO

IF COL_LENGTH('dbo.[match]', 'result') IS NOT NULL
    ALTER TABLE dbo.[match] DROP COLUMN result;
GO

IF COL_LENGTH('dbo.[match]', 'tie_break_type') IS NOT NULL
    ALTER TABLE dbo.[match] DROP COLUMN tie_break_type;
GO

IF COL_LENGTH('dbo.[match]', 'tie_break_team1_score') IS NOT NULL
    ALTER TABLE dbo.[match] DROP COLUMN tie_break_team1_score;
GO

IF COL_LENGTH('dbo.[match]', 'tie_break_team2_score') IS NOT NULL
    ALTER TABLE dbo.[match] DROP COLUMN tie_break_team2_score;
GO

IF COL_LENGTH('dbo.[match]', 'tie_break_note') IS NOT NULL
    ALTER TABLE dbo.[match] DROP COLUMN tie_break_note;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_Match_Tournament_Round_Slot' AND object_id = OBJECT_ID('dbo.[match]'))
    CREATE UNIQUE INDEX UX_Match_Tournament_Round_Slot ON dbo.[match](tournament_id, round_number, slot_number)
        WHERE round_number IS NOT NULL AND slot_number IS NOT NULL;
GO

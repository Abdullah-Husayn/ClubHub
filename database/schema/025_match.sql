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
        result NVARCHAR(100) NULL,
        match_status VARCHAR(20) NOT NULL CONSTRAINT DF_Match_Status DEFAULT ('pending'),
        started_at DATETIME2(0) NULL,
        completed_at DATETIME2(0) NULL,
        team1_score INT NULL,
        team2_score INT NULL,
        tie_break_type NVARCHAR(60) NULL,
        tie_break_team1_score INT NULL,
        tie_break_team2_score INT NULL,
        tie_break_note NVARCHAR(200) NULL,
        CONSTRAINT CK_Match_Status CHECK (match_status IN ('pending', 'scheduled', 'in_progress', 'completed')),
        CONSTRAINT CK_Match_DifferentTeams CHECK (team1_id IS NULL OR team2_id IS NULL OR team1_id <> team2_id),
        CONSTRAINT CK_Match_ScorePair CHECK (
            (team1_score IS NULL AND team2_score IS NULL)
            OR (team1_score IS NOT NULL AND team2_score IS NOT NULL AND team1_score >= 0 AND team2_score >= 0)
        ),
        CONSTRAINT CK_Match_CompletedWinner CHECK (match_status <> 'completed' OR winner_team_id IS NOT NULL),
        CONSTRAINT CK_Match_DecisiveResult CHECK (
            match_status <> 'completed' OR team1_score IS NULL OR team2_score IS NULL OR team1_score <> team2_score
            OR (tie_break_team1_score IS NOT NULL AND tie_break_team2_score IS NOT NULL AND tie_break_team1_score <> tie_break_team2_score)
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

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_Match_Tournament_Round_Slot' AND object_id = OBJECT_ID('dbo.[match]'))
    CREATE UNIQUE INDEX UX_Match_Tournament_Round_Slot ON dbo.[match](tournament_id, round_number, slot_number)
        WHERE round_number IS NOT NULL AND slot_number IS NOT NULL;
GO

-- ============================================================================
-- Script: 005_teams_and_tournaments.sql
-- Description: Creates tables for teams, tournaments, registrations, and matches.
-- Database: Microsoft SQL Server (T-SQL)
-- ============================================================================

-- 1. Table: [team]
-- A group of members that plays together in matches and tournaments.
IF OBJECT_ID('dbo.[team]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[team] (
        team_id INT IDENTITY(1,1) PRIMARY KEY,
        tournament_id INT NULL, -- NULL after elimination; assigned when entering a tournament
        name NVARCHAR(100) NOT NULL,
        head_member_id INT NOT NULL,
        amount_paid DECIMAL(10,2) NOT NULL DEFAULT 0.00 CONSTRAINT CK_Team_AmountPaid CHECK (amount_paid >= 0),
        created_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        registered_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_Team_HeadMember FOREIGN KEY (head_member_id) REFERENCES dbo.[member](user_id)
    );
END
GO

-- 2. Table: [team_member] (Relationship: Consists Of)
-- A team consists of members.
IF OBJECT_ID('dbo.[team_member]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[team_member] (
        team_id INT NOT NULL,
        member_id INT NOT NULL,
        joined_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_TeamMember PRIMARY KEY (team_id, member_id),
        CONSTRAINT FK_TM_Team FOREIGN KEY (team_id) 
            REFERENCES dbo.[team](team_id) ON DELETE CASCADE,
        CONSTRAINT FK_TM_Member FOREIGN KEY (member_id) 
            REFERENCES dbo.[member](user_id) ON DELETE CASCADE
    );
END
GO

-- 3. Table: [tournament]
-- A single-elimination competition for one sport with entry fee, prize, and limited teams.
-- Relationship 'Is For': A tournament is for a sport.
IF OBJECT_ID('dbo.[tournament]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[tournament] (
        tournament_id INT IDENTITY(1,1) PRIMARY KEY,
        sport_id INT NOT NULL,
        name NVARCHAR(150) NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        entry_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (entry_fee >= 0),
        max_teams INT NOT NULL CHECK (max_teams >= 2),
        prize DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (prize >= 0),
        team_size INT NOT NULL DEFAULT 5 CHECK (team_size BETWEEN 2 AND 50),
        winner_team_id INT NULL,
        winner_team_name_snapshot NVARCHAR(100) NULL,
        prize_awarded BIT NOT NULL DEFAULT 0,
        status VARCHAR(20) NOT NULL DEFAULT 'upcoming'
            CHECK (status IN ('upcoming', 'in_progress', 'completed', 'cancelled')),
        CONSTRAINT FK_Tournament_Sport FOREIGN KEY (sport_id) 
            REFERENCES dbo.sport(sport_id),
        CONSTRAINT FK_Tournament_Winner FOREIGN KEY (winner_team_id) 
            REFERENCES dbo.[team](team_id),
        CONSTRAINT CK_Tournament_Dates CHECK (end_date >= start_date)
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_Team_Tournament_Name' AND object_id = OBJECT_ID('dbo.team'))
    CREATE UNIQUE NONCLUSTERED INDEX UX_Team_Tournament_Name
        ON dbo.[team](tournament_id, name);
GO

-- Teams reference tournaments, while tournaments can reference a winning team.
IF OBJECT_ID('dbo.team_join_request', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.team_join_request (
        team_join_request_id INT IDENTITY(1,1) PRIMARY KEY,
        team_id INT NOT NULL,
        member_id INT NOT NULL,
        status VARCHAR(16) NOT NULL DEFAULT 'pending'
            CHECK (status IN ('pending', 'approved', 'rejected')),
        created_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        decided_at DATETIME2(0) NULL,
        reviewed_by_member_id INT NULL,
        CONSTRAINT FK_TeamJoinRequest_Team FOREIGN KEY (team_id)
            REFERENCES dbo.[team](team_id) ON DELETE CASCADE,
        CONSTRAINT FK_TeamJoinRequest_Member FOREIGN KEY (member_id)
            REFERENCES dbo.[member](user_id) ON DELETE CASCADE,
        CONSTRAINT FK_TeamJoinRequest_Reviewer FOREIGN KEY (reviewed_by_member_id)
            REFERENCES dbo.[member](user_id)
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_TeamJoinRequest_Pending' AND object_id = OBJECT_ID('dbo.team_join_request'))
    CREATE UNIQUE INDEX UX_TeamJoinRequest_Pending
        ON dbo.team_join_request(team_id, member_id)
        WHERE status = 'pending';
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_Team_Tournament')
    ALTER TABLE dbo.[team] ADD CONSTRAINT FK_Team_Tournament
        FOREIGN KEY (tournament_id) REFERENCES dbo.[tournament](tournament_id) ON DELETE CASCADE;
GO

-- Team entry is represented directly by team.tournament_id. Payment and
-- creation time live on that team row; there is no tournament_team bridge.

-- 5. Table: [match]
-- A single game of a tournament, played on a court between teams and officiated by a referee.
-- Relationship 'Consist Of': Tournament consists of matches.
-- Relationship 'Plays': Teams play in a match.
-- Relationship 'Is Played In': Match is played in a court.
-- Relationship 'Officiates': Referee officiates a match.
IF OBJECT_ID('dbo.[match]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[match] (
        match_id INT IDENTITY(1,1) PRIMARY KEY,
        tournament_id INT NOT NULL,
        court_id INT NOT NULL,
        referee_id INT NOT NULL,
        team1_id INT NOT NULL,
        team2_id INT NOT NULL,
        winner_team_id INT NULL,
        round NVARCHAR(50) NOT NULL,                  -- e.g. 'Round of 16', 'Semi-Final', 'Final'
        match_date DATE NOT NULL,
        start_time TIME(0) NOT NULL,
        end_time TIME(0) NOT NULL,
        result NVARCHAR(100) NULL,                    -- e.g. '3 - 1', '6-4, 7-6'
        status VARCHAR(20) NOT NULL DEFAULT 'scheduled'
            CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
        CONSTRAINT FK_Match_Tournament FOREIGN KEY (tournament_id) 
            REFERENCES dbo.[tournament](tournament_id) ON DELETE CASCADE,
        CONSTRAINT FK_Match_Court FOREIGN KEY (court_id) 
            REFERENCES dbo.[court](court_id),
        CONSTRAINT FK_Match_Referee FOREIGN KEY (referee_id) 
            REFERENCES dbo.[referee](referee_id) ON DELETE NO ACTION,
        CONSTRAINT FK_Match_Team1 FOREIGN KEY (team1_id) 
            REFERENCES dbo.[team](team_id),
        CONSTRAINT FK_Match_Team2 FOREIGN KEY (team2_id) 
            REFERENCES dbo.[team](team_id),
        CONSTRAINT FK_Match_Winner FOREIGN KEY (winner_team_id) 
            REFERENCES dbo.[team](team_id),
        CONSTRAINT CK_Match_DifferentTeams CHECK (team1_id <> team2_id),
        CONSTRAINT CK_Match_Times CHECK (end_time > start_time),
        CONSTRAINT CK_Match_ResultOutcome CHECK (
            (result IS NULL AND winner_team_id IS NULL AND status<>'completed')
            OR (NULLIF(LTRIM(RTRIM(result)), N'') IS NOT NULL AND winner_team_id IS NOT NULL)
        )
    );
END
GO

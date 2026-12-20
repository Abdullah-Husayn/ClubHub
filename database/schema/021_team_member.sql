IF OBJECT_ID('dbo.team_member', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.team_member (
        team_id INT NOT NULL,
        member_id INT NOT NULL,
        joined_at DATETIME2(0) NOT NULL CONSTRAINT DF_TeamMember_JoinedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_TeamMember PRIMARY KEY (team_id, member_id),
        CONSTRAINT FK_TM_Team FOREIGN KEY (team_id) REFERENCES dbo.team(team_id) ON DELETE CASCADE,
        CONSTRAINT FK_TM_Member FOREIGN KEY (member_id) REFERENCES dbo.[member](user_id) ON DELETE CASCADE
    );
END;
GO

-- ============================================================================
-- Script: 009_team_join_requests.sql
-- Description: Stores member requests to join leader-managed teams.
-- ============================================================================

IF OBJECT_ID('dbo.team_join_request', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.team_join_request (
        join_request_id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        team_id INT NOT NULL,
        member_id INT NOT NULL,
        status VARCHAR(16) NOT NULL CONSTRAINT DF_TeamJoinRequest_Status DEFAULT ('pending'),
        requested_at DATETIME2 NOT NULL CONSTRAINT DF_TeamJoinRequest_RequestedAt DEFAULT SYSUTCDATETIME(),
        reviewed_at DATETIME2 NULL,
        reviewed_by_member_id INT NULL,
        CONSTRAINT UQ_TeamJoinRequest_TeamMember UNIQUE (team_id, member_id),
        CONSTRAINT CK_TeamJoinRequest_Status CHECK (status IN ('pending', 'approved', 'rejected')),
        CONSTRAINT FK_TeamJoinRequest_Team FOREIGN KEY (team_id)
            REFERENCES dbo.[team](team_id) ON DELETE CASCADE,
        CONSTRAINT FK_TeamJoinRequest_Member FOREIGN KEY (member_id)
            REFERENCES dbo.[member](user_id) ON DELETE CASCADE,
        CONSTRAINT FK_TeamJoinRequest_Reviewer FOREIGN KEY (reviewed_by_member_id)
            REFERENCES dbo.[member](user_id)
    );
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'IX_TeamJoinRequest_TeamStatus' AND object_id = OBJECT_ID('dbo.team_join_request')
)
BEGIN
    CREATE INDEX IX_TeamJoinRequest_TeamStatus
        ON dbo.team_join_request (team_id, status, requested_at);
END
GO

-- ============================================================================
-- Script: 009_team_join_requests.sql
-- Description: Stores member requests to join leader-managed teams.
-- ============================================================================

IF OBJECT_ID('dbo.team_join_request', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.team_join_request (
        team_join_request_id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_TeamJoinRequest PRIMARY KEY,
        team_id INT NOT NULL,
        member_id INT NOT NULL,
        status VARCHAR(16) NOT NULL CONSTRAINT DF_TeamJoinRequest_Status DEFAULT ('pending'),
        created_at DATETIME2(0) NOT NULL CONSTRAINT DF_TeamJoinRequest_Created DEFAULT SYSUTCDATETIME(),
        decided_at DATETIME2(0) NULL,
        reviewed_by_member_id INT NULL,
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
    WHERE name = 'UX_TeamJoinRequest_Pending' AND object_id = OBJECT_ID('dbo.team_join_request')
)
BEGIN
    CREATE UNIQUE INDEX UX_TeamJoinRequest_Pending
        ON dbo.team_join_request (team_id, member_id)
        WHERE status = 'pending';
END
GO

-- ============================================================================
-- Procedures: dbo.sp_team_join, dbo.sp_team_leave
-- Purpose: Request to join a leader-managed team or directly join a club-seeded team.
-- Parameters: @team_id INT, @member_id INT
-- Tables Touched: [member], [team], [team_member], [team_join_request]
-- Caller: Backend team API (member)
-- ============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_team_join
    @team_id   INT,
    @member_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRANSACTION;
    BEGIN TRY
        IF NOT EXISTS (SELECT 1 FROM dbo.[member] WHERE user_id = @member_id)
            THROW 51210, 'MEMBER_NOT_FOUND', 1;

        IF NOT EXISTS (SELECT 1 FROM dbo.[team] WITH (UPDLOCK, HOLDLOCK) WHERE team_id = @team_id)
            THROW 51211, 'TEAM_NOT_FOUND', 1;

        IF EXISTS (SELECT 1 FROM dbo.[team_member] WITH (UPDLOCK, HOLDLOCK) WHERE team_id = @team_id AND member_id = @member_id)
            THROW 51212, 'ALREADY_TEAM_MEMBER', 1;

        DECLARE @leader_id INT;
        SELECT @leader_id = created_by_member_id
        FROM dbo.[team] WITH (UPDLOCK, HOLDLOCK)
        WHERE team_id = @team_id;

        IF @leader_id IS NULL
        BEGIN
            INSERT INTO dbo.[team_member] (team_id, member_id)
            VALUES (@team_id, @member_id);

            COMMIT TRANSACTION;
            SELECT
                CAST(NULL AS INT) AS join_request_id,
                @team_id AS team_id,
                t.name AS team_name,
                @member_id AS member_id,
                'joined' AS status,
                SYSUTCDATETIME() AS joined_at
            FROM dbo.[team] t
            WHERE t.team_id = @team_id;
            RETURN;
        END

        DECLARE @request_id INT;
        DECLARE @request_status VARCHAR(16);
        SELECT @request_id = join_request_id, @request_status = status
        FROM dbo.team_join_request WITH (UPDLOCK, HOLDLOCK)
        WHERE team_id = @team_id AND member_id = @member_id;

        IF @request_status = 'pending'
            THROW 51215, 'JOIN_REQUEST_PENDING', 1;

        IF @request_id IS NULL
        BEGIN
            INSERT INTO dbo.team_join_request (team_id, member_id)
            VALUES (@team_id, @member_id);
            SET @request_id = CONVERT(INT, SCOPE_IDENTITY());
        END
        ELSE
        BEGIN
            UPDATE dbo.team_join_request
            SET status = 'pending',
                requested_at = SYSUTCDATETIME(),
                reviewed_at = NULL,
                reviewed_by_member_id = NULL
            WHERE join_request_id = @request_id;
        END

        COMMIT TRANSACTION;

        SELECT
            jr.join_request_id,
            jr.team_id,
            t.name AS team_name,
            jr.member_id,
            jr.status,
            jr.requested_at
        FROM dbo.team_join_request jr
        JOIN dbo.[team] t ON t.team_id = jr.team_id
        WHERE jr.join_request_id = @request_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_team_leave
    @team_id   INT,
    @member_id INT
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[team] WHERE team_id = @team_id)
        THROW 51211, 'TEAM_NOT_FOUND', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.[team_member] WHERE team_id = @team_id AND member_id = @member_id)
        THROW 51213, 'NOT_TEAM_MEMBER', 1;

    DECLARE @creator_id INT;
    SELECT @creator_id = created_by_member_id FROM dbo.[team] WHERE team_id = @team_id;

    IF @creator_id = @member_id AND EXISTS (
        SELECT 1 FROM dbo.[team_member] WHERE team_id = @team_id AND member_id <> @member_id
    )
        THROW 51214, 'LEADER_CANNOT_LEAVE_WITH_MEMBERS', 1;

    DELETE FROM dbo.[team_member]
    WHERE team_id = @team_id AND member_id = @member_id;

    SELECT @team_id AS team_id, @member_id AS member_id, 'left' AS status;
END;
GO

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

        IF EXISTS (
            SELECT 1
            FROM dbo.team_member tm WITH (UPDLOCK, HOLDLOCK)
            JOIN dbo.[team] current_team ON current_team.team_id = tm.team_id
            JOIN dbo.[team] target_team ON target_team.team_id = @team_id
            WHERE tm.member_id = @member_id
              AND current_team.tournament_id = target_team.tournament_id
        )
            THROW 51219, 'MEMBER_ALREADY_ON_TOURNAMENT_TEAM', 1;

        DECLARE @leader_id INT, @target_tournament_id INT, @start_date DATE, @start_time TIME(0), @winner_id INT, @tournament_status VARCHAR(20);
        SELECT @leader_id = t.head_member_id,@target_tournament_id=t.tournament_id,
               @start_date=tr.start_date,@start_time=tr.start_time,@winner_id=tr.winner_team_id,@tournament_status=tr.status
        FROM dbo.[team] t WITH (UPDLOCK, HOLDLOCK)
        LEFT JOIN dbo.tournament tr ON tr.tournament_id=t.tournament_id
        WHERE t.team_id = @team_id;

        IF @target_tournament_id IS NOT NULL AND (
            @tournament_status='cancelled' OR @winner_id IS NOT NULL OR
            CAST(CONCAT(@start_date,' ',CONVERT(varchar(8),@start_time,108)) AS datetime2)
              <= CAST(SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time' AS datetime2)
        ) THROW 51222, 'TOURNAMENT_CLOSED', 1;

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
        SELECT @request_id = team_join_request_id
        FROM dbo.team_join_request WITH (UPDLOCK, HOLDLOCK)
        WHERE team_id = @team_id AND member_id = @member_id AND status = 'pending';

        IF @request_id IS NOT NULL
            THROW 51215, 'JOIN_REQUEST_PENDING', 1;

        INSERT INTO dbo.team_join_request (team_id, member_id)
        VALUES (@team_id, @member_id);
        SET @request_id = CONVERT(INT, SCOPE_IDENTITY());

        COMMIT TRANSACTION;

        SELECT
            jr.team_join_request_id AS join_request_id,
            jr.team_id,
            t.name AS team_name,
            jr.member_id,
            jr.status,
            jr.created_at AS requested_at
        FROM dbo.team_join_request jr
        JOIN dbo.[team] t ON t.team_id = jr.team_id
        WHERE jr.team_join_request_id = @request_id;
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
    SET XACT_ABORT ON;

    BEGIN TRANSACTION;
    BEGIN TRY
    DECLARE @creator_id INT;
    SELECT @creator_id = head_member_id
    FROM dbo.[team] WITH (UPDLOCK, HOLDLOCK)
    WHERE team_id = @team_id;
    IF @@ROWCOUNT = 0 THROW 51211, 'TEAM_NOT_FOUND', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.[team_member] WITH (UPDLOCK, HOLDLOCK) WHERE team_id = @team_id AND member_id = @member_id)
        THROW 51213, 'NOT_TEAM_MEMBER', 1;

    IF @creator_id = @member_id AND EXISTS (
        SELECT 1 FROM dbo.[team_member] WITH (UPDLOCK, HOLDLOCK)
        WHERE team_id = @team_id AND member_id <> @member_id
    )
        THROW 51223, 'TEAM_HAS_MEMBERS', 1;

    IF @creator_id = @member_id
    BEGIN
        IF EXISTS(SELECT 1 FROM dbo.[match] WHERE team1_id=@team_id OR team2_id=@team_id)
            THROW 51223, 'TEAM_HAS_MATCH_HISTORY', 1;
        DELETE FROM dbo.[team_member] WHERE team_id = @team_id AND member_id = @member_id;
        DELETE FROM dbo.[team] WHERE team_id=@team_id;
    END
    ELSE
    BEGIN
        DELETE FROM dbo.[team_member]
        WHERE team_id = @team_id AND member_id = @member_id;
    END

    COMMIT TRANSACTION;
    SELECT @team_id AS team_id, @member_id AS member_id, 'left' AS status;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_team_remove_member
    @team_id INT,
    @leader_member_id INT,
    @member_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @current_leader_id INT;
        SELECT @current_leader_id = head_member_id
        FROM dbo.[team] WITH (UPDLOCK, HOLDLOCK)
        WHERE team_id = @team_id;
        IF @@ROWCOUNT = 0 THROW 51211, 'TEAM_NOT_FOUND', 1;
        IF @current_leader_id IS NULL OR @current_leader_id <> @leader_member_id
            THROW 51216, 'TEAM_LEADER_REQUIRED', 1;
        IF @member_id = @leader_member_id THROW 51222, 'LEADER_CANNOT_BE_REMOVED', 1;

        DELETE FROM dbo.team_member
        WHERE team_id = @team_id AND member_id = @member_id;
        IF @@ROWCOUNT = 0 THROW 51213, 'NOT_TEAM_MEMBER', 1;

        COMMIT TRANSACTION;
        SELECT @team_id AS team_id, @member_id AS member_id, 'removed' AS status;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

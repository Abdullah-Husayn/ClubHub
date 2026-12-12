CREATE OR ALTER PROCEDURE dbo.sp_member_create_tournament_team
    @tournament_id INT,
    @member_id INT,
    @name NVARCHAR(100),
    @max_members INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @max_members NOT BETWEEN 2 AND 50
        THROW 51401, 'INVALID_TEAM_SIZE', 1;
    IF NULLIF(LTRIM(RTRIM(@name)), N'') IS NULL
        THROW 51402, 'TEAM_NAME_REQUIRED', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.[member] WHERE user_id = @member_id)
        THROW 51403, 'MEMBER_NOT_FOUND', 1;

    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @sport_id INT, @max_teams INT, @tournament_status VARCHAR(20), @start_date DATE;
        SELECT @sport_id = sport_id, @max_teams = max_teams,
               @tournament_status = status, @start_date = start_date
        FROM dbo.tournament WITH (UPDLOCK, HOLDLOCK)
        WHERE tournament_id = @tournament_id;

        IF @sport_id IS NULL
            THROW 51404, 'TOURNAMENT_NOT_FOUND', 1;
        IF @tournament_status <> 'upcoming' OR @start_date < CAST(SYSUTCDATETIME() AS DATE)
            THROW 51405, 'TOURNAMENT_CLOSED', 1;

        IF EXISTS (
            SELECT 1 FROM dbo.team_member tm
            JOIN dbo.team t ON t.team_id = tm.team_id
            WHERE tm.member_id = @member_id AND t.tournament_id = @tournament_id
        )
            THROW 51406, 'MEMBER_ALREADY_ON_TOURNAMENT_TEAM', 1;
        IF EXISTS (
            SELECT 1 FROM dbo.team_join_request jr
            JOIN dbo.team pending_team ON pending_team.team_id = jr.team_id
            WHERE jr.member_id = @member_id AND jr.status = 'pending'
              AND pending_team.tournament_id = @tournament_id
        )
            THROW 51414, 'TOURNAMENT_JOIN_REQUEST_PENDING', 1;
        IF (
            SELECT COUNT(*) FROM (
                SELECT team_id FROM dbo.tournament_team WHERE tournament_id = @tournament_id
                UNION
                SELECT team_id FROM dbo.team WHERE tournament_id = @tournament_id AND status <> 'archived'
            ) AS tournament_teams
        ) >= @max_teams
            THROW 51407, 'TOURNAMENT_TEAM_LIMIT_REACHED', 1;

        INSERT INTO dbo.team (name, created_by_member_id, sport_id, head_member_id,
                              max_members, status, tournament_id)
        VALUES (LTRIM(RTRIM(@name)), @member_id, @sport_id, @member_id,
                @max_members, 'active', @tournament_id);

        DECLARE @team_id INT = CONVERT(INT, SCOPE_IDENTITY());
        INSERT INTO dbo.team_member (team_id, member_id) VALUES (@team_id, @member_id);

        COMMIT TRANSACTION;

        SELECT t.team_id, t.name, t.tournament_id, t.sport_id, t.head_member_id,
               t.created_by_member_id, t.max_members, t.status, 1 AS member_count
        FROM dbo.team t WHERE t.team_id = @team_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_member_request_tournament_team_join
    @tournament_id INT,
    @team_id INT,
    @member_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @tournament_status VARCHAR(20), @team_status VARCHAR(20),
                @team_tournament_id INT, @max_members INT, @registered BIT = 0;

        SELECT @tournament_status = status
        FROM dbo.tournament WITH (UPDLOCK, HOLDLOCK)
        WHERE tournament_id = @tournament_id;
        IF @tournament_status IS NULL
            THROW 51404, 'TOURNAMENT_NOT_FOUND', 1;
        IF @tournament_status <> 'upcoming'
            THROW 51405, 'TOURNAMENT_CLOSED', 1;

        SELECT @team_status = t.status, @team_tournament_id = t.tournament_id,
               @max_members = t.max_members
        FROM dbo.team t WITH (UPDLOCK, HOLDLOCK)
        WHERE t.team_id = @team_id;
        IF @team_status IS NULL OR @team_tournament_id IS NULL OR @team_tournament_id <> @tournament_id
            THROW 51408, 'TOURNAMENT_TEAM_NOT_FOUND', 1;
        IF @team_status <> 'active'
            THROW 51409, 'TEAM_NOT_ACCEPTING_MEMBERS', 1;

        IF EXISTS (SELECT 1 FROM dbo.tournament_team WHERE tournament_id = @tournament_id AND team_id = @team_id)
            SET @registered = 1;
        IF @registered = 1
            THROW 51410, 'TEAM_ALREADY_REGISTERED', 1;

        IF EXISTS (SELECT 1 FROM dbo.team_member WHERE team_id = @team_id AND member_id = @member_id)
            THROW 51411, 'ALREADY_TEAM_MEMBER', 1;
        IF EXISTS (
            SELECT 1 FROM dbo.team_member tm
            JOIN dbo.team t ON t.team_id = tm.team_id
            WHERE tm.member_id = @member_id AND t.tournament_id = @tournament_id
        )
            THROW 51406, 'MEMBER_ALREADY_ON_TOURNAMENT_TEAM', 1;
        IF EXISTS (
            SELECT 1
            FROM dbo.team_join_request jr
            JOIN dbo.team pending_team ON pending_team.team_id = jr.team_id
            WHERE jr.member_id = @member_id AND jr.status = 'pending'
              AND pending_team.tournament_id = @tournament_id
        )
            THROW 51414, 'TOURNAMENT_JOIN_REQUEST_PENDING', 1;
        IF (SELECT COUNT(*) FROM dbo.team_member WHERE team_id = @team_id) >= @max_members
            THROW 51412, 'TOURNAMENT_TEAM_FULL', 1;
        IF NOT EXISTS (SELECT 1 FROM dbo.member WHERE user_id = @member_id)
            THROW 51403, 'MEMBER_NOT_FOUND', 1;

        DECLARE @request_id INT;
        SELECT @request_id = team_join_request_id
        FROM dbo.team_join_request WITH (UPDLOCK, HOLDLOCK)
        WHERE team_id = @team_id AND member_id = @member_id;

        IF @request_id IS NOT NULL
        BEGIN
            IF EXISTS (SELECT 1 FROM dbo.team_join_request WHERE team_join_request_id = @request_id AND status = 'pending')
                THROW 51413, 'JOIN_REQUEST_PENDING', 1;
            UPDATE dbo.team_join_request
            SET status = 'pending', created_at = SYSUTCDATETIME(), decided_at = NULL, reviewed_by_member_id = NULL
            WHERE team_join_request_id = @request_id;
        END
        ELSE
        BEGIN
            INSERT INTO dbo.team_join_request (team_id, member_id) VALUES (@team_id, @member_id);
            SET @request_id = CONVERT(INT, SCOPE_IDENTITY());
        END;

        COMMIT TRANSACTION;
        SELECT @request_id AS join_request_id, @team_id AS team_id, 'pending' AS status;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

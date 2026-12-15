-- ============================================================================
-- Procedures: dbo.sp_team_join_requests, dbo.sp_team_join_request_decide
-- Purpose: Let team leaders review member requests to join their team.
-- Tables Touched: [team], [member], [team_join_request], [team_member], [user]
-- Caller: Backend team API (member leader)
-- ============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_team_join_requests
    @team_id INT,
    @leader_member_id INT
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[team] WHERE team_id = @team_id)
        THROW 51211, 'TEAM_NOT_FOUND', 1;

    IF NOT EXISTS (
        SELECT 1 FROM dbo.[team]
        WHERE team_id = @team_id AND created_by_member_id = @leader_member_id
    )
        THROW 51216, 'TEAM_LEADER_REQUIRED', 1;

    SELECT
        jr.team_join_request_id AS join_request_id,
        jr.team_id,
        jr.member_id,
        u.user_name,
        LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))) AS full_name,
        jr.created_at AS requested_at
    FROM dbo.team_join_request jr
    JOIN dbo.[user] u ON u.user_id = jr.member_id
    WHERE jr.team_id = @team_id AND jr.status = 'pending'
    ORDER BY jr.created_at ASC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_team_join_request_decide
    @team_id INT,
    @request_id INT,
    @leader_member_id INT,
    @decision VARCHAR(16)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @decision IS NULL OR @decision NOT IN ('approved', 'rejected')
        THROW 51217, 'INVALID_JOIN_REQUEST_DECISION', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.[team] WHERE team_id = @team_id)
        THROW 51211, 'TEAM_NOT_FOUND', 1;

    IF NOT EXISTS (
        SELECT 1 FROM dbo.[team]
        WHERE team_id = @team_id AND created_by_member_id = @leader_member_id
    )
        THROW 51216, 'TEAM_LEADER_REQUIRED', 1;

    DECLARE @member_id INT;
    BEGIN TRANSACTION;
    BEGIN TRY
        SELECT @member_id = member_id
        FROM dbo.team_join_request WITH (UPDLOCK, HOLDLOCK)
        WHERE team_join_request_id = @request_id AND team_id = @team_id AND status = 'pending';

        IF @member_id IS NULL
            THROW 51218, 'JOIN_REQUEST_NOT_PENDING', 1;

        IF @decision = 'approved'
        BEGIN
            IF EXISTS (SELECT 1 FROM dbo.[team_member] WHERE team_id = @team_id AND member_id = @member_id)
                THROW 51212, 'ALREADY_TEAM_MEMBER', 1;

            DECLARE @target_tournament_id INT, @team_capacity INT, @tournament_status VARCHAR(20);
            SELECT @target_tournament_id = tournament_id, @team_capacity = max_members
            FROM dbo.[team] WITH (UPDLOCK, HOLDLOCK) WHERE team_id = @team_id;

            IF (SELECT COUNT(*) FROM dbo.[team_member] WHERE team_id = @team_id) >= @team_capacity
                THROW 51221, 'TEAM_CAPACITY_FULL', 1;

            IF @target_tournament_id IS NOT NULL
            BEGIN
                DECLARE @tournament_prize_awarded BIT, @tournament_winner_id INT, @tournament_end_date DATE;
                SELECT @tournament_status = status,
                       @tournament_prize_awarded = prize_awarded,
                       @tournament_winner_id = winner_team_id,
                       @tournament_end_date = end_date
                FROM dbo.[tournament] WITH (UPDLOCK, HOLDLOCK)
                WHERE tournament_id = @target_tournament_id;
                IF @tournament_status NOT IN ('upcoming', 'in_progress') OR @tournament_prize_awarded = 1
                   OR @tournament_winner_id IS NOT NULL OR @tournament_end_date < CAST(SYSDATETIME() AS DATE)
                    THROW 51222, 'TOURNAMENT_CLOSED', 1;
            END

            IF EXISTS (
                SELECT 1
                FROM dbo.team_member tm WITH (UPDLOCK, HOLDLOCK)
                JOIN dbo.[team] current_team ON current_team.team_id = tm.team_id
                JOIN dbo.[team] target_team ON target_team.team_id = @team_id
                WHERE tm.member_id = @member_id
                  AND (
                      (target_team.tournament_id IS NOT NULL AND current_team.tournament_id = target_team.tournament_id)
                      OR (target_team.tournament_id IS NULL AND current_team.tournament_id IS NULL
                          AND target_team.sport_id IS NOT NULL AND current_team.sport_id = target_team.sport_id)
                  )
            )
                THROW 51220, 'SPORT_TEAM_MEMBERSHIP_EXISTS', 1;

            INSERT INTO dbo.[team_member] (team_id, member_id)
            VALUES (@team_id, @member_id);
        END

        UPDATE dbo.team_join_request
        SET status = @decision,
            decided_at = SYSUTCDATETIME(),
            reviewed_by_member_id = @leader_member_id
        WHERE team_join_request_id = @request_id;

        DECLARE @team_name NVARCHAR(100), @tournament_name NVARCHAR(150), @notification_id INT;
        SELECT @team_name = t.name, @tournament_name = tr.name
        FROM dbo.[team] t
        LEFT JOIN dbo.tournament tr ON tr.tournament_id = t.tournament_id
        WHERE t.team_id = @team_id;

        INSERT INTO dbo.notification (message, type)
        VALUES (
            CASE WHEN @decision = 'approved'
                THEN CONCAT(N'Your request to join ', @team_name,
                            CASE WHEN @tournament_name IS NULL THEN N'' ELSE CONCAT(N' in ', @tournament_name) END,
                            N' was accepted.')
                ELSE CONCAT(N'Your request to join ', @team_name,
                            CASE WHEN @tournament_name IS NULL THEN N'' ELSE CONCAT(N' in ', @tournament_name) END,
                            N' was declined.')
            END,
            'team_join_decision'
        );
        SET @notification_id = CONVERT(INT, SCOPE_IDENTITY());
        INSERT INTO dbo.user_notification (notification_id, user_id, is_read)
        VALUES (@notification_id, @member_id, 0);

        COMMIT TRANSACTION;

        SELECT
            jr.team_join_request_id AS join_request_id,
            jr.team_id,
            t.name AS team_name,
            jr.member_id,
            u.user_name,
            LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))) AS full_name,
            jr.status,
            jr.decided_at AS reviewed_at
        FROM dbo.team_join_request jr
        JOIN dbo.[team] t ON t.team_id = jr.team_id
        JOIN dbo.[user] u ON u.user_id = jr.member_id
        WHERE jr.team_join_request_id = @request_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

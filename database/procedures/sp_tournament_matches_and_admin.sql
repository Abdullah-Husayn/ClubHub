-- ============================================================================
-- Procedures: dbo.sp_tournament_update_status, dbo.sp_match_schedule,
--             dbo.sp_match_record_result
-- Purpose: Admin tournament lifecycle, conflict-free match scheduling with
--          sport-matched referee assignment, and match result recording.
-- Tables Touched: [admin], [tournament], [tournament_team], [team], [court],
--                 [court_maintenance], [booking], [training_session],
--                 [slot_hold], [referee], [match]
-- Caller: Backend tournament API (admin)
-- ============================================================================

CREATE OR ALTER PROCEDURE dbo.sp_tournament_update_status
    @admin_user_id  INT,
    @tournament_id  INT,
    @status         VARCHAR(20),
    @winner_team_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_user_id)
        THROW 51300, 'UNAUTHORIZED_ADMIN', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.[tournament] WHERE tournament_id = @tournament_id)
        THROW 51101, 'TOURNAMENT_NOT_FOUND', 1;

    IF @status NOT IN ('upcoming', 'in_progress', 'completed', 'cancelled')
        THROW 51310, 'INVALID_TOURNAMENT_STATUS', 1;

    IF @winner_team_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM dbo.[tournament_team]
        WHERE tournament_id = @tournament_id AND team_id = @winner_team_id
    )
        THROW 51311, 'WINNER_TEAM_NOT_REGISTERED', 1;

    UPDATE dbo.[tournament]
    SET
        status = @status,
        winner_team_id = CASE WHEN @winner_team_id IS NOT NULL THEN @winner_team_id ELSE winner_team_id END
    WHERE tournament_id = @tournament_id;

    SELECT
        t.tournament_id,
        t.name,
        t.status,
        t.winner_team_id,
        w.name AS winner_team_name
    FROM dbo.[tournament] t
    LEFT JOIN dbo.[team] w ON w.team_id = t.winner_team_id
    WHERE t.tournament_id = @tournament_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_match_schedule
    @admin_user_id        INT,
    @tournament_id        INT,
    @court_id             INT,
    @team1_id             INT,
    @team2_id             INT,
    @round                NVARCHAR(50),
    @match_date           DATE,
    @start_time           TIME,
    @end_time             TIME,
    @referee_id           INT = NULL,
    @auto_assign_referee  BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_user_id)
        THROW 51300, 'UNAUTHORIZED_ADMIN', 1;

    IF @team1_id = @team2_id
        THROW 51320, 'SAME_TEAM_NOT_ALLOWED', 1;

    IF @end_time <= @start_time
        THROW 51321, 'INVALID_TIME_RANGE', 1;

    SET @round = LTRIM(RTRIM(@round));
    IF NULLIF(@round, N'') IS NULL
        THROW 51322, 'ROUND_REQUIRED', 1;

    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @t_sport_id INT;
        DECLARE @t_start_date DATE;
        DECLARE @t_end_date DATE;
        DECLARE @t_status VARCHAR(20);

        SELECT
            @t_sport_id = sport_id,
            @t_start_date = start_date,
            @t_end_date = end_date,
            @t_status = status
        FROM dbo.[tournament] WITH (UPDLOCK, HOLDLOCK)
        WHERE tournament_id = @tournament_id;

        IF @t_sport_id IS NULL
            THROW 51101, 'TOURNAMENT_NOT_FOUND', 1;

        IF @t_status NOT IN ('upcoming', 'in_progress')
            THROW 51323, 'TOURNAMENT_NOT_ACTIVE', 1;

        IF @match_date < @t_start_date OR @match_date > @t_end_date
            THROW 51324, 'MATCH_DATE_OUT_OF_RANGE', 1;

        -- Verify both teams are registered in this tournament
        IF NOT EXISTS (SELECT 1 FROM dbo.[tournament_team] WHERE tournament_id = @tournament_id AND team_id = @team1_id)
           OR NOT EXISTS (SELECT 1 FROM dbo.[tournament_team] WHERE tournament_id = @tournament_id AND team_id = @team2_id)
            THROW 51325, 'TEAM_NOT_REGISTERED', 1;

        -- Validate court (must exist, be available, and belong to tournament sport)
        DECLARE @c_sport_id INT;
        DECLARE @c_status VARCHAR(20);
        SELECT @c_sport_id = sport_id, @c_status = status
        FROM dbo.[court] WITH (UPDLOCK, HOLDLOCK)
        WHERE court_id = @court_id;

        IF @c_sport_id IS NULL
            THROW 51326, 'COURT_NOT_FOUND', 1;

        IF @c_status <> 'available'
            THROW 51327, 'COURT_NOT_AVAILABLE', 1;

        IF @c_sport_id <> @t_sport_id
            THROW 51328, 'COURT_SPORT_MISMATCH', 1;

        -- Court conflict checks
        DECLARE @start_dt DATETIME2 = CAST(CONCAT(@match_date, ' ', CONVERT(VARCHAR(8), @start_time, 108)) AS DATETIME2);
        DECLARE @end_dt DATETIME2 = CAST(CONCAT(@match_date, ' ', CONVERT(VARCHAR(8), @end_time, 108)) AS DATETIME2);

        IF EXISTS (
            SELECT 1 FROM dbo.[court_maintenance]
            WHERE court_id = @court_id
              AND status IN ('scheduled', 'in_progress')
              AND NOT (end_date <= @start_dt OR start_date >= @end_dt)
        )
            THROW 51329, 'COURT_UNDER_MAINTENANCE', 1;

        IF EXISTS (
            SELECT 1 FROM dbo.[booking]
            WHERE court_id = @court_id
              AND play_date = @match_date
              AND status = 'confirmed'
              AND NOT (end_time <= @start_time OR start_time >= @end_time)
        )
            THROW 51330, 'SLOT_ALREADY_BOOKED', 1;

        IF OBJECT_ID('dbo.training_session', 'U') IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.[training_session]
            WHERE court_id = @court_id
              AND session_date = @match_date
              AND status = 'scheduled'
              AND NOT (end_time <= @start_time OR start_time >= @end_time)
        )
            THROW 51331, 'SLOT_BLOCKED_TRAINING', 1;

        IF EXISTS (
            SELECT 1 FROM dbo.[match]
            WHERE court_id = @court_id
              AND match_date = @match_date
              AND status IN ('scheduled', 'in_progress')
              AND NOT (end_time <= @start_time OR start_time >= @end_time)
        )
            THROW 51332, 'SLOT_BLOCKED_MATCH', 1;

        IF OBJECT_ID('dbo.slot_hold', 'U') IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.[slot_hold]
            WHERE court_id = @court_id
              AND play_date = @match_date
              AND status = 'Active'
              AND expires_at > SYSDATETIME()
              AND NOT (end_time <= @start_time OR start_time >= @end_time)
        )
            THROW 51333, 'SLOT_ALREADY_HELD', 1;

        -- Referee validation / auto-assignment (must specialize in tournament sport & be free)
        DECLARE @final_referee_id INT = @referee_id;

        IF @final_referee_id IS NOT NULL
        BEGIN
            DECLARE @r_sport_id INT;
            DECLARE @r_available BIT;
            SELECT @r_sport_id = sport_id, @r_available = is_available
            FROM dbo.[referee] WITH (UPDLOCK, HOLDLOCK)
            WHERE referee_id = @final_referee_id;

            IF @r_sport_id IS NULL
                THROW 51334, 'REFEREE_NOT_FOUND', 1;

            IF @r_available = 0
                THROW 51335, 'REFEREE_UNAVAILABLE', 1;

            IF @r_sport_id <> @t_sport_id
                THROW 51336, 'REFEREE_SPORT_MISMATCH', 1;

            IF EXISTS (
                SELECT 1 FROM dbo.[booking]
                WHERE referee_id = @final_referee_id
                  AND play_date = @match_date
                  AND status = 'confirmed'
                  AND NOT (end_time <= @start_time OR start_time >= @end_time)
            ) OR EXISTS (
                SELECT 1 FROM dbo.[match]
                WHERE referee_id = @final_referee_id
                  AND match_date = @match_date
                  AND status IN ('scheduled', 'in_progress')
                  AND NOT (end_time <= @start_time OR start_time >= @end_time)
            )
                THROW 51337, 'REFEREE_CONFLICT', 1;
        END
        ELSE IF @auto_assign_referee = 1
        BEGIN
            SELECT TOP 1 @final_referee_id = r.referee_id
            FROM dbo.[referee] r WITH (UPDLOCK, HOLDLOCK)
            WHERE r.sport_id = @t_sport_id
              AND r.is_available = 1
              AND NOT EXISTS (
                  SELECT 1 FROM dbo.[booking] b
                  WHERE b.referee_id = r.referee_id
                    AND b.play_date = @match_date
                    AND b.status = 'confirmed'
                    AND NOT (b.end_time <= @start_time OR b.start_time >= @end_time)
              )
              AND NOT EXISTS (
                  SELECT 1 FROM dbo.[match] m
                  WHERE m.referee_id = r.referee_id
                    AND m.match_date = @match_date
                    AND m.status IN ('scheduled', 'in_progress')
                    AND NOT (m.end_time <= @start_time OR m.start_time >= @end_time)
              )
            ORDER BY r.referee_id ASC;

            IF @final_referee_id IS NULL
                THROW 51338, 'NO_REFEREE_AVAILABLE', 1;
        END
        ELSE
        BEGIN
            THROW 51339, 'REFEREE_REQUIRED', 1;
        END

        INSERT INTO dbo.[match] (
            tournament_id, court_id, referee_id, team1_id, team2_id,
            round, match_date, start_time, end_time, status
        )
        VALUES (
            @tournament_id, @court_id, @final_referee_id, @team1_id, @team2_id,
            @round, @match_date, @start_time, @end_time, 'scheduled'
        );

        DECLARE @match_id INT = CONVERT(INT, SCOPE_IDENTITY());

        IF @t_status = 'upcoming'
        BEGIN
            UPDATE dbo.[tournament]
            SET status = 'in_progress'
            WHERE tournament_id = @tournament_id;
        END

        COMMIT TRANSACTION;

        SELECT
            m.match_id,
            m.tournament_id,
            m.round,
            m.match_date,
            CONVERT(VARCHAR(5), m.start_time, 108) AS start_time,
            CONVERT(VARCHAR(5), m.end_time, 108) AS end_time,
            m.result,
            m.status,
            m.team1_id,
            t1.name AS team1_name,
            m.team2_id,
            t2.name AS team2_name,
            m.court_id,
            c.name AS court_name,
            m.referee_id,
            CASE
                WHEN rf.referee_id IS NOT NULL THEN LTRIM(RTRIM(CONCAT(rf.first_name, N' ', rf.last_name)))
                ELSE NULL
            END AS referee_name
        FROM dbo.[match] m
        JOIN dbo.[team] t1 ON t1.team_id = m.team1_id
        JOIN dbo.[team] t2 ON t2.team_id = m.team2_id
        JOIN dbo.[court] c ON c.court_id = m.court_id
        LEFT JOIN dbo.[referee] rf ON rf.referee_id = m.referee_id
        WHERE m.match_id = @match_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_match_record_result
    @admin_user_id  INT,
    @match_id       INT,
    @result         NVARCHAR(100) = NULL,
    @winner_team_id INT = NULL,
    @status         VARCHAR(20) = 'completed'
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_user_id)
        THROW 51300, 'UNAUTHORIZED_ADMIN', 1;

    DECLARE @team1_id INT;
    DECLARE @team2_id INT;
    SELECT @team1_id = team1_id, @team2_id = team2_id
    FROM dbo.[match]
    WHERE match_id = @match_id;

    IF @team1_id IS NULL
        THROW 51340, 'MATCH_NOT_FOUND', 1;

    IF @status NOT IN ('scheduled', 'in_progress', 'completed', 'cancelled')
        THROW 51341, 'INVALID_MATCH_STATUS', 1;

    IF @winner_team_id IS NOT NULL AND @winner_team_id NOT IN (@team1_id, @team2_id)
        THROW 51342, 'INVALID_MATCH_WINNER', 1;

    UPDATE dbo.[match]
    SET
        result = NULLIF(LTRIM(RTRIM(@result)), N''),
        winner_team_id = @winner_team_id,
        status = @status
    WHERE match_id = @match_id;

    SELECT
        m.match_id,
        m.tournament_id,
        m.round,
        m.match_date,
        CONVERT(VARCHAR(5), m.start_time, 108) AS start_time,
        CONVERT(VARCHAR(5), m.end_time, 108) AS end_time,
        m.result,
        m.status,
        m.team1_id,
        t1.name AS team1_name,
        m.team2_id,
        t2.name AS team2_name,
        m.winner_team_id,
        tw.name AS winner_team_name
    FROM dbo.[match] m
    JOIN dbo.[team] t1 ON t1.team_id = m.team1_id
    JOIN dbo.[team] t2 ON t2.team_id = m.team2_id
    LEFT JOIN dbo.[team] tw ON tw.team_id = m.winner_team_id
    WHERE m.match_id = @match_id;
END;
GO

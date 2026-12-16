-- ============================================================================
-- Procedure: dbo.sp_tournament_create
-- Purpose: Admin creates a new tournament for a sport.
-- Tables Touched: [admin], [sport], [tournament]
-- Caller: Backend tournament API (admin)
-- ============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_tournament_create
    @admin_user_id INT,
    @sport_id      INT,
    @name          NVARCHAR(150),
    @start_date    DATE,
    @end_date      DATE,
    @format        VARCHAR(50),
    @entry_fee     DECIMAL(10,2),
    @max_teams     INT,
    @prize         DECIMAL(10,2) = 0.00,
    @team_size     INT = 5
AS
BEGIN
    SET NOCOUNT ON;

    SET @team_size = COALESCE(@team_size, 5);

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_user_id)
        THROW 51300, 'UNAUTHORIZED_ADMIN', 1;

    SET @name = LTRIM(RTRIM(@name));
    IF NULLIF(@name, N'') IS NULL
        THROW 51303, 'TOURNAMENT_NAME_REQUIRED', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.sport WHERE sport_id = @sport_id)
        THROW 51301, 'SPORT_NOT_FOUND', 1;

    IF EXISTS (SELECT 1 FROM dbo.[tournament] WHERE LOWER(LTRIM(RTRIM(name))) = LOWER(@name))
        THROW 51302, 'TOURNAMENT_NAME_TAKEN', 1;

    IF @end_date < @start_date
        THROW 51304, 'INVALID_DATE_RANGE', 1;

    IF @max_teams < 2 OR @team_size NOT BETWEEN 2 AND 50 OR @entry_fee < 0 OR @prize < 0
        THROW 51305, 'INVALID_TOURNAMENT_PARAMS', 1;

    DECLARE @today DATE = CONVERT(date,SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time');
    DECLARE @initial_status VARCHAR(20) = CASE
        WHEN @today < @start_date THEN 'upcoming'
        WHEN @today <= @end_date THEN 'in_progress'
        ELSE 'completed'
    END;

    INSERT INTO dbo.[tournament] (
        sport_id, name, start_date, end_date, format, entry_fee, max_teams, team_size, prize, status
    )
    VALUES (
        @sport_id, @name, @start_date, @end_date, @format, @entry_fee, @max_teams, @team_size, @prize, @initial_status
    );

    DECLARE @tournament_id INT = CONVERT(INT, SCOPE_IDENTITY());

    SELECT
        t.tournament_id,
        t.name,
        t.sport_id,
        s.name AS sport_name,
        t.start_date,
        t.end_date,
        t.format,
        t.entry_fee,
        t.max_teams,
        t.team_size,
        t.prize,
        t.winner_team_id,
        t.status,
        0 AS registered_teams
    FROM dbo.[tournament] t
    JOIN dbo.sport s ON s.sport_id = t.sport_id
    WHERE t.tournament_id = @tournament_id;
END;
GO

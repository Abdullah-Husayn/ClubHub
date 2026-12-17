CREATE OR ALTER PROCEDURE dbo.sp_reschedule_coach_training_session
    @coach_id INT,
    @program_id INT,
    @session_number INT,
    @court_id INT,
    @session_date DATE,
    @start_time VARCHAR(5),
    @duration_hours INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @sport_id INT, @program_start DATE, @program_end DATE;
        SELECT @sport_id = co.sport_id, @program_start = tp.start_date, @program_end = tp.end_date
        FROM dbo.training_program tp WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.coach co ON co.user_id = tp.coach_id
        WHERE tp.program_id = @program_id AND tp.coach_id = @coach_id
          AND tp.status NOT IN ('cancelled', 'completed');
        IF @sport_id IS NULL THROW 51001, 'PROGRAM_NOT_FOUND', 1;

        DECLARE @amount_paid DECIMAL(10,2);
        IF NOT EXISTS (
            SELECT 1 FROM dbo.training_session WITH (UPDLOCK, HOLDLOCK)
            WHERE program_id = @program_id AND session_number = @session_number
              AND status = 'scheduled' AND session_date >= CAST(SYSDATETIME() AS DATE)
        ) THROW 51011, 'SESSION_NOT_RESCHEDULABLE', 1;
        SELECT @amount_paid = amount_paid FROM dbo.training_session
        WHERE program_id = @program_id AND session_number = @session_number;

        IF @duration_hours < 1 OR @duration_hours > 16
           OR TRY_CONVERT(TIME, @start_time) IS NULL
           OR DATEPART(MINUTE, TRY_CONVERT(TIME, @start_time)) <> 0
           OR DATEPART(HOUR, TRY_CONVERT(TIME, @start_time)) < 8
           OR DATEPART(HOUR, TRY_CONVERT(TIME, @start_time)) + @duration_hours > 24
            THROW 51009, 'INVALID_SESSION_TIME', 1;
        IF @session_date < CAST(SYSDATETIME() AS DATE)
           OR (@session_date = CAST(SYSDATETIME() AS DATE) AND TRY_CONVERT(TIME, @start_time) <= CAST(SYSDATETIME() AS TIME))
           OR @session_date < @program_start OR @session_date > @program_end
            THROW 51009, 'INVALID_SESSION_TIME', 1;

        DECLARE @court_name NVARCHAR(100), @court_status VARCHAR(20), @court_sport INT;
        SELECT @court_name = name, @court_status = status, @court_sport = sport_id
        FROM dbo.court WITH (UPDLOCK, HOLDLOCK) WHERE court_id = @court_id;
        IF @court_name IS NULL THROW 51002, 'COURT_NOT_FOUND', 1;
        IF @court_sport <> @sport_id THROW 51010, 'COURT_NOT_AVAILABLE_FOR_COACH', 1;
        IF @court_status <> 'available' THROW 51003, 'COURT_NOT_AVAILABLE', 1;

        DECLARE @start TIME = TRY_CONVERT(TIME, @start_time);
        DECLARE @end TIME = CASE WHEN DATEPART(HOUR, @start) + @duration_hours = 24
            THEN CAST('23:59:59' AS TIME)
            ELSE CAST(DATEADD(HOUR, @duration_hours, CAST(@start AS DATETIME2)) AS TIME) END;
        DECLARE @start_dt DATETIME2 = CAST(CONCAT(@session_date, ' ', @start_time) AS DATETIME2);
        DECLARE @end_dt DATETIME2 = CASE WHEN @end = CAST('23:59:59' AS TIME)
            THEN DATEADD(SECOND, -1, DATEADD(DAY, 1, CAST(@session_date AS DATETIME2)))
            ELSE CAST(CONCAT(@session_date, ' ', CONVERT(VARCHAR(8), @end, 108)) AS DATETIME2) END;

        IF EXISTS (SELECT 1 FROM dbo.booking WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id AND play_date = @session_date AND status = 'confirmed'
              AND start_time < @end AND end_time > @start) THROW 51005, 'COURT_ALREADY_BOOKED', 1;
        IF EXISTS (SELECT 1 FROM dbo.court_maintenance WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id AND status IN ('scheduled','in_progress')
              AND start_date < @end_dt AND end_date > @start_dt) THROW 51004, 'COURT_UNDER_MAINTENANCE', 1;
        IF EXISTS (SELECT 1 FROM dbo.training_session WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id AND session_date = @session_date AND status = 'scheduled'
              AND NOT (program_id = @program_id AND session_number = @session_number)
              AND start_time < @end AND end_time > @start) THROW 51006, 'COURT_SESSION_OVERLAP', 1;
        IF OBJECT_ID('dbo.[match]', 'U') IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.[match] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id AND match_date = @session_date
              AND status IN ('scheduled','in_progress') AND start_time < @end AND end_time > @start
        ) THROW 51007, 'COURT_MATCH_OVERLAP', 1;

        UPDATE dbo.training_session
        SET court_id = @court_id, session_date = @session_date, start_time = @start, end_time = @end
        WHERE program_id = @program_id AND session_number = @session_number;

        COMMIT TRANSACTION;
        SELECT @session_number AS session_number, @court_id AS court_id, @court_name AS court_name,
               @session_date AS session_date, CONVERT(VARCHAR(5), @start, 108) AS start_time,
               CASE WHEN @end = CAST('23:59:59' AS TIME) THEN '24:00' ELSE CONVERT(VARCHAR(5), @end, 108) END AS end_time,
               @amount_paid AS amount_paid,
               (SELECT wallet_balance FROM dbo.[user] WHERE user_id = @coach_id) AS wallet_balance;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

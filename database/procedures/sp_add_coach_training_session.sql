-- Purpose: Atomically reserve a court for a coach training session, charge the
--          coach's wallet, record the wallet transaction, and notify the coach.
-- Parameters: @coach_id, @program_id, @session_number, @court_id,
--             @session_date, @start_time, @duration_hours.
-- Tables touched: coach, training_program, court, booking, court_maintenance,
--                 training_session, match, user, wallet_transaction,
--                 notification, user_notification.
-- Caller: POST /api/coach/programs/:programId/sessions.
CREATE OR ALTER PROCEDURE dbo.sp_add_coach_training_session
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
        DECLARE @program_sport_id INT, @program_start DATE, @program_end DATE;
        SELECT @program_sport_id = tp.sport_id, @program_start = tp.start_date,
               @program_end = tp.end_date
        FROM dbo.training_program tp WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.coach co ON co.user_id = tp.coach_id
        WHERE tp.program_id = @program_id AND tp.coach_id = @coach_id
          AND tp.status NOT IN ('cancelled', 'completed');
        IF @program_sport_id IS NULL THROW 51001, 'PROGRAM_NOT_FOUND', 1;

        IF @duration_hours < 1 OR @duration_hours > 16
           OR TRY_CONVERT(TIME, @start_time) IS NULL
           OR DATEPART(MINUTE, TRY_CONVERT(TIME, @start_time)) <> 0
           OR DATEPART(SECOND, TRY_CONVERT(TIME, @start_time)) <> 0
           OR DATEPART(HOUR, TRY_CONVERT(TIME, @start_time)) < 8
           OR DATEPART(HOUR, TRY_CONVERT(TIME, @start_time)) + @duration_hours > 24
            THROW 51009, 'INVALID_SESSION_TIME', 1;

        IF @session_date < CAST(SYSDATETIME() AS DATE)
           OR (@session_date = CAST(SYSDATETIME() AS DATE)
               AND TRY_CONVERT(TIME, @start_time) <= CAST(SYSDATETIME() AS TIME))
           OR @session_date < @program_start OR @session_date > @program_end
            THROW 51009, 'INVALID_SESSION_TIME', 1;

        DECLARE @court_status VARCHAR(20), @court_sport_id INT;
        DECLARE @court_name NVARCHAR(100), @price_per_hour DECIMAL(10,2);
        SELECT @court_status = status, @court_sport_id = sport_id,
               @court_name = name, @price_per_hour = price_per_hour
        FROM dbo.court WITH (UPDLOCK, HOLDLOCK)
        WHERE court_id = @court_id;
        IF @court_name IS NULL THROW 51002, 'COURT_NOT_FOUND', 1;
        IF @court_sport_id <> @program_sport_id THROW 51010, 'COURT_NOT_AVAILABLE_FOR_COACH', 1;
        IF @court_status <> 'available' THROW 51003, 'COURT_NOT_AVAILABLE', 1;

        DECLARE @start_time_value TIME = TRY_CONVERT(TIME, @start_time);
        DECLARE @end_time TIME = CASE WHEN DATEPART(HOUR, @start_time_value) + @duration_hours = 24
            THEN CAST('23:59:59' AS TIME)
            ELSE CAST(DATEADD(HOUR, @duration_hours, CAST(@start_time_value AS DATETIME2)) AS TIME) END;
        DECLARE @start_datetime DATETIME2 = CAST(CONCAT(@session_date, ' ', @start_time) AS DATETIME2);
        DECLARE @end_datetime DATETIME2 = CASE WHEN @end_time = CAST('23:59:59' AS TIME)
            THEN DATEADD(SECOND, -1, DATEADD(DAY, 1, CAST(@session_date AS DATETIME2)))
            ELSE CAST(CONCAT(@session_date, ' ', CONVERT(VARCHAR(8), @end_time, 108)) AS DATETIME2) END;

        IF EXISTS (SELECT 1 FROM dbo.booking WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id AND play_date = @session_date AND status = 'confirmed'
              AND start_time < @end_time AND end_time > @start_time_value)
            THROW 51005, 'COURT_ALREADY_BOOKED', 1;

        IF EXISTS (SELECT 1 FROM dbo.court_maintenance WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id AND status IN ('scheduled', 'in_progress')
              AND start_date < @end_datetime AND end_date > @start_datetime)
            THROW 51004, 'COURT_UNDER_MAINTENANCE', 1;

        IF EXISTS (SELECT 1 FROM dbo.training_session WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id AND session_date = @session_date AND status = 'scheduled'
              AND start_time < @end_time AND end_time > @start_time_value)
            THROW 51006, 'COURT_SESSION_OVERLAP', 1;

        IF OBJECT_ID('dbo.[match]', 'U') IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.[match] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id AND match_date = @session_date
              AND status IN ('scheduled', 'in_progress')
              AND start_time < @end_time AND end_time > @start_time_value)
            THROW 51007, 'COURT_MATCH_OVERLAP', 1;

        DECLARE @current_balance DECIMAL(10,2), @amount DECIMAL(10,2);
        SELECT @current_balance = wallet_balance
        FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
        WHERE user_id = @coach_id;
        IF @current_balance IS NULL THROW 51001, 'PROGRAM_NOT_FOUND', 1;
        SET @amount = ROUND(@price_per_hour * @duration_hours, 2);
        IF @current_balance < @amount THROW 51008, 'INSUFFICIENT_WALLET_BALANCE', 1;

        INSERT INTO dbo.training_session
            (program_id, session_number, court_id, session_date, start_time, end_time, status)
        VALUES
            (@program_id, @session_number, @court_id, @session_date,
             @start_time_value, @end_time, 'scheduled');

        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance - @amount
        WHERE user_id = @coach_id;

        INSERT INTO dbo.wallet_transaction
            (user_id, amount, type, status, description, description_ar)
        VALUES
            (@coach_id, @amount, 'booking_fee', 'completed',
             CONCAT(N'Training session court booking: ', @court_name),
             CONCAT(N'حجز ملعب جلسة تدريبية: ', @court_name));

        DECLARE @message NVARCHAR(500) = CONCAT(N'Court session booked at ', @court_name,
            N' on ', CONVERT(NVARCHAR(10), @session_date, 23), N' from ',
            @start_time, N' for ', @duration_hours, N' hour(s). ',
            FORMAT(@amount, 'N2'), N' EGP was deducted from your wallet.');
        INSERT INTO dbo.notification (message, type, sent_at)
        VALUES (@message, 'wallet', SYSUTCDATETIME());
        DECLARE @notification_id INT = CONVERT(INT, SCOPE_IDENTITY());
        INSERT INTO dbo.user_notification (notification_id, user_id, is_read)
        VALUES (@notification_id, @coach_id, 0);

        COMMIT TRANSACTION;
        SELECT @session_number AS session_number, @court_id AS court_id,
               @court_name AS court_name, @session_date AS session_date,
               CONVERT(VARCHAR(5), @start_time_value, 108) AS start_time,
               CASE WHEN @end_time = CAST('23:59:59' AS TIME) THEN '24:00'
                    ELSE CONVERT(VARCHAR(5), @end_time, 108) END AS end_time,
               @amount AS amount_charged,
               (SELECT wallet_balance FROM dbo.[user] WHERE user_id = @coach_id) AS wallet_balance;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

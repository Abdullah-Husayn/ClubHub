-- ============================================================================
-- Procedure: dbo.sp_book_court
-- Purpose: Atomically validate, charge, and create a court booking.
-- Parameters: @member_id, @court_id, @play_date, @start_time, @duration.
-- Tables touched: booking, court, court_maintenance, training_session, match,
--                 member_membership, membership_plan, user.
-- Caller: Member booking API and legacy booking API.
-- ============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_book_court
    @member_id       INT,
    @court_id        INT,
    @play_date       DATE,
    @start_time      TIME,
    @duration        INT = 60
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @now DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time');

    BEGIN TRANSACTION;
    BEGIN TRY
        IF NOT EXISTS (SELECT 1 FROM dbo.[member] WHERE user_id = @member_id)
            THROW 51001, 'MEMBER_NOT_FOUND', 1;

        DECLARE @court_status VARCHAR(20);
        DECLARE @price_per_hour DECIMAL(10,2);
        SELECT @court_status = status, @price_per_hour = price_per_hour
        FROM dbo.[court] WITH (UPDLOCK, HOLDLOCK)
        WHERE court_id = @court_id;

        IF @court_status IS NULL THROW 51002, 'COURT_NOT_FOUND', 1;
        IF @court_status <> 'available' THROW 51003, 'COURT_NOT_AVAILABLE', 1;
        IF @duration <= 0 OR @duration > 1440
            THROW 51008, 'INVALID_BOOKING_DURATION', 1;
        IF @play_date < CAST(@now AS DATE)
           OR (@play_date = CAST(@now AS DATE) AND @start_time <= CAST(@now AS TIME(0)))
            THROW 51009, 'CANNOT_BOOK_PAST_SLOT', 1;

        DECLARE @start_minutes INT = DATEDIFF(MINUTE, CAST('00:00' AS TIME), @start_time);
        IF @start_minutes + @duration > 1440
            THROW 51010, 'INVALID_BOOKING_DURATION', 1;

        DECLARE @end_time TIME = CASE
            WHEN @start_minutes + @duration >= 1440 THEN CAST('23:59:59' AS TIME)
            ELSE CAST(DATEADD(MINUTE, @duration, CAST(@start_time AS DATETIME2)) AS TIME)
        END;
        DECLARE @start_datetime DATETIME2 = CAST(CONCAT(@play_date, ' ', CONVERT(VARCHAR(8), @start_time, 108)) AS DATETIME2);
        DECLARE @end_datetime DATETIME2 = CASE
            WHEN @start_minutes + @duration >= 1440 THEN DATEADD(SECOND, -1, DATEADD(DAY, 1, CAST(@play_date AS DATETIME2)))
            ELSE DATEADD(MINUTE, @duration, @start_datetime)
        END;

        IF EXISTS (
            SELECT 1 FROM dbo.[booking] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id AND play_date = @play_date AND status = 'confirmed'
              AND NOT (end_time <= @start_time OR start_time >= @end_time)
        ) THROW 51005, 'SLOT_ALREADY_BOOKED', 1;

        IF EXISTS (
            SELECT 1 FROM dbo.[court_maintenance] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id AND status IN ('scheduled', 'in_progress')
              AND NOT (end_date <= @start_datetime OR start_date >= @end_datetime)
        ) THROW 51004, 'COURT_UNDER_MAINTENANCE', 1;

        IF OBJECT_ID('dbo.training_session', 'U') IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.[training_session] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id AND session_date = @play_date AND status = 'scheduled'
              AND NOT (end_time <= @start_time OR start_time >= @end_time)
        ) THROW 51011, 'SLOT_BLOCKED_TRAINING', 1;

        IF OBJECT_ID('dbo.[match]', 'U') IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.[match] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id AND match_date = @play_date
              AND status IN ('scheduled', 'in_progress')
              AND NOT (end_time <= @start_time OR start_time >= @end_time)
        ) THROW 51012, 'SLOT_BLOCKED_MATCH', 1;

        DECLARE @discount_percentage DECIMAL(5,2) = 0.00;
        SELECT TOP 1 @discount_percentage = p.discount_percentage
        FROM dbo.[member_membership] mm
        JOIN dbo.[membership_plan] p ON mm.plan_id = p.plan_id
        WHERE mm.member_id = @member_id AND mm.status = 'active'
          AND @play_date BETWEEN mm.start_date AND mm.end_date
        ORDER BY p.discount_percentage DESC;

        DECLARE @base_price DECIMAL(10,2) = ROUND(@price_per_hour * (@duration / 60.0), 2);
        DECLARE @discount_applied DECIMAL(10,2) = ROUND(@base_price * (@discount_percentage / 100.0), 2);
        DECLARE @final_price DECIMAL(10,2) = @base_price - @discount_applied;
        DECLARE @current_wallet DECIMAL(10,2);
        SELECT @current_wallet = wallet_balance
        FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
        WHERE user_id = @member_id;

        IF @current_wallet IS NULL THROW 51013, 'MEMBER_NOT_FOUND', 1;
        IF @current_wallet < @final_price THROW 51006, 'INSUFFICIENT_WALLET_BALANCE', 1;

        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance - @final_price
        WHERE user_id = @member_id;

        INSERT INTO dbo.[booking] (
            member_id, court_id, play_date, start_time, end_time,
            base_price, discount_applied, final_price, status, booked_at
        )
        VALUES (
            @member_id, @court_id, @play_date, @start_time, @end_time,
            @base_price, @discount_applied, @final_price, 'confirmed', SYSUTCDATETIME()
        );

        DECLARE @new_booking_id INT = SCOPE_IDENTITY();
        COMMIT TRANSACTION;

        SELECT b.booking_id, b.play_date, b.start_time,
               DATEDIFF(MINUTE, b.start_time, b.end_time) AS duration, b.end_time,
               c.name AS court_name, s.name AS sport_name,
               b.base_price, b.discount_applied, b.final_price, b.status,
               u.wallet_balance AS new_wallet_balance
        FROM dbo.[booking] b
        JOIN dbo.[court] c ON c.court_id = b.court_id
        JOIN dbo.sport s ON s.sport_id = c.sport_id
        JOIN dbo.[user] u ON u.user_id = b.member_id
        WHERE b.booking_id = @new_booking_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

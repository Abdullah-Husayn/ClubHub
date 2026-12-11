-- ============================================================================
-- Procedure: sp_book_court (COMPLEX STORED PROCEDURE)
-- Purpose: Atomically books a court with:
--   1. Double booking prevention (no overlapping bookings on the same court).
--   2. Court maintenance check (no booking during maintenance periods).
--   3. Membership discount calculation from active membership plan at booking time.
--   4. Wallet balance verification and automatic deduction.
--   5. Optional referee assignment (matching court sport).
-- Parameters:
--   @member_id          INT
--   @court_id           INT
--   @play_date          DATE
--   @start_time         TIME
--   @duration           INT (in minutes, e.g. 60, 90, 120)
--   @request_referee    BIT = 0
-- Output: Returns booking confirmation details.
-- Tables Touched: [booking], [court], [court_maintenance], [member_membership],
--                 [membership_plan], [user], [referee]
-- ============================================================================

CREATE OR ALTER PROCEDURE dbo.sp_book_court
    @member_id          INT,
    @court_id           INT,
    @play_date          DATE,
    @start_time         TIME,
    @duration           INT = 60,
    @request_referee    BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    -- 1. Validate Member
    IF NOT EXISTS (SELECT 1 FROM dbo.[member] WHERE user_id = @member_id)
    BEGIN
        THROW 51001, 'MEMBER_NOT_FOUND', 1;
    END

    -- 2. Validate Court
    DECLARE @court_status VARCHAR(20);
    DECLARE @price_per_hour DECIMAL(10,2);
    DECLARE @sport_id INT;

    SELECT 
        @court_status = status,
        @price_per_hour = price_per_hour,
        @sport_id = sport_id
    FROM dbo.[court]
    WHERE court_id = @court_id;

    IF @court_status IS NULL
    BEGIN
        THROW 51002, 'COURT_NOT_FOUND', 1;
    END

    IF @court_status <> 'available'
    BEGIN
        THROW 51003, 'COURT_NOT_AVAILABLE', 1;
    END

    -- 3. Calculate derived End Time
    DECLARE @end_time TIME = DATEADD(minute, @duration, @start_time);

    -- 4. Check for Court Maintenance collision
    -- A court cannot be booked during a maintenance period
    DECLARE @start_datetime DATETIME2 = CAST(CONCAT(@play_date, ' ', @start_time) AS DATETIME2);
    DECLARE @end_datetime DATETIME2 = CAST(CONCAT(@play_date, ' ', @end_time) AS DATETIME2);

    IF EXISTS (
        SELECT 1 FROM dbo.[court_maintenance]
        WHERE court_id = @court_id
          AND status IN ('scheduled', 'in_progress')
          AND NOT (end_date <= @start_datetime OR start_date >= @end_datetime)
    )
    BEGIN
        THROW 51004, 'COURT_UNDER_MAINTENANCE', 1;
    END

    -- 5. Check for Double Booking (no overlapping bookings for the same court)
    IF EXISTS (
        SELECT 1 FROM dbo.[booking]
        WHERE court_id = @court_id
          AND play_date = @play_date
          AND status = 'confirmed'
          AND NOT (end_time <= @start_time OR start_time >= @end_time)
    )
    BEGIN
        THROW 51005, 'SLOT_ALREADY_BOOKED', 1;
    END

    -- 6. Check for active membership plan discount (calculated at booking time)
    DECLARE @discount_percentage DECIMAL(5,2) = 0.00;

    SELECT TOP 1 @discount_percentage = p.discount_percentage
    FROM dbo.[member_membership] mm
    JOIN dbo.[membership_plan] p ON mm.plan_id = p.plan_id
    WHERE mm.member_id = @member_id
      AND mm.status = 'active'
      AND @play_date BETWEEN mm.start_date AND mm.end_date
    ORDER BY p.discount_percentage DESC;

    -- 7. Calculate Pricing (Derived Attributes)
    DECLARE @base_price DECIMAL(10,2) = (@price_per_hour * (@duration / 60.0));
    DECLARE @discount_applied DECIMAL(10,2) = ROUND(@base_price * (@discount_percentage / 100.0), 2);
    DECLARE @final_price DECIMAL(10,2) = @base_price - @discount_applied;

    -- 8. Check Member Wallet Balance
    DECLARE @current_wallet DECIMAL(10,2);
    SELECT @current_wallet = wallet_balance FROM dbo.[user] WHERE user_id = @member_id;

    IF @current_wallet < @final_price
    BEGIN
        THROW 51006, 'INSUFFICIENT_WALLET_BALANCE', 1;
    END

    -- 9. Optional: Find an available conflict-free referee specializing in this sport
    DECLARE @assigned_referee_id INT = NULL;
    IF @request_referee = 1
    BEGIN
        SELECT TOP 1 @assigned_referee_id = r.referee_id
        FROM dbo.[referee] r
        WHERE r.sport_id = @sport_id
          AND r.is_available = 1
          AND NOT EXISTS (
              SELECT 1 FROM dbo.[booking] b
              WHERE b.referee_id = r.referee_id
                AND b.play_date = @play_date
                AND b.status = 'confirmed'
                AND NOT (b.end_time <= @start_time OR b.start_time >= @end_time)
          )
          AND NOT EXISTS (
              SELECT 1 FROM dbo.[match] m
              WHERE m.referee_id = r.referee_id
                AND m.match_date = @play_date
                AND m.status IN ('scheduled', 'in_progress')
                AND NOT (m.end_time <= @start_time OR m.start_time >= @end_time)
          )
        ORDER BY r.referee_id ASC;

        IF @assigned_referee_id IS NULL
        BEGIN
            THROW 51007, 'NO_REFEREE_AVAILABLE', 1;
        END
    END

    -- 10. Atomic Execution: Deduct Wallet & Create Booking
    BEGIN TRANSACTION;
    BEGIN TRY
        -- Deduct from member wallet
        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance - @final_price
        WHERE user_id = @member_id;

        -- Create booking
        INSERT INTO dbo.[booking] (
            member_id,
            court_id,
            referee_id,
            play_date,
            start_time,
            duration,
            end_time,
            base_price,
            discount_applied,
            final_price,
            status,
            request_a_referee,
            booked_at
        )
        VALUES (
            @member_id,
            @court_id,
            @assigned_referee_id,
            @play_date,
            @start_time,
            @duration,
            @end_time,
            @base_price,
            @discount_applied,
            @final_price,
            'confirmed',
            @request_referee,
            SYSUTCDATETIME()
        );

        DECLARE @new_booking_id INT = SCOPE_IDENTITY();

        COMMIT TRANSACTION;

        -- Return booking confirmation
        SELECT 
            b.booking_id,
            b.play_date,
            b.start_time,
            b.duration,
            b.end_time,
            c.name AS court_name,
            s.name AS sport_name,
            b.base_price,
            b.discount_applied,
            b.final_price,
            b.status,
            r.first_name + ' ' + r.last_name AS referee_name,
            u.wallet_balance AS new_wallet_balance
        FROM dbo.[booking] b
        JOIN dbo.[court] c ON b.court_id = c.court_id
        JOIN dbo.sport s ON c.sport_id = s.sport_id
        JOIN dbo.[user] u ON b.member_id = u.user_id
        LEFT JOIN dbo.[referee] r ON b.referee_id = r.referee_id
        WHERE b.booking_id = @new_booking_id;

    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

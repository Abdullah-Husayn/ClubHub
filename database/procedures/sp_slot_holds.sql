-- ============================================================================
-- Script: sp_slot_holds.sql
-- Description: Stored procedures for court slot retrieval, holding, confirming,
--              releasing, and inspecting slot holds.
-- Database: Microsoft SQL Server (T-SQL)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Procedure: dbo.sp_get_court_slots
-- Returns all fixed 1-hour slots (08:00 to 24:00) for a given court and date
-- with computed availability, pricing, and active hold status.
-- ----------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.sp_get_court_slots
    @court_id INT,
    @play_date DATE,
    @current_user_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- Validate court
    DECLARE @court_name NVARCHAR(100);
    DECLARE @sport_id INT;
    DECLARE @sport_name NVARCHAR(50);
    DECLARE @price_per_hour DECIMAL(10,2);
    DECLARE @court_status VARCHAR(20);

    SELECT 
        @court_name = c.name,
        @sport_id = c.sport_id,
        @sport_name = s.name,
        @price_per_hour = c.price_per_hour,
        @court_status = c.status
    FROM dbo.[court] c
    JOIN dbo.sport s ON c.sport_id = s.sport_id
    WHERE c.court_id = @court_id;

    IF @court_name IS NULL
    BEGIN
        THROW 51001, 'COURT_NOT_FOUND', 1;
    END

    -- User discount percentage if member
    DECLARE @discount_percentage DECIMAL(5,2) = 0.00;
    IF @current_user_id IS NOT NULL
    BEGIN
        SELECT TOP 1 @discount_percentage = p.discount_percentage
        FROM dbo.[member_membership] mm
        JOIN dbo.[membership_plan] p ON mm.plan_id = p.plan_id
        WHERE mm.member_id = @current_user_id
          AND mm.status = 'active'
          AND @play_date BETWEEN mm.start_date AND mm.end_date
        ORDER BY p.discount_percentage DESC;

        SET @discount_percentage = ISNULL(@discount_percentage, 0.00);
    END

    -- Temporary table for slots
    ;WITH HoursTable AS (
        SELECT 1 AS slot_index, 8 AS h_start, 9 AS h_end UNION ALL
        SELECT 2, 9, 10 UNION ALL
        SELECT 3, 10, 11 UNION ALL
        SELECT 4, 11, 12 UNION ALL
        SELECT 5, 12, 13 UNION ALL
        SELECT 6, 13, 14 UNION ALL
        SELECT 7, 14, 15 UNION ALL
        SELECT 8, 15, 16 UNION ALL
        SELECT 9, 16, 17 UNION ALL
        SELECT 10, 17, 18 UNION ALL
        SELECT 11, 18, 19 UNION ALL
        SELECT 12, 19, 20 UNION ALL
        SELECT 13, 20, 21 UNION ALL
        SELECT 14, 21, 22 UNION ALL
        SELECT 15, 22, 23 UNION ALL
        SELECT 16, 23, 24
    ),
    SlotDefinitions AS (
        SELECT 
            slot_index,
            TIMEFROMPARTS(h_start, 0, 0, 0, 0) AS start_time,
            CASE 
                WHEN h_end = 24 THEN TIMEFROMPARTS(23, 59, 59, 0, 0)
                ELSE TIMEFROMPARTS(h_end, 0, 0, 0, 0)
            END AS end_time,
            FORMAT(TIMEFROMPARTS(h_start, 0, 0, 0, 0), N'hh\:mm') + ' - ' + 
            CASE 
                WHEN h_end = 24 THEN '24:00'
                ELSE FORMAT(TIMEFROMPARTS(h_end, 0, 0, 0, 0), N'hh\:mm')
            END AS label,
            CASE 
                WHEN h_end = 24 THEN DATEADD(SECOND, -1, DATEADD(DAY, 1, CAST(@play_date AS DATETIME2)))
                ELSE CAST(CONCAT(@play_date, ' ', FORMAT(TIMEFROMPARTS(h_end, 0, 0, 0, 0), N'hh\:mm')) AS DATETIME2)
            END AS end_datetime,
            CAST(CONCAT(@play_date, ' ', FORMAT(TIMEFROMPARTS(h_start, 0, 0, 0, 0), N'hh\:mm')) AS DATETIME2) AS start_datetime
        FROM HoursTable
    )
    SELECT 
        s.slot_index,
        s.label,
        CONVERT(VARCHAR(5), s.start_time, 108) AS start_time,
        CASE WHEN s.slot_index = 16 THEN '24:00' ELSE CONVERT(VARCHAR(5), s.end_time, 108) END AS end_time,
        @court_id AS court_id,
        @court_name AS court_name,
        @sport_name AS sport_name,
        @price_per_hour AS base_price,
        ROUND((@price_per_hour * @discount_percentage) / 100.0, 2) AS discount_applied,
        ROUND(@price_per_hour - ((@price_per_hour * @discount_percentage) / 100.0), 2) AS final_price,
        CASE
            -- Past slot check
            WHEN @play_date < CAST(SYSDATETIME() AS DATE) 
                 OR (@play_date = CAST(SYSDATETIME() AS DATE) AND s.start_time <= CAST(SYSDATETIME() AS TIME))
                THEN 'past'
            -- Court closed or inactive
            WHEN @court_status <> 'available'
                THEN 'unavailable'
            -- Maintenance collision
            WHEN EXISTS (
                SELECT 1 FROM dbo.[court_maintenance] m
                WHERE m.court_id = @court_id
                  AND m.status IN ('scheduled', 'in_progress')
                  AND NOT (m.end_date <= s.start_datetime OR m.start_date >= s.end_datetime)
            ) THEN 'maintenance'
            -- Confirmed booking collision
            WHEN EXISTS (
                SELECT 1 FROM dbo.[booking] b
                WHERE b.court_id = @court_id
                  AND b.play_date = @play_date
                  AND b.status = 'confirmed'
                  AND NOT (b.end_time <= s.start_time OR b.start_time >= s.end_time)
            ) THEN 'booked'
            -- Training session collision (if exists)
            WHEN OBJECT_ID('dbo.training_session', 'U') IS NOT NULL AND EXISTS (
                SELECT 1 FROM dbo.[training_session] ts
                WHERE ts.court_id = @court_id
                  AND ts.session_date = @play_date
                  AND ts.status = 'scheduled'
                  AND NOT (ts.end_time <= s.start_time OR ts.start_time >= s.end_time)
            ) THEN 'training'
            -- Tournament match collision (if exists)
            WHEN OBJECT_ID('dbo.match', 'U') IS NOT NULL AND EXISTS (
                SELECT 1 FROM dbo.[match] tm
                WHERE tm.court_id = @court_id
                  AND tm.match_date = @play_date
                  AND tm.status IN ('scheduled', 'in_progress')
                  AND NOT (tm.end_time <= s.start_time OR tm.start_time >= s.end_time)
            ) THEN 'match'
            -- Active hold collision
            WHEN EXISTS (
                SELECT 1 FROM dbo.[slot_hold] sh
                WHERE sh.court_id = @court_id
                  AND sh.play_date = @play_date
                  AND sh.status = 'Active'
                  AND sh.expires_at > SYSDATETIME()
                  AND NOT (sh.end_time <= s.start_time OR sh.start_time >= s.end_time)
            ) THEN 'held'
            ELSE 'available'
        END AS status,
        -- Check if current user owns an active hold on this slot
        CASE 
            WHEN @current_user_id IS NOT NULL AND EXISTS (
                SELECT 1 FROM dbo.[slot_hold] sh
                WHERE sh.court_id = @court_id
                  AND sh.play_date = @play_date
                  AND sh.status = 'Active'
                  AND sh.user_id = @current_user_id
                  AND sh.expires_at > SYSDATETIME()
                  AND NOT (sh.end_time <= s.start_time OR sh.start_time >= s.end_time)
            ) THEN 1
            ELSE 0
        END AS is_my_hold,
        -- Return hold_id if current user holds it
        (
            SELECT TOP 1 sh.hold_id
            FROM dbo.[slot_hold] sh
            WHERE sh.court_id = @court_id
              AND sh.play_date = @play_date
              AND sh.status = 'Active'
              AND (@current_user_id IS NOT NULL AND sh.user_id = @current_user_id)
              AND sh.expires_at > SYSDATETIME()
              AND NOT (sh.end_time <= s.start_time OR sh.start_time >= s.end_time)
            ORDER BY sh.created_at DESC
        ) AS my_hold_id,
        -- Seconds remaining if current user holds it
        (
            SELECT TOP 1 DATEDIFF(SECOND, SYSDATETIME(), sh.expires_at)
            FROM dbo.[slot_hold] sh
            WHERE sh.court_id = @court_id
              AND sh.play_date = @play_date
              AND sh.status = 'Active'
              AND (@current_user_id IS NOT NULL AND sh.user_id = @current_user_id)
              AND sh.expires_at > SYSDATETIME()
              AND NOT (sh.end_time <= s.start_time OR sh.start_time >= s.end_time)
            ORDER BY sh.created_at DESC
        ) AS seconds_remaining
    FROM SlotDefinitions s
    ORDER BY s.slot_index ASC;
END;
GO

-- ----------------------------------------------------------------------------
-- 2. Procedure: dbo.sp_hold_slot
-- Releases any prior active hold of the same user, validates constraints,
-- locks the court row with UPDLOCK and HOLDLOCK, computes pricing, and inserts
-- an active hold with expires_at = DATEADD(SECOND, @hold_seconds, SYSDATETIME()).
-- ----------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.sp_hold_slot
    @user_id INT,
    @court_id INT,
    @play_date DATE,
    @start_time TIME,
    @end_time TIME,
    @hold_seconds INT = 60
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    -- Validate user
    DECLARE @user_type VARCHAR(10);
    SELECT @user_type = user_type FROM dbo.[user] WHERE user_id = @user_id;

    IF @user_type IS NULL
    BEGIN
        THROW 51003, 'USER_NOT_FOUND', 1;
    END

    -- Release any prior active holds for this user
    UPDATE dbo.[slot_hold]
    SET status = 'Released'
    WHERE user_id = @user_id 
      AND status = 'Active';

    BEGIN TRANSACTION;
    BEGIN TRY
        -- Lock court with UPDLOCK, HOLDLOCK to serialize hold placement
        DECLARE @court_name NVARCHAR(100);
        DECLARE @sport_name NVARCHAR(50);
        DECLARE @price_per_hour DECIMAL(10,2);
        DECLARE @court_status VARCHAR(20);

        SELECT 
            @court_name = c.name,
            @sport_name = s.name,
            @price_per_hour = c.price_per_hour,
            @court_status = c.status
        FROM dbo.[court] c WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.sport s ON c.sport_id = s.sport_id
        WHERE c.court_id = @court_id;

        IF @court_name IS NULL
        BEGIN
            THROW 51001, 'COURT_NOT_FOUND', 1;
        END

        IF @court_status <> 'available'
        BEGIN
            THROW 51002, 'COURT_NOT_AVAILABLE', 1;
        END

        -- Validate dates and times
        IF @play_date < CAST(SYSDATETIME() AS DATE) 
           OR (@play_date = CAST(SYSDATETIME() AS DATE) AND @start_time <= CAST(SYSDATETIME() AS TIME))
        BEGIN
            THROW 51004, 'CANNOT_HOLD_PAST_SLOT', 1;
        END

        IF @end_time <= @start_time
        BEGIN
            THROW 51005, 'INVALID_SLOT_TIME', 1;
        END

        -- Build DATETIME2 values for maintenance check
        DECLARE @start_dt DATETIME2 = CAST(CONCAT(@play_date, ' ', CONVERT(VARCHAR(8), @start_time, 108)) AS DATETIME2);
        DECLARE @end_dt DATETIME2;
        IF @end_time >= '23:59:00'
            SET @end_dt = DATEADD(SECOND, -1, DATEADD(DAY, 1, CAST(@play_date AS DATETIME2)));
        ELSE
            SET @end_dt = CAST(CONCAT(@play_date, ' ', CONVERT(VARCHAR(8), @end_time, 108)) AS DATETIME2);

        -- 1. Check overlapping confirmed bookings
        IF EXISTS (
            SELECT 1 FROM dbo.[booking] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id
              AND play_date = @play_date
              AND status = 'confirmed'
              AND NOT (end_time <= @start_time OR start_time >= @end_time)
        )
        BEGIN
            THROW 51006, 'SLOT_ALREADY_BOOKED', 1;
        END

        -- 2. Check overlapping maintenance
        IF EXISTS (
            SELECT 1 FROM dbo.[court_maintenance] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id
              AND status IN ('scheduled', 'in_progress')
              AND NOT (end_date <= @start_dt OR start_date >= @end_dt)
        )
        BEGIN
            THROW 51007, 'COURT_UNDER_MAINTENANCE', 1;
        END

        -- 3. Check overlapping training session
        IF OBJECT_ID('dbo.training_session', 'U') IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.[training_session] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id
              AND session_date = @play_date
              AND status = 'scheduled'
              AND NOT (end_time <= @start_time OR start_time >= @end_time)
        )
        BEGIN
            THROW 51008, 'SLOT_BLOCKED_TRAINING', 1;
        END

        -- 4. Check overlapping tournament match
        IF OBJECT_ID('dbo.match', 'U') IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.[match] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id
              AND match_date = @play_date
              AND status IN ('scheduled', 'in_progress')
              AND NOT (end_time <= @start_time OR start_time >= @end_time)
        )
        BEGIN
            THROW 51009, 'SLOT_BLOCKED_MATCH', 1;
        END

        -- 5. Check overlapping active hold by another user
        IF EXISTS (
            SELECT 1 FROM dbo.[slot_hold] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id
              AND play_date = @play_date
              AND status = 'Active'
              AND expires_at > SYSDATETIME()
              AND user_id <> @user_id
              AND NOT (end_time <= @start_time OR start_time >= @end_time)
        )
        BEGIN
            THROW 51010, 'SLOT_ALREADY_HELD', 1;
        END

        -- Compute price inside DB
        DECLARE @duration_minutes INT;
        IF @end_time >= '23:59:00'
            SET @duration_minutes = DATEDIFF(MINUTE, @start_time, '23:59:59') + 1;
        ELSE
            SET @duration_minutes = DATEDIFF(MINUTE, @start_time, @end_time);

        DECLARE @hours DECIMAL(10,2) = @duration_minutes / 60.0;
        DECLARE @base_price DECIMAL(10,2) = ROUND(@price_per_hour * @hours, 2);

        -- Membership discount check: only members with active plan
        DECLARE @discount_percentage DECIMAL(5,2) = 0.00;
        IF @user_type = 'member'
        BEGIN
            SELECT TOP 1 @discount_percentage = p.discount_percentage
            FROM dbo.[member_membership] mm
            JOIN dbo.[membership_plan] p ON mm.plan_id = p.plan_id
            WHERE mm.member_id = @user_id
              AND mm.status = 'active'
              AND @play_date BETWEEN mm.start_date AND mm.end_date
            ORDER BY p.discount_percentage DESC;

            SET @discount_percentage = ISNULL(@discount_percentage, 0.00);
        END

        DECLARE @discount_applied DECIMAL(10,2) = ROUND((@base_price * @discount_percentage) / 100.0, 2);
        DECLARE @final_price DECIMAL(10,2) = @base_price - @discount_applied;

        -- Strictly use database clock SYSDATETIME()
        DECLARE @expires_at DATETIME2 = DATEADD(SECOND, @hold_seconds, SYSDATETIME());

        INSERT INTO dbo.[slot_hold] (
            user_id,
            court_id,
            play_date,
            start_time,
            end_time,
            base_price,
            discount_applied,
            final_price,
            created_at,
            expires_at,
            status
        )
        VALUES (
            @user_id,
            @court_id,
            @play_date,
            @start_time,
            @end_time,
            @base_price,
            @discount_applied,
            @final_price,
            SYSDATETIME(),
            @expires_at,
            'Active'
        );

        DECLARE @new_hold_id INT = SCOPE_IDENTITY();

        COMMIT TRANSACTION;

        -- Return the created hold
        SELECT 
            h.hold_id,
            h.user_id,
            h.court_id,
            @court_name AS court_name,
            @sport_name AS sport_name,
            h.play_date,
            CONVERT(VARCHAR(5), h.start_time, 108) AS start_time,
            CASE WHEN h.end_time >= '23:59:00' THEN '24:00' ELSE CONVERT(VARCHAR(5), h.end_time, 108) END AS end_time,
            h.base_price,
            h.discount_applied,
            h.final_price,
            h.status,
            h.created_at,
            h.expires_at,
            DATEDIFF(SECOND, SYSDATETIME(), h.expires_at) AS seconds_remaining
        FROM dbo.[slot_hold] h
        WHERE h.hold_id = @new_hold_id;

    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- ----------------------------------------------------------------------------
-- 3. Procedure: dbo.sp_confirm_hold
-- Atomically verifies the hold, checks wallet balance, deducts price, creates
-- the booking, marks hold Converted, and commits. Calling twice fails cleanly.
-- ----------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.sp_confirm_hold
    @hold_id INT,
    @user_id INT,
    @request_referee BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRANSACTION;
    BEGIN TRY
        -- Lock the hold row
        DECLARE @h_user_id INT;
        DECLARE @h_court_id INT;
        DECLARE @h_play_date DATE;
        DECLARE @h_start_time TIME;
        DECLARE @h_end_time TIME;
        DECLARE @h_base_price DECIMAL(10,2);
        DECLARE @h_discount_applied DECIMAL(10,2);
        DECLARE @h_final_price DECIMAL(10,2);
        DECLARE @h_status VARCHAR(20);
        DECLARE @h_expires_at DATETIME2;

        SELECT 
            @h_user_id = user_id,
            @h_court_id = court_id,
            @h_play_date = play_date,
            @h_start_time = start_time,
            @h_end_time = end_time,
            @h_base_price = base_price,
            @h_discount_applied = discount_applied,
            @h_final_price = final_price,
            @h_status = status,
            @h_expires_at = expires_at
        FROM dbo.[slot_hold] WITH (UPDLOCK)
        WHERE hold_id = @hold_id;

        IF @h_user_id IS NULL OR @h_user_id <> @user_id
        BEGIN
            THROW 51011, 'HOLD_NOT_FOUND', 1;
        END

        -- Calling twice must fail cleanly without double-charging
        IF @h_status = 'Converted'
        BEGIN
            THROW 51012, 'HOLD_ALREADY_CONFIRMED', 1;
        END

        IF @h_status = 'Released'
        BEGIN
            THROW 51013, 'HOLD_CANCELLED', 1;
        END

        IF @h_status <> 'Active'
        BEGIN
            THROW 51014, 'HOLD_NOT_ACTIVE', 1;
        END

        -- Check expiration strictly against SYSDATETIME()
        IF @h_expires_at <= SYSDATETIME()
        BEGIN
            UPDATE dbo.[slot_hold]
            SET status = 'Expired'
            WHERE hold_id = @hold_id;

            THROW 51015, 'HOLD_EXPIRED', 1;
        END

        -- Re-check for any overlapping confirmed bookings
        IF EXISTS (
            SELECT 1 FROM dbo.[booking] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @h_court_id
              AND play_date = @h_play_date
              AND status = 'confirmed'
              AND NOT (end_time <= @h_start_time OR start_time >= @h_end_time)
        )
        BEGIN
            THROW 51006, 'SLOT_ALREADY_BOOKED', 1;
        END

        -- Lock user row with UPDLOCK and verify balance
        DECLARE @current_balance DECIMAL(10,2);
        SELECT @current_balance = wallet_balance
        FROM dbo.[user] WITH (UPDLOCK)
        WHERE user_id = @user_id;

        IF @current_balance IS NULL
        BEGIN
            THROW 51003, 'USER_NOT_FOUND', 1;
        END

        IF @current_balance < @h_final_price
        BEGIN
            THROW 51016, 'INSUFFICIENT_WALLET_BALANCE', 1;
        END

        -- Optional: Assign an available conflict-free referee matching court sport
        DECLARE @assigned_referee_id INT = NULL;
        IF @request_referee = 1
        BEGIN
            DECLARE @h_sport_id INT;
            SELECT @h_sport_id = sport_id FROM dbo.[court] WHERE court_id = @h_court_id;

            SELECT TOP 1 @assigned_referee_id = r.referee_id
            FROM dbo.[referee] r
            WHERE r.sport_id = @h_sport_id
              AND r.is_available = 1
              AND NOT EXISTS (
                  SELECT 1 FROM dbo.[booking] b
                  WHERE b.referee_id = r.referee_id
                    AND b.play_date = @h_play_date
                    AND b.status = 'confirmed'
                    AND NOT (b.end_time <= @h_start_time OR b.start_time >= @h_end_time)
              )
              AND NOT EXISTS (
                  SELECT 1 FROM dbo.[match] m
                  WHERE m.referee_id = r.referee_id
                    AND m.match_date = @h_play_date
                    AND m.status IN ('scheduled', 'in_progress')
                    AND NOT (m.end_time <= @h_start_time OR m.start_time >= @h_end_time)
              )
            ORDER BY r.referee_id ASC;

            IF @assigned_referee_id IS NULL
            BEGIN
                THROW 51017, 'NO_REFEREE_AVAILABLE', 1;
            END
        END

        -- Deduct from wallet
        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance - @h_final_price
        WHERE user_id = @user_id;

        -- Calculate duration in minutes
        DECLARE @duration INT;
        IF @h_end_time >= '23:59:00'
            SET @duration = DATEDIFF(MINUTE, @h_start_time, '23:59:59') + 1;
        ELSE
            SET @duration = DATEDIFF(MINUTE, @h_start_time, @h_end_time);

        -- Insert confirmed booking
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
            @user_id,
            @h_court_id,
            @assigned_referee_id,
            @h_play_date,
            @h_start_time,
            @duration,
            @h_end_time,
            @h_base_price,
            @h_discount_applied,
            @h_final_price,
            'confirmed',
            @request_referee,
            SYSDATETIME()
        );

        DECLARE @new_booking_id INT = SCOPE_IDENTITY();

        -- Mark hold Converted
        UPDATE dbo.[slot_hold]
        SET status = 'Converted'
        WHERE hold_id = @hold_id;

        COMMIT TRANSACTION;

        -- Return booking details
        SELECT 
            @new_booking_id AS booking_id,
            @hold_id AS hold_id,
            @user_id AS user_id,
            @h_court_id AS court_id,
            c.name AS court_name,
            s.name AS sport_name,
            @h_play_date AS play_date,
            CONVERT(VARCHAR(5), @h_start_time, 108) AS start_time,
            CASE WHEN @h_end_time >= '23:59:00' THEN '24:00' ELSE CONVERT(VARCHAR(5), @h_end_time, 108) END AS end_time,
            @h_base_price AS base_price,
            @h_discount_applied AS discount_applied,
            @h_final_price AS final_price,
            'confirmed' AS status,
            @request_referee AS request_a_referee,
            @assigned_referee_id AS referee_id,
            (SELECT LTRIM(RTRIM(CONCAT(rf.first_name, N' ', rf.last_name))) FROM dbo.[referee] rf WHERE rf.referee_id = @assigned_referee_id) AS referee_name,
            (@current_balance - @h_final_price) AS new_wallet_balance
        FROM dbo.[court] c
        JOIN dbo.sport s ON c.sport_id = s.sport_id
        WHERE c.court_id = @h_court_id;

    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- ----------------------------------------------------------------------------
-- 4. Procedure: dbo.sp_release_hold
-- Releases an active hold if owned by the user.
-- ----------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.sp_release_hold
    @hold_id INT,
    @user_id INT
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE dbo.[slot_hold]
    SET status = 'Released'
    WHERE hold_id = @hold_id
      AND user_id = @user_id
      AND status = 'Active';

    SELECT 
        hold_id,
        user_id,
        status
    FROM dbo.[slot_hold]
    WHERE hold_id = @hold_id AND user_id = @user_id;
END;
GO

-- ----------------------------------------------------------------------------
-- 5. Procedure: dbo.sp_get_hold
-- Returns hold details, remaining seconds (strictly from SYSDATETIME()),
-- and current wallet balance.
-- ----------------------------------------------------------------------------
CREATE OR ALTER PROCEDURE dbo.sp_get_hold
    @hold_id INT,
    @user_id INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT 
        h.hold_id,
        h.user_id,
        h.court_id,
        c.name AS court_name,
        s.name AS sport_name,
        h.play_date,
        CONVERT(VARCHAR(5), h.start_time, 108) AS start_time,
        CASE WHEN h.end_time >= '23:59:00' THEN '24:00' ELSE CONVERT(VARCHAR(5), h.end_time, 108) END AS end_time,
        h.base_price,
        h.discount_applied,
        h.final_price,
        h.created_at,
        h.expires_at,
        h.status,
        CASE 
            WHEN h.status = 'Active' AND h.expires_at > SYSDATETIME() 
            THEN DATEDIFF(SECOND, SYSDATETIME(), h.expires_at)
            ELSE 0 
        END AS seconds_remaining,
        u.wallet_balance
    FROM dbo.[slot_hold] h
    JOIN dbo.[court] c ON h.court_id = c.court_id
    JOIN dbo.sport s ON c.sport_id = s.sport_id
    JOIN dbo.[user] u ON u.user_id = @user_id
    WHERE h.hold_id = @hold_id AND h.user_id = @user_id;
END;
GO

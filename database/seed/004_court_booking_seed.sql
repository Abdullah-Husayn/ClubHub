-- ============================================================================
-- Script: 004_court_booking_seed.sql
-- Description: Realistic seed data for testing the court booking & hold system:
--   - Sets wallet balance to 5000.00 for Admin, Coach, and Member.
--   - Inserts a confirmed booking for tomorrow on Court 1 (10:00 - 11:00).
--   - Inserts an expired hold for tomorrow on Court 1 (14:00 - 15:00).
--   - Inserts a maintenance window for tomorrow on Court 2 (12:00 - 16:00).
-- Database: Microsoft SQL Server (T-SQL)
-- ============================================================================

-- 1. Ensure test users have wallet balance of 5000.00
UPDATE dbo.[user]
SET wallet_balance = 5000.00
WHERE email IN ('admin@clubhub.com', 'coach@clubhub.com', 'alex@clubhub.com');

PRINT 'Updated wallet balances to 5000.00 for admin, coach, and member.';

-- 2. Variables for target users and courts
DECLARE @admin_id INT = (SELECT user_id FROM dbo.[user] WHERE email = 'admin@clubhub.com');
DECLARE @coach_id INT = (SELECT user_id FROM dbo.[user] WHERE email = 'coach@clubhub.com');
DECLARE @member_id INT = (SELECT user_id FROM dbo.[user] WHERE email = 'alex@clubhub.com');

DECLARE @court1_id INT = 1; -- Football court
DECLARE @court2_id INT = 2; -- Tennis court

DECLARE @tomorrow DATE = DATEADD(DAY, 1, CAST(SYSDATETIME() AS DATE));

-- 3. Confirmed Booking on Court 1 tomorrow at 10:00 - 11:00
IF NOT EXISTS (
    SELECT 1 FROM dbo.[booking]
    WHERE court_id = @court1_id
      AND play_date = @tomorrow
      AND start_time = '10:00:00'
      AND status = 'confirmed'
)
BEGIN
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
        @court1_id,
        NULL,
        @tomorrow,
        '10:00:00',
        60,
        '11:00:00',
        350.00,
        0.00,
        350.00,
        'confirmed',
        0,
        SYSDATETIME()
    );
    PRINT 'Inserted seed confirmed booking on Court 1.';
END
ELSE
BEGIN
    PRINT 'Seed confirmed booking on Court 1 already exists.';
END

-- 4. Expired Hold on Court 1 tomorrow at 14:00 - 15:00
IF NOT EXISTS (
    SELECT 1 FROM dbo.[slot_hold]
    WHERE court_id = @court1_id
      AND play_date = @tomorrow
      AND start_time = '14:00:00'
)
BEGIN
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
        @coach_id,
        @court1_id,
        @tomorrow,
        '14:00:00',
        '15:00:00',
        350.00,
        0.00,
        350.00,
        DATEADD(HOUR, -2, SYSDATETIME()),
        DATEADD(HOUR, -1, SYSDATETIME()),
        'Expired'
    );
    PRINT 'Inserted seed expired hold on Court 1.';
END
ELSE
BEGIN
    PRINT 'Seed expired hold on Court 1 already exists.';
END

-- 5. Maintenance Period on Court 2 tomorrow from 12:00 to 16:00
DECLARE @maint_start DATETIME2 = CAST(CONCAT(@tomorrow, ' 12:00:00') AS DATETIME2);
DECLARE @maint_end DATETIME2 = CAST(CONCAT(@tomorrow, ' 16:00:00') AS DATETIME2);

IF NOT EXISTS (
    SELECT 1 FROM dbo.[court_maintenance]
    WHERE court_id = @court2_id
      AND start_date = @maint_start
      AND status = 'scheduled'
)
BEGIN
    INSERT INTO dbo.[court_maintenance] (
        court_id,
        admin_id,
        start_date,
        end_date,
        reason,
        cost,
        status,
        scheduled_at
    )
    VALUES (
        @court2_id,
        @admin_id,
        @maint_start,
        @maint_end,
        N'Scheduled surface resurfacing and net inspection',
        500.00,
        'scheduled',
        SYSDATETIME()
    );
    PRINT 'Inserted seed maintenance period on Court 2.';
END
ELSE
BEGIN
    PRINT 'Seed maintenance period on Court 2 already exists.';
END

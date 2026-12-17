-- ============================================================================
-- Procedure: sp_schedule_maintenance
-- Purpose: Allows an Admin to schedule a court maintenance period and blocks the court.
-- Rules:
--   - Dates must be valid (end_date > start_date).
--   - Lists all confirmed bookings that conflict with the scheduled maintenance.
-- Parameters:
--   @court_id    INT
--   @admin_id    INT
--   @start_date  DATETIME2
--   @end_date    DATETIME2
--   @reason      NVARCHAR(255)
-- Output: Returns created maintenance record and list of conflicting bookings.
-- Tables Touched: [court_maintenance], [court], [admin], [booking]
-- ============================================================================

CREATE OR ALTER PROCEDURE dbo.sp_schedule_maintenance
    @court_id    INT,
    @admin_id    INT,
    @start_date  DATETIME2(0),
    @end_date    DATETIME2(0),
    @reason      NVARCHAR(255)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @now DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time');

    -- 1. Validate Admin
    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_id)
    BEGIN
        THROW 55001, 'UNAUTHORIZED_ADMIN', 1;
    END

    -- 2. Validate Court
    IF NOT EXISTS (SELECT 1 FROM dbo.[court] WHERE court_id = @court_id)
    BEGIN
        THROW 55002, 'COURT_NOT_FOUND', 1;
    END

    -- 3. Validate Dates
    IF @start_date <= @now OR @end_date <= @start_date
    BEGIN
        THROW 55003, 'INVALID_MAINTENANCE_DATES', 1;
    END

    -- 4. Create maintenance record
    BEGIN TRANSACTION;
    BEGIN TRY
        -- Lock the court row to serialize match and maintenance scheduling.
        DECLARE @locked_court_id INT;
        SELECT @locked_court_id = court_id
        FROM dbo.[court] WITH (UPDLOCK, HOLDLOCK)
        WHERE court_id = @court_id;
        IF EXISTS (
            SELECT 1
            FROM dbo.[court_maintenance] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id
              AND status IN ('scheduled', 'in_progress')
              AND start_date < @end_date
              AND end_date > @start_date
        )
        BEGIN
            THROW 55004, 'MAINTENANCE_OVERLAP', 1;
        END

        IF EXISTS (
            SELECT 1
            FROM dbo.[match] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id
              AND status IN ('scheduled', 'in_progress')
              AND CAST(CONCAT(match_date, ' ', CONVERT(VARCHAR(8), end_time, 108)) AS DATETIME2) > @start_date
              AND CAST(CONCAT(match_date, ' ', CONVERT(VARCHAR(8), start_time, 108)) AS DATETIME2) < @end_date
        )
        BEGIN
            THROW 55005, 'MAINTENANCE_CONFLICTS_MATCH', 1;
        END

        INSERT INTO dbo.[court_maintenance] (
            court_id,
            admin_id,
            start_date,
            end_date,
            reason,
            status,
            scheduled_at
        )
        VALUES (
            @court_id,
            @admin_id,
            @start_date,
            @end_date,
            @reason,
            'scheduled',
            SYSUTCDATETIME()
        );

        DECLARE @new_maintenance_id INT = SCOPE_IDENTITY();

        COMMIT TRANSACTION;

        -- Return the maintenance details
        SELECT 
            m.maintenance_id,
            c.name AS court_name,
            m.start_date,
            m.end_date,
            m.reason,
            m.status,
            m.scheduled_at
        FROM dbo.[court_maintenance] m
        JOIN dbo.[court] c ON m.court_id = c.court_id
        WHERE m.maintenance_id = @new_maintenance_id;

        -- Also return any conflicting bookings for the admin to review/cancel
        SELECT 
            b.booking_id,
            b.member_id,
            u.first_name + ' ' + u.last_name AS member_name,
            u.phone AS member_phone,
            b.play_date,
            b.start_time,
            b.end_time,
            b.final_price
        FROM dbo.[booking] b
        JOIN dbo.[user] u ON b.member_id = u.user_id
        WHERE b.court_id = @court_id
          AND b.status = 'confirmed'
          AND NOT (
              CAST(CONCAT(b.play_date, ' ', b.end_time) AS DATETIME2) <= @start_date
              OR CAST(CONCAT(b.play_date, ' ', b.start_time) AS DATETIME2) >= @end_date
          );

    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

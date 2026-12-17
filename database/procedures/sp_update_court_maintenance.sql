-- ============================================================================
-- Procedure: sp_update_court_maintenance
-- Purpose: Update a scheduled court maintenance window and return bookings that
--          now overlap the revised window.
-- Parameters: maintenance_id, admin_id, start_date, end_date, reason
-- Tables touched: court_maintenance, admin, court, booking, user
-- Called by: PUT /api/maintenance/:maintenanceId through maintenanceDao.
-- Only future scheduled records can be changed. Conflicts are returned for the
-- admin to review and cancel/refund through the existing booking workflow.
-- ============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_update_court_maintenance
    @maintenance_id INT,
    @admin_id INT,
    @start_date DATETIME2(0),
    @end_date DATETIME2(0),
    @reason NVARCHAR(255)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @now DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time');

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_id)
        THROW 55101, 'UNAUTHORIZED_ADMIN', 1;

    IF @end_date <= @start_date OR @start_date <= @now
        THROW 55102, 'INVALID_MAINTENANCE_DATES', 1;

    IF NULLIF(LTRIM(RTRIM(@reason)), N'') IS NULL
        THROW 55103, 'INVALID_MAINTENANCE_DETAILS', 1;

    DECLARE @court_id INT;

    BEGIN TRANSACTION;
    BEGIN TRY
        SELECT @court_id = court_id
        FROM dbo.[court_maintenance] WITH (UPDLOCK, HOLDLOCK)
        WHERE maintenance_id = @maintenance_id
          AND status = 'scheduled'
          AND end_date > @now;

        IF @court_id IS NULL
            THROW 55104, 'MAINTENANCE_NOT_EDITABLE', 1;

        UPDATE dbo.[court_maintenance]
        SET start_date = @start_date,
            end_date = @end_date,
            reason = LTRIM(RTRIM(@reason))
        WHERE maintenance_id = @maintenance_id;

        COMMIT TRANSACTION;

        SELECT m.maintenance_id, c.court_id, c.name AS court_name,
               m.start_date, m.end_date, m.reason, m.status,
               m.scheduled_at
        FROM dbo.[court_maintenance] m
        JOIN dbo.[court] c ON c.court_id = m.court_id
        WHERE m.maintenance_id = @maintenance_id;

        SELECT b.booking_id, b.member_id,
               u.first_name + ' ' + u.last_name AS member_name,
               u.phone AS member_phone, b.play_date, b.start_time,
               b.end_time, b.final_price
        FROM dbo.[booking] b
        JOIN dbo.[user] u ON u.user_id = b.member_id
        WHERE b.court_id = @court_id
          AND b.status = 'confirmed'
          AND NOT (
              CAST(CONCAT(b.play_date, ' ', b.end_time) AS DATETIME2) <= @start_date
              OR CAST(CONCAT(b.play_date, ' ', b.start_time) AS DATETIME2) >= @end_date
          );
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

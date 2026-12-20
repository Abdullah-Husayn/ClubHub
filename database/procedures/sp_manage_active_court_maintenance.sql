CREATE OR ALTER PROCEDURE dbo.sp_manage_active_court_maintenance
    @maintenance_id INT,
    @admin_id INT,
    @action VARCHAR(20),
    @end_date DATETIME2(0) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_id)
        THROW 55201, 'UNAUTHORIZED_ADMIN', 1;

    DECLARE @now DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time');
    IF @action NOT IN ('return', 'deadline', 'cancel')
        THROW 55202, 'INVALID_ACTION', 1;

    BEGIN TRANSACTION;
    BEGIN TRY
        IF NOT EXISTS (
            SELECT 1 FROM dbo.[court_maintenance] WITH (UPDLOCK, HOLDLOCK)
            WHERE maintenance_id = @maintenance_id
              AND status IN ('scheduled', 'in_progress')
              AND end_date > @now
              AND (@action = 'cancel' OR start_date <= @now)
        )
            THROW 55203, 'MAINTENANCE_NOT_CANCELLABLE', 1;

        IF @action = 'deadline'
        BEGIN
            IF @end_date IS NULL OR @end_date <= @now
                THROW 55204, 'INVALID_DEADLINE', 1;

            UPDATE dbo.[court_maintenance]
            SET end_date = @end_date
            WHERE maintenance_id = @maintenance_id;
        END
        ELSE IF @action = 'return'
        BEGIN
            UPDATE dbo.[court_maintenance]
            SET end_date = @now, status = 'completed'
            WHERE maintenance_id = @maintenance_id;
        END
        ELSE
        BEGIN
            UPDATE dbo.[court_maintenance]
            SET status = 'cancelled'
            WHERE maintenance_id = @maintenance_id;
        END;

        COMMIT TRANSACTION;

        SELECT m.maintenance_id, c.court_id, c.name AS court_name,
               m.start_date, m.end_date, m.reason, m.status,
               m.scheduled_at
        FROM dbo.[court_maintenance] m
        JOIN dbo.[court] c ON c.court_id = m.court_id
        WHERE m.maintenance_id = @maintenance_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

-- Existing maintenance rows were stored as UTC instants while booking slots
-- are Cairo wall times. Convert active/future rows once, then keep future
-- maintenance values as Cairo wall time in DATETIME2 columns.
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.app_schema_migrations', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.app_schema_migrations (
            migration_key VARCHAR(120) NOT NULL PRIMARY KEY,
            applied_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME()
        );
    END;

    IF NOT EXISTS (
        SELECT 1 FROM dbo.app_schema_migrations
        WHERE migration_key = '027_maintenance_cairo_wall_time'
    )
    BEGIN
        DECLARE @utc_now DATETIME2(0) = SYSUTCDATETIME();

        UPDATE dbo.court_maintenance
        SET start_date = CONVERT(DATETIME2(0), start_date AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time'),
            end_date = CONVERT(DATETIME2(0), end_date AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time')
        WHERE status IN ('scheduled', 'in_progress')
          AND end_date > @utc_now;

        INSERT INTO dbo.app_schema_migrations (migration_key)
        VALUES ('027_maintenance_cairo_wall_time');
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;

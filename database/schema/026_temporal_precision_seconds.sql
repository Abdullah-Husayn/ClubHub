-- Store database time and timestamp values at whole-second precision.
-- The booking slot index depends on booking.start_time, so rebuild it around the ALTER.
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID('dbo.booking', 'U') IS NOT NULL
       AND EXISTS (SELECT 1 FROM sys.indexes
                   WHERE object_id = OBJECT_ID('dbo.booking')
                     AND name = 'UQ_Booking_Court_Slot_Confirmed')
        DROP INDEX UQ_Booking_Court_Slot_Confirmed ON dbo.[booking];

    DECLARE @sql NVARCHAR(MAX) = N'';
    SELECT @sql = @sql + N'ALTER TABLE ' + QUOTENAME(s.name) + N'.' + QUOTENAME(t.name)
        + N' ALTER COLUMN ' + QUOTENAME(c.name) + N' '
        + CASE ty.name WHEN N'time' THEN N'TIME(0)' ELSE N'DATETIME2(0)' END
        + CASE WHEN c.is_nullable = 1 THEN N' NULL;' ELSE N' NOT NULL;' END + CHAR(10)
    FROM sys.columns c
    JOIN sys.tables t ON t.object_id = c.object_id
    JOIN sys.schemas s ON s.schema_id = t.schema_id
    JOIN sys.types ty ON ty.user_type_id = c.user_type_id
    WHERE s.name = N'dbo'
      AND ty.name IN (N'time', N'datetime2')
      AND c.scale > 0
    ORDER BY t.name, c.column_id;

    IF LEN(@sql) > 0 EXEC sys.sp_executesql @sql;

    IF OBJECT_ID('dbo.booking', 'U') IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM sys.indexes
                       WHERE object_id = OBJECT_ID('dbo.booking')
                         AND name = 'UQ_Booking_Court_Slot_Confirmed')
        CREATE UNIQUE NONCLUSTERED INDEX UQ_Booking_Court_Slot_Confirmed
            ON dbo.[booking] (court_id, play_date, start_time)
            WHERE status = 'confirmed';

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;

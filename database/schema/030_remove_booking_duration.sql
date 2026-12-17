-- Booking duration is derived from start_time and end_time, so it is not stored.
IF COL_LENGTH('dbo.booking', 'duration') IS NOT NULL
BEGIN
    DECLARE @drop_duration_constraints NVARCHAR(MAX) = N'';

    SELECT @drop_duration_constraints +=
        N'ALTER TABLE dbo.[booking] DROP CONSTRAINT ' + QUOTENAME(cc.name) + N';' + CHAR(10)
    FROM sys.check_constraints cc
    WHERE cc.parent_object_id = OBJECT_ID(N'dbo.booking')
      AND cc.definition LIKE N'%duration%';

    SELECT @drop_duration_constraints +=
        N'ALTER TABLE dbo.[booking] DROP CONSTRAINT ' + QUOTENAME(dc.name) + N';' + CHAR(10)
    FROM sys.default_constraints dc
    JOIN sys.columns col
      ON col.object_id = dc.parent_object_id
     AND col.column_id = dc.parent_column_id
    WHERE dc.parent_object_id = OBJECT_ID(N'dbo.booking')
      AND col.name = N'duration';

    IF @drop_duration_constraints <> N''
        EXEC sys.sp_executesql @drop_duration_constraints;

    ALTER TABLE dbo.[booking] DROP COLUMN duration;
END;
GO

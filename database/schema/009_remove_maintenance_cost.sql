-- Remove the obsolete maintenance cost field from upgraded databases.
IF COL_LENGTH('dbo.court_maintenance', 'cost') IS NOT NULL
BEGIN
    DECLARE @default_name sysname;
    SELECT @default_name = dc.name
    FROM sys.default_constraints dc
    JOIN sys.columns c ON c.object_id = dc.parent_object_id AND c.column_id = dc.parent_column_id
    WHERE dc.parent_object_id = OBJECT_ID('dbo.court_maintenance') AND c.name = 'cost';

    IF @default_name IS NOT NULL
    BEGIN
        DECLARE @drop_default_sql NVARCHAR(MAX) = N'ALTER TABLE dbo.court_maintenance DROP CONSTRAINT ' + QUOTENAME(@default_name);
        EXEC(@drop_default_sql);
    END;
    ALTER TABLE dbo.court_maintenance DROP COLUMN cost;
END;
GO

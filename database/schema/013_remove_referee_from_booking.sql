-- Remove the court-booking referee relationship. Referee assignments remain
-- available for tournament matches. Safe to run repeatedly.
IF OBJECT_ID('dbo.[booking]', 'U') IS NOT NULL
BEGIN
    IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE parent_object_id = OBJECT_ID('dbo.[booking]')
          AND name = 'FK_Booking_Referee'
    )
        ALTER TABLE dbo.[booking] DROP CONSTRAINT FK_Booking_Referee;

    IF COL_LENGTH('dbo.[booking]', 'referee_id') IS NOT NULL
        ALTER TABLE dbo.[booking] DROP COLUMN referee_id;

    IF COL_LENGTH('dbo.[booking]', 'request_a_referee') IS NOT NULL
    BEGIN
        DECLARE @request_default_sql NVARCHAR(MAX) = N'';
        SELECT @request_default_sql += N'ALTER TABLE dbo.[booking] DROP CONSTRAINT ' + QUOTENAME(dc.name) + N';'
        FROM sys.default_constraints dc
        JOIN sys.columns c
          ON c.default_object_id = dc.object_id
        WHERE dc.parent_object_id = OBJECT_ID('dbo.[booking]')
          AND c.name = 'request_a_referee';

        IF @request_default_sql <> N''
            EXEC sys.sp_executesql @request_default_sql;

        ALTER TABLE dbo.[booking] DROP COLUMN request_a_referee;
    END;
END;

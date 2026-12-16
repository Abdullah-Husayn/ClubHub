-- Remove all referee fields from court bookings. Referees are assigned only to tournament matches.
IF OBJECT_ID('dbo.[booking]', 'U') IS NOT NULL
BEGIN
    IF EXISTS (
        SELECT 1
        FROM sys.foreign_keys
        WHERE parent_object_id = OBJECT_ID('dbo.[booking]')
          AND name = 'FK_Booking_Referee'
    )
        ALTER TABLE dbo.[booking] DROP CONSTRAINT FK_Booking_Referee;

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

    IF COL_LENGTH('dbo.[booking]', 'referee_id') IS NOT NULL
    BEGIN
        DECLARE @referee_default_sql NVARCHAR(MAX) = N'';
        SELECT @referee_default_sql += N'ALTER TABLE dbo.[booking] DROP CONSTRAINT ' + QUOTENAME(dc.name) + N';'
        FROM sys.default_constraints dc
        JOIN sys.columns c
          ON c.default_object_id = dc.object_id
        WHERE dc.parent_object_id = OBJECT_ID('dbo.[booking]')
          AND c.name = 'referee_id';

        IF @referee_default_sql <> N''
            EXEC sys.sp_executesql @referee_default_sql;

        ALTER TABLE dbo.[booking] DROP COLUMN referee_id;
    END;
END
GO

-- Every tournament match must have a referee.
IF OBJECT_ID('dbo.[match]', 'U') IS NOT NULL
BEGIN
    IF COL_LENGTH('dbo.[match]', 'referee_id') IS NULL
        ALTER TABLE dbo.[match] ADD referee_id INT NULL;

    IF EXISTS (SELECT 1 FROM dbo.[match] WHERE referee_id IS NULL)
    BEGIN
        ;THROW 51040, 'TOURNAMENT_MATCH_REFEREE_REQUIRED', 1;
    END;

    IF EXISTS (
        SELECT 1
        FROM sys.foreign_keys
        WHERE parent_object_id = OBJECT_ID('dbo.[match]')
          AND name = 'FK_Match_Referee'
    )
        ALTER TABLE dbo.[match] DROP CONSTRAINT FK_Match_Referee;

    ALTER TABLE dbo.[match] ALTER COLUMN referee_id INT NOT NULL;

    ALTER TABLE dbo.[match]
    ADD CONSTRAINT FK_Match_Referee FOREIGN KEY (referee_id)
        REFERENCES dbo.[referee](referee_id) ON DELETE NO ACTION;
END
GO

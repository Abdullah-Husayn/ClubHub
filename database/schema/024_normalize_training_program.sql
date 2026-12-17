IF OBJECT_ID('dbo.training_program', 'U') IS NOT NULL
BEGIN
    IF OBJECT_ID('dbo.program_cancellation', 'U') IS NULL
    BEGIN
        CREATE TABLE dbo.program_cancellation (
            program_id INT NOT NULL PRIMARY KEY,
            cancelled_at DATETIME2(0) NOT NULL,
            CONSTRAINT FK_ProgramCancellation_Program FOREIGN KEY (program_id)
                REFERENCES dbo.training_program(program_id) ON DELETE CASCADE
        );
    END;

    IF COL_LENGTH('dbo.training_program', 'cancelled_at') IS NOT NULL
    BEGIN
        INSERT dbo.program_cancellation(program_id, cancelled_at)
        SELECT tp.program_id, COALESCE(tp.cancelled_at, SYSUTCDATETIME())
        FROM dbo.training_program tp
        WHERE tp.status = 'cancelled'
          AND NOT EXISTS (SELECT 1 FROM dbo.program_cancellation pc WHERE pc.program_id = tp.program_id);

        ALTER TABLE dbo.training_program DROP COLUMN cancelled_at;
    END;

    IF COL_LENGTH('dbo.training_program', 'sport_id') IS NOT NULL
    BEGIN
        DECLARE @fk_name sysname, @drop_fk nvarchar(max);
        DECLARE fk_cursor CURSOR LOCAL FAST_FORWARD FOR
            SELECT fk.name
            FROM sys.foreign_keys fk
            JOIN sys.foreign_key_columns fkc ON fkc.constraint_object_id = fk.object_id
            JOIN sys.columns c ON c.object_id = fkc.parent_object_id AND c.column_id = fkc.parent_column_id
            WHERE fk.parent_object_id = OBJECT_ID('dbo.training_program') AND c.name = 'sport_id';
        OPEN fk_cursor;
        FETCH NEXT FROM fk_cursor INTO @fk_name;
        WHILE @@FETCH_STATUS = 0
        BEGIN
            SET @drop_fk = N'ALTER TABLE dbo.training_program DROP CONSTRAINT ' + QUOTENAME(@fk_name) + N';';
            EXEC sys.sp_executesql @drop_fk;
            FETCH NEXT FROM fk_cursor INTO @fk_name;
        END;
        CLOSE fk_cursor;
        DEALLOCATE fk_cursor;
        ALTER TABLE dbo.training_program DROP COLUMN sport_id;
    END;
END;
GO

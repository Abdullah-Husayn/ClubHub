IF OBJECT_ID('dbo.wallet_transaction', 'U') IS NOT NULL
   AND COL_LENGTH('dbo.wallet_transaction', 'status') IS NOT NULL
BEGIN
    DECLARE @constraint_name sysname, @drop_constraint nvarchar(max);
    DECLARE status_constraint_cursor CURSOR LOCAL FAST_FORWARD FOR
        SELECT dc.name
        FROM sys.default_constraints dc
        JOIN sys.columns c ON c.object_id = dc.parent_object_id AND c.column_id = dc.parent_column_id
        WHERE dc.parent_object_id = OBJECT_ID('dbo.wallet_transaction') AND c.name = 'status'
        UNION
        SELECT cc.name
        FROM sys.check_constraints cc
        WHERE cc.parent_object_id = OBJECT_ID('dbo.wallet_transaction')
          AND cc.definition LIKE '%status%';
    OPEN status_constraint_cursor;
    FETCH NEXT FROM status_constraint_cursor INTO @constraint_name;
    WHILE @@FETCH_STATUS = 0
    BEGIN
        SET @drop_constraint = N'ALTER TABLE dbo.wallet_transaction DROP CONSTRAINT ' + QUOTENAME(@constraint_name) + N';';
        EXEC sys.sp_executesql @drop_constraint;
        FETCH NEXT FROM status_constraint_cursor INTO @constraint_name;
    END;
    CLOSE status_constraint_cursor;
    DEALLOCATE status_constraint_cursor;
    ALTER TABLE dbo.wallet_transaction DROP COLUMN status;
END;
GO

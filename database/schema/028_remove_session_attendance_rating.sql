-- Session attendance only records whether each enrolled member was present.
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.session_attendance', N'U') IS NOT NULL
       AND COL_LENGTH(N'dbo.session_attendance', N'rating') IS NOT NULL
    BEGIN
        DECLARE @constraint_name SYSNAME;
        WHILE EXISTS (
            SELECT 1
            FROM sys.check_constraints cc
            JOIN sys.columns c
              ON c.object_id = cc.parent_object_id
             AND cc.definition LIKE N'%' + c.name + N'%'
            WHERE cc.parent_object_id = OBJECT_ID(N'dbo.session_attendance')
              AND c.name = N'rating'
        )
        BEGIN
            SELECT TOP (1) @constraint_name = cc.name
            FROM sys.check_constraints cc
            JOIN sys.columns c
              ON c.object_id = cc.parent_object_id
             AND cc.definition LIKE N'%' + c.name + N'%'
            WHERE cc.parent_object_id = OBJECT_ID(N'dbo.session_attendance')
              AND c.name = N'rating';

            DECLARE @drop_constraint_sql NVARCHAR(512) =
                N'ALTER TABLE dbo.session_attendance DROP CONSTRAINT ' + QUOTENAME(@constraint_name);
            EXEC sys.sp_executesql @drop_constraint_sql;
            SET @constraint_name = NULL;
        END;

        ALTER TABLE dbo.session_attendance DROP COLUMN rating;
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;

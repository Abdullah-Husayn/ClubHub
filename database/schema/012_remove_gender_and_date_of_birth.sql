-- Remove profile fields that are no longer collected or used by ClubHub.
-- Safe to run repeatedly against existing databases.
IF OBJECT_ID('dbo.[user]', 'U') IS NOT NULL
BEGIN
    DECLARE @constraint_name SYSNAME;
    DECLARE user_check_constraints CURSOR LOCAL FAST_FORWARD FOR
        SELECT cc.name
        FROM sys.check_constraints AS cc
        WHERE cc.parent_object_id = OBJECT_ID('dbo.[user]')
          AND (cc.definition LIKE '%gender%' OR cc.definition LIKE '%date_of_birth%');

    OPEN user_check_constraints;
    FETCH NEXT FROM user_check_constraints INTO @constraint_name;
    WHILE @@FETCH_STATUS = 0
    BEGIN
        DECLARE @drop_constraint_sql NVARCHAR(300) =
            N'ALTER TABLE dbo.[user] DROP CONSTRAINT ' + QUOTENAME(@constraint_name);
        EXEC(@drop_constraint_sql);
        FETCH NEXT FROM user_check_constraints INTO @constraint_name;
    END;
    CLOSE user_check_constraints;
    DEALLOCATE user_check_constraints;

    IF COL_LENGTH('dbo.[user]', 'gender') IS NOT NULL
        ALTER TABLE dbo.[user] DROP COLUMN gender;

    IF COL_LENGTH('dbo.[user]', 'date_of_birth') IS NOT NULL
        ALTER TABLE dbo.[user] DROP COLUMN date_of_birth;
END;

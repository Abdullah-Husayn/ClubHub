IF COL_LENGTH('dbo.tournament', 'start_time') IS NULL
BEGIN
    ALTER TABLE dbo.tournament ADD start_time TIME(0) NOT NULL
        CONSTRAINT DF_Tournament_StartTime DEFAULT ('18:00') WITH VALUES;
END;
GO

IF COL_LENGTH('dbo.tournament', 'prize_awarded') IS NOT NULL
BEGIN
    DECLARE @dropPrizeDefault NVARCHAR(MAX) = N'';
    SELECT @dropPrizeDefault = N'ALTER TABLE dbo.tournament DROP CONSTRAINT ' + QUOTENAME(dc.name)
    FROM sys.default_constraints dc
    JOIN sys.columns c ON c.object_id=dc.parent_object_id AND c.column_id=dc.parent_column_id
    WHERE dc.parent_object_id=OBJECT_ID(N'dbo.tournament') AND c.name=N'prize_awarded';
    IF @dropPrizeDefault<>N'' EXEC sys.sp_executesql @dropPrizeDefault;
    ALTER TABLE dbo.tournament DROP COLUMN prize_awarded;
END;
GO

IF COL_LENGTH('dbo.[match]', 'status') IS NOT NULL
BEGIN
    DECLARE @dropMatchStatusConstraints NVARCHAR(MAX) = N'';
    SELECT @dropMatchStatusConstraints = @dropMatchStatusConstraints + N'ALTER TABLE dbo.[match] DROP CONSTRAINT ' + QUOTENAME(cc.name) + N';'
    FROM sys.check_constraints cc
    WHERE cc.parent_object_id=OBJECT_ID(N'dbo.[match]') AND cc.definition LIKE N'%status%';
    IF @dropMatchStatusConstraints<>N'' EXEC sys.sp_executesql @dropMatchStatusConstraints;
    SET @dropMatchStatusConstraints=N'';
    SELECT @dropMatchStatusConstraints = N'ALTER TABLE dbo.[match] DROP CONSTRAINT ' + QUOTENAME(dc.name)
    FROM sys.default_constraints dc
    JOIN sys.columns c ON c.object_id=dc.parent_object_id AND c.column_id=dc.parent_column_id
    WHERE dc.parent_object_id=OBJECT_ID(N'dbo.[match]') AND c.name=N'status';
    IF @dropMatchStatusConstraints<>N'' EXEC sys.sp_executesql @dropMatchStatusConstraints;
    ALTER TABLE dbo.[match] DROP COLUMN status;
END;
GO

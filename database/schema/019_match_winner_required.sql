/* Replace the tie outcome with an explicit winner and remove the is_tie column. */
IF COL_LENGTH('dbo.[match]', 'is_tie') IS NOT NULL
   AND EXISTS (
       SELECT 1 FROM dbo.[match]
       WHERE result IS NOT NULL AND winner_team_id IS NULL
   )
    THROW 51901, 'Assign a winner to existing tied match results before removing is_tie.', 1;
GO

IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = 'CK_Match_ResultOutcome'
      AND parent_object_id = OBJECT_ID('dbo.[match]')
)
    ALTER TABLE dbo.[match] DROP CONSTRAINT CK_Match_ResultOutcome;
GO

IF COL_LENGTH('dbo.[match]', 'is_tie') IS NOT NULL
BEGIN
    DECLARE @is_tie_default SYSNAME, @drop_is_tie_default NVARCHAR(MAX);
    SELECT @is_tie_default = dc.name
    FROM sys.default_constraints dc
    JOIN sys.columns c ON c.object_id = dc.parent_object_id AND c.column_id = dc.parent_column_id
    WHERE dc.parent_object_id = OBJECT_ID('dbo.[match]') AND c.name = 'is_tie';
    IF @is_tie_default IS NOT NULL
    BEGIN
        SET @drop_is_tie_default = N'ALTER TABLE dbo.[match] DROP CONSTRAINT ' + QUOTENAME(@is_tie_default);
        EXEC sys.sp_executesql @drop_is_tie_default;
    END;
    ALTER TABLE dbo.[match] DROP COLUMN is_tie;
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = 'CK_Match_ResultOutcome' AND parent_object_id = OBJECT_ID('dbo.[match]')
)
    ALTER TABLE dbo.[match] ADD CONSTRAINT CK_Match_ResultOutcome CHECK (
        (result IS NULL AND winner_team_id IS NULL AND status <> 'completed')
        OR (NULLIF(LTRIM(RTRIM(result)), N'') IS NOT NULL AND winner_team_id IS NOT NULL)
    );
GO

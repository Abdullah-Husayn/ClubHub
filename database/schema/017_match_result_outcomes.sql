/* Store match ties explicitly and require a complete score/outcome pair.
   Existing completed rows without a known winner/tie stop this migration so
   an administrator can classify them instead of inventing an outcome. */
IF NOT EXISTS (
  SELECT 1 FROM sys.foreign_keys
  WHERE parent_object_id=OBJECT_ID('dbo.[match]')
    AND referenced_object_id=OBJECT_ID('dbo.tournament')
    AND delete_referential_action=1
)
BEGIN
  DECLARE @match_tournament_fk SYSNAME,@drop_match_fk NVARCHAR(MAX);
  SELECT TOP (1) @match_tournament_fk=name FROM sys.foreign_keys
  WHERE parent_object_id=OBJECT_ID('dbo.[match]')
    AND referenced_object_id=OBJECT_ID('dbo.tournament');
  IF @match_tournament_fk IS NOT NULL
  BEGIN
    SET @drop_match_fk=N'ALTER TABLE dbo.[match] DROP CONSTRAINT '+QUOTENAME(@match_tournament_fk);
    EXEC sys.sp_executesql @drop_match_fk;
  END;
  ALTER TABLE dbo.[match] WITH CHECK ADD CONSTRAINT FK_Match_Tournament
    FOREIGN KEY (tournament_id) REFERENCES dbo.tournament(tournament_id) ON DELETE CASCADE;
END;
GO

IF COL_LENGTH('dbo.[match]', 'is_tie') IS NULL
  ALTER TABLE dbo.[match] ADD is_tie BIT NOT NULL
    CONSTRAINT DF_Match_IsTie DEFAULT (0) WITH VALUES;
GO

IF EXISTS (
  SELECT 1 FROM dbo.[match]
  WHERE (result IS NULL AND (winner_team_id IS NOT NULL OR is_tie=1 OR status='completed'))
     OR (result IS NOT NULL AND NULLIF(LTRIM(RTRIM(result)), N'') IS NULL)
     OR (result IS NOT NULL AND NULLIF(LTRIM(RTRIM(result)), N'') IS NOT NULL
         AND winner_team_id IS NULL AND is_tie=0)
     OR (winner_team_id IS NOT NULL AND is_tie=1)
)
  THROW 51701, 'Existing match results need an explicit winner or tie before this migration can apply.', 1;
GO

IF NOT EXISTS (
  SELECT 1 FROM sys.check_constraints
  WHERE name='CK_Match_ResultOutcome' AND parent_object_id=OBJECT_ID('dbo.[match]')
)
  ALTER TABLE dbo.[match] ADD CONSTRAINT CK_Match_ResultOutcome CHECK (
    (result IS NULL AND winner_team_id IS NULL AND is_tie=0 AND status<>'completed')
    OR (NULLIF(LTRIM(RTRIM(result)), N'') IS NOT NULL
        AND ((winner_team_id IS NOT NULL AND is_tie=0)
             OR (winner_team_id IS NULL AND is_tie=1)))
  );
GO

/* Align legacy tournament checks with the current API and registration rules. */
DECLARE @dropTournamentChecks NVARCHAR(MAX) = N'';
SELECT @dropTournamentChecks = @dropTournamentChecks +
    N'ALTER TABLE dbo.tournament DROP CONSTRAINT ' + QUOTENAME(cc.name) + N';'
FROM sys.check_constraints cc
WHERE cc.parent_object_id = OBJECT_ID('dbo.tournament')
  AND (cc.definition LIKE N'%status%'
       OR cc.definition LIKE N'%max_teams%'
       OR cc.definition LIKE N'%team_size%');
IF @dropTournamentChecks <> N'' EXEC sys.sp_executesql @dropTournamentChecks;
GO

DECLARE @now DATETIME2 = CAST(SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time' AS DATETIME2);
DECLARE @today DATE = CONVERT(DATE, @now);
UPDATE dbo.tournament
SET status = CASE
    WHEN status = 'cancelled' THEN 'cancelled'
    WHEN winner_team_id IS NOT NULL OR winner_team_name_snapshot IS NOT NULL THEN 'completed'
    WHEN @now < CAST(CONCAT(start_date, ' ', CONVERT(VARCHAR(8), start_time, 108)) AS DATETIME2) THEN 'upcoming'
    WHEN @today <= end_date THEN 'in_progress'
    ELSE 'completed'
END
WHERE status NOT IN ('upcoming', 'in_progress', 'completed', 'cancelled');
GO

ALTER TABLE dbo.tournament ADD CONSTRAINT CK_Tournament_Status
    CHECK (status IN ('upcoming', 'in_progress', 'completed', 'cancelled'));
ALTER TABLE dbo.tournament ADD CONSTRAINT CK_Tournament_MaxTeams
    CHECK (max_teams BETWEEN 2 AND 64);
ALTER TABLE dbo.tournament ADD CONSTRAINT CK_Tournament_TeamSize
    CHECK (team_size BETWEEN 2 AND 50);
GO

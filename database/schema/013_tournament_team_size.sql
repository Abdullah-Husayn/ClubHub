-- Admin-controlled roster size for tournament teams.
IF COL_LENGTH('dbo.tournament', 'team_size') IS NULL
    ALTER TABLE dbo.tournament ADD team_size INT NOT NULL
        CONSTRAINT DF_Tournament_TeamSize DEFAULT (5);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = 'CK_Tournament_TeamSize' AND parent_object_id = OBJECT_ID('dbo.tournament')
)
    ALTER TABLE dbo.tournament ADD CONSTRAINT CK_Tournament_TeamSize
        CHECK (team_size BETWEEN 2 AND 50);
GO

-- Preserve the largest previously configured roster size when upgrading older
-- tournament teams, then make every existing team agree with its tournament.
UPDATE tr
SET team_size = existing_teams.team_size
FROM dbo.tournament tr
JOIN (
    SELECT tournament_id, MAX(max_members) AS team_size
    FROM dbo.team
    WHERE tournament_id IS NOT NULL
    GROUP BY tournament_id
) existing_teams ON existing_teams.tournament_id = tr.tournament_id;

UPDATE tm
SET max_members = tr.team_size
FROM dbo.team tm
JOIN dbo.tournament tr ON tr.tournament_id = tm.tournament_id;
GO

-- Team names are unique within a tournament; members may reuse a name in a
-- different tournament. NULL tournament_id retains legacy club-team uniqueness.
DECLARE @unique_name_constraint SYSNAME;
SELECT TOP (1) @unique_name_constraint = kc.name
FROM sys.key_constraints kc
JOIN sys.index_columns ic
  ON ic.object_id = kc.parent_object_id AND ic.index_id = kc.unique_index_id AND ic.key_ordinal > 0
JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
WHERE kc.parent_object_id = OBJECT_ID('dbo.team') AND kc.type = 'UQ'
GROUP BY kc.name, kc.unique_index_id
HAVING COUNT(*) = 1 AND MAX(CASE WHEN c.name = 'name' THEN 1 ELSE 0 END) = 1;

IF @unique_name_constraint IS NOT NULL
BEGIN
    DECLARE @drop_constraint_sql NVARCHAR(300);
    SET @drop_constraint_sql = N'ALTER TABLE dbo.team DROP CONSTRAINT ' + QUOTENAME(@unique_name_constraint);
    EXEC sys.sp_executesql @drop_constraint_sql;
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'UX_Team_Tournament_Name' AND object_id = OBJECT_ID('dbo.team')
)
    CREATE UNIQUE INDEX UX_Team_Tournament_Name ON dbo.team(tournament_id, name);
GO

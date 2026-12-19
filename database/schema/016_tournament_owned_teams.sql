/*
  Consolidate tournament participation onto dbo.team.
  team.tournament_id is the one-to-many relationship; amount_paid moves from
  tournament_team to team. Legacy unassigned teams are preserved as non-tournament
  teams; teams registered in multiple tournaments still stop for manual review.
*/
IF COL_LENGTH('dbo.team', 'tournament_id') IS NULL
  ALTER TABLE dbo.team ADD tournament_id INT NULL;
IF COL_LENGTH('dbo.team', 'head_member_id') IS NULL
  ALTER TABLE dbo.team ADD head_member_id INT NULL;
IF COL_LENGTH('dbo.team', 'amount_paid') IS NULL
  ALTER TABLE dbo.team ADD amount_paid DECIMAL(10,2) NOT NULL CONSTRAINT DF_Team_AmountPaid DEFAULT(0);
IF COL_LENGTH('dbo.team', 'registered_at') IS NULL
  ALTER TABLE dbo.team ADD registered_at DATETIME2(0) NOT NULL CONSTRAINT DF_Team_RegisteredAt DEFAULT(SYSUTCDATETIME());
GO

IF OBJECT_ID('dbo.tournament_team', 'U') IS NOT NULL
BEGIN
  IF COL_LENGTH('dbo.tournament_team','amount_paid') IS NULL
    EXEC(N'ALTER TABLE dbo.tournament_team ADD amount_paid DECIMAL(10,2) NOT NULL CONSTRAINT DF_TournamentTeam_AmountPaid DEFAULT(0)');
  EXEC(N'
    IF EXISTS (SELECT team_id FROM dbo.tournament_team GROUP BY team_id HAVING COUNT(DISTINCT tournament_id)>1)
      THROW 51601, ''A team is registered in multiple tournaments. Resolve those rows before applying the migration.'', 1;
    IF EXISTS (SELECT 1 FROM dbo.team t JOIN dbo.tournament_team tt ON tt.team_id=t.team_id
               WHERE t.tournament_id IS NOT NULL AND t.tournament_id<>tt.tournament_id)
      THROW 51602, ''A team has conflicting tournament assignments. Resolve those rows before applying the migration.'', 1;
    UPDATE t SET tournament_id=tt.tournament_id,amount_paid=tt.amount_paid,registered_at=tt.registered_at
    FROM dbo.team t JOIN dbo.tournament_team tt ON tt.team_id=t.team_id;
    UPDATE tr SET team_size=legacy.team_size
    FROM dbo.tournament tr JOIN (
      SELECT tournament_id,MAX(max_members) AS team_size FROM dbo.team
      WHERE tournament_id IS NOT NULL GROUP BY tournament_id
    ) legacy ON legacy.tournament_id=tr.tournament_id;');
END;
GO

IF COL_LENGTH('dbo.team', 'created_by_member_id') IS NOT NULL
  EXEC(N'UPDATE dbo.team SET head_member_id=created_by_member_id
        WHERE head_member_id IS NULL AND created_by_member_id IS NOT NULL');
IF EXISTS (SELECT 1 FROM dbo.team WHERE head_member_id IS NULL)
  THROW 51604, 'A team has no leader. Assign a head member before applying this migration.', 1;
GO

IF EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name='FK_Team_Tournament' AND parent_object_id=OBJECT_ID('dbo.team'))
  ALTER TABLE dbo.team DROP CONSTRAINT FK_Team_Tournament;
-- The earlier scoped-team migration added this index while tournament_id
-- was nullable. SQL Server requires dependent indexes dropped before changing
-- the column to NOT NULL; the tournament/name unique index is recreated below.
IF EXISTS (SELECT 1 FROM sys.indexes WHERE name='IX_Team_Tournament' AND object_id=OBJECT_ID('dbo.team'))
  DROP INDEX IX_Team_Tournament ON dbo.team;
IF EXISTS (SELECT 1 FROM sys.indexes WHERE name='IX_Team_Tournament_Status' AND object_id=OBJECT_ID('dbo.team'))
  DROP INDEX IX_Team_Tournament_Status ON dbo.team;
-- Tournament slots also reference tournament_id and must be rebuilt after the
-- column nullability change in this migration.
IF EXISTS (SELECT 1 FROM sys.indexes WHERE name='UX_team_tournament_slot' AND object_id=OBJECT_ID('dbo.team'))
  DROP INDEX UX_team_tournament_slot ON dbo.team;
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name='CK_team_tournament_slot_pair' AND parent_object_id=OBJECT_ID('dbo.team'))
  ALTER TABLE dbo.team DROP CONSTRAINT CK_team_tournament_slot_pair;
IF EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name='FK_Team_ReviewedByAdmin' AND parent_object_id=OBJECT_ID('dbo.team'))
  ALTER TABLE dbo.team DROP CONSTRAINT FK_Team_ReviewedByAdmin;
IF EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name='FK_Team_Creator' AND parent_object_id=OBJECT_ID('dbo.team'))
  ALTER TABLE dbo.team DROP CONSTRAINT FK_Team_Creator;
IF EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name='FK_Team_Sport' AND parent_object_id=OBJECT_ID('dbo.team'))
  ALTER TABLE dbo.team DROP CONSTRAINT FK_Team_Sport;
IF EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name='FK_Tournament_Winner' AND parent_object_id=OBJECT_ID('dbo.tournament'))
  ALTER TABLE dbo.tournament DROP CONSTRAINT FK_Tournament_Winner;
GO

IF OBJECT_ID('dbo.tournament_team', 'U') IS NOT NULL
  EXEC(N'DROP TABLE dbo.tournament_team');
IF EXISTS (SELECT 1 FROM sys.indexes WHERE name='UX_Team_Tournament_Name' AND object_id=OBJECT_ID('dbo.team'))
  DROP INDEX UX_Team_Tournament_Name ON dbo.team;
IF EXISTS (SELECT 1 FROM sys.key_constraints WHERE name='UQ_Team_Tournament_Name' AND parent_object_id=OBJECT_ID('dbo.team'))
  ALTER TABLE dbo.team DROP CONSTRAINT UQ_Team_Tournament_Name;
GO

DECLARE @uq SYSNAME, @sql NVARCHAR(MAX);
SELECT TOP (1) @uq=kc.name
FROM sys.key_constraints kc
JOIN sys.index_columns ic ON ic.object_id=kc.parent_object_id AND ic.index_id=kc.unique_index_id AND ic.key_ordinal=1
JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id
WHERE kc.parent_object_id=OBJECT_ID('dbo.team') AND kc.type='UQ' AND c.name='name';
IF @uq IS NOT NULL BEGIN SET @sql=N'ALTER TABLE dbo.team DROP CONSTRAINT '+QUOTENAME(@uq); EXEC sys.sp_executesql @sql; END;

IF EXISTS (SELECT 1 FROM sys.default_constraints WHERE name='DF_Team_Status' AND parent_object_id=OBJECT_ID('dbo.team'))
  ALTER TABLE dbo.team DROP CONSTRAINT DF_Team_Status;
IF EXISTS (SELECT 1 FROM sys.default_constraints WHERE name='DF_Team_MaxMembers' AND parent_object_id=OBJECT_ID('dbo.team'))
  ALTER TABLE dbo.team DROP CONSTRAINT DF_Team_MaxMembers;
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name='CK_Team_Status' AND parent_object_id=OBJECT_ID('dbo.team'))
  ALTER TABLE dbo.team DROP CONSTRAINT CK_Team_Status;
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name='CK_Team_MaxMembers' AND parent_object_id=OBJECT_ID('dbo.team'))
  ALTER TABLE dbo.team DROP CONSTRAINT CK_Team_MaxMembers;

IF COL_LENGTH('dbo.team','status') IS NOT NULL ALTER TABLE dbo.team DROP COLUMN status;
IF COL_LENGTH('dbo.team','reviewed_by_admin_id') IS NOT NULL ALTER TABLE dbo.team DROP COLUMN reviewed_by_admin_id;
IF COL_LENGTH('dbo.team','reviewed_at') IS NOT NULL ALTER TABLE dbo.team DROP COLUMN reviewed_at;
IF COL_LENGTH('dbo.team','created_by_member_id') IS NOT NULL ALTER TABLE dbo.team DROP COLUMN created_by_member_id;
IF COL_LENGTH('dbo.team','sport_id') IS NOT NULL ALTER TABLE dbo.team DROP COLUMN sport_id;
IF COL_LENGTH('dbo.team','max_members') IS NOT NULL ALTER TABLE dbo.team DROP COLUMN max_members;
GO

ALTER TABLE dbo.team ALTER COLUMN tournament_id INT NULL;
ALTER TABLE dbo.team ALTER COLUMN head_member_id INT NOT NULL;
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name='FK_Team_Tournament' AND parent_object_id=OBJECT_ID('dbo.team'))
  ALTER TABLE dbo.team ADD CONSTRAINT FK_Team_Tournament
    FOREIGN KEY (tournament_id) REFERENCES dbo.tournament(tournament_id) ON DELETE CASCADE;
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name='FK_Team_HeadMember' AND parent_object_id=OBJECT_ID('dbo.team'))
  ALTER TABLE dbo.team ADD CONSTRAINT FK_Team_HeadMember
    FOREIGN KEY (head_member_id) REFERENCES dbo.member(user_id);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name='FK_Tournament_Winner' AND parent_object_id=OBJECT_ID('dbo.tournament'))
  ALTER TABLE dbo.tournament ADD CONSTRAINT FK_Tournament_Winner
    FOREIGN KEY (winner_team_id) REFERENCES dbo.team(team_id);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='UX_Team_Tournament_Name' AND object_id=OBJECT_ID('dbo.team'))
  CREATE UNIQUE INDEX UX_Team_Tournament_Name ON dbo.team(tournament_id, name);
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name='CK_Team_AmountPaid' AND parent_object_id=OBJECT_ID('dbo.team'))
  ALTER TABLE dbo.team ADD CONSTRAINT CK_Team_AmountPaid CHECK(amount_paid>=0);
GO

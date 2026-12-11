/* Add team ownership, team size, admin approval, and member join requests.
   Additive and rerunnable migration. Existing teams are kept active and their
   oldest current member becomes team head where available. */
IF COL_LENGTH('dbo.team','head_member_id') IS NULL ALTER TABLE dbo.team ADD head_member_id int NULL;
IF COL_LENGTH('dbo.team','sport_id') IS NULL ALTER TABLE dbo.team ADD sport_id int NULL;
IF COL_LENGTH('dbo.team','max_members') IS NULL ALTER TABLE dbo.team ADD max_members int NULL;
IF COL_LENGTH('dbo.team','status') IS NULL ALTER TABLE dbo.team ADD status varchar(20) NULL;
IF COL_LENGTH('dbo.team','reviewed_by_admin_id') IS NULL ALTER TABLE dbo.team ADD reviewed_by_admin_id int NULL;
IF COL_LENGTH('dbo.team','reviewed_at') IS NULL ALTER TABLE dbo.team ADD reviewed_at datetime2 NULL;
GO

UPDATE t SET head_member_id = h.member_id
FROM dbo.team t
CROSS APPLY (SELECT TOP (1) tm.member_id FROM dbo.team_member tm WHERE tm.team_id=t.team_id ORDER BY tm.joined_at,tm.member_id) h
WHERE t.head_member_id IS NULL;
UPDATE dbo.team SET max_members=5 WHERE max_members IS NULL;
UPDATE dbo.team SET status='active' WHERE status IS NULL;
UPDATE dbo.team SET status='rejected' WHERE head_member_id IS NULL;
GO

ALTER TABLE dbo.team ALTER COLUMN max_members int NOT NULL;
ALTER TABLE dbo.team ALTER COLUMN status varchar(20) NOT NULL;
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Team_HeadMember')
  ALTER TABLE dbo.team ADD CONSTRAINT FK_Team_HeadMember FOREIGN KEY(head_member_id) REFERENCES dbo.member(user_id) ON DELETE NO ACTION;
IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Team_Sport')
  ALTER TABLE dbo.team ADD CONSTRAINT FK_Team_Sport FOREIGN KEY(sport_id) REFERENCES dbo.sport(sport_id) ON DELETE NO ACTION;
IF NOT EXISTS(SELECT 1 FROM sys.check_constraints WHERE name='CK_Team_MaxMembers')
  ALTER TABLE dbo.team ADD CONSTRAINT CK_Team_MaxMembers CHECK(max_members BETWEEN 2 AND 50);
IF EXISTS(SELECT 1 FROM sys.check_constraints WHERE name='CK_Team_Status')
  ALTER TABLE dbo.team DROP CONSTRAINT CK_Team_Status;
ALTER TABLE dbo.team ADD CONSTRAINT CK_Team_Status CHECK(status IN('pending','active','rejected','archived'));
IF NOT EXISTS(SELECT 1 FROM sys.default_constraints WHERE name='DF_Team_MaxMembers')
  ALTER TABLE dbo.team ADD CONSTRAINT DF_Team_MaxMembers DEFAULT(5) FOR max_members;
IF NOT EXISTS(SELECT 1 FROM sys.default_constraints WHERE name='DF_Team_Status')
  ALTER TABLE dbo.team ADD CONSTRAINT DF_Team_Status DEFAULT('pending') FOR status;
GO

IF OBJECT_ID('dbo.team_join_request','U') IS NULL
BEGIN
  CREATE TABLE dbo.team_join_request(
    team_join_request_id int IDENTITY(1,1) NOT NULL CONSTRAINT PK_TeamJoinRequest PRIMARY KEY,
    team_id int NOT NULL,
    member_id int NOT NULL,
    status varchar(20) NOT NULL CONSTRAINT DF_TeamJoinRequest_Status DEFAULT('pending'),
    created_at datetime2 NOT NULL CONSTRAINT DF_TeamJoinRequest_Created DEFAULT SYSUTCDATETIME(),
    decided_at datetime2 NULL,
    reviewed_by_member_id int NULL,
    CONSTRAINT FK_TeamJoinRequest_Team FOREIGN KEY(team_id) REFERENCES dbo.team(team_id) ON DELETE CASCADE,
    CONSTRAINT FK_TeamJoinRequest_Member FOREIGN KEY(member_id) REFERENCES dbo.member(user_id) ON DELETE CASCADE,
    CONSTRAINT FK_TeamJoinRequest_Reviewer FOREIGN KEY(reviewed_by_member_id) REFERENCES dbo.member(user_id) ON DELETE NO ACTION,
    CONSTRAINT CK_TeamJoinRequest_Status CHECK(status IN('pending','approved','rejected'))
  );
END;
GO
IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Team_ReviewedByAdmin')
  ALTER TABLE dbo.team ADD CONSTRAINT FK_Team_ReviewedByAdmin FOREIGN KEY(reviewed_by_admin_id) REFERENCES dbo.admin(user_id) ON DELETE NO ACTION;
IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE name='UX_TeamJoinRequest_Pending' AND object_id=OBJECT_ID('dbo.team_join_request'))
  CREATE UNIQUE INDEX UX_TeamJoinRequest_Pending ON dbo.team_join_request(team_id,member_id) WHERE status='pending';
GO

/* Add team ownership, team size, and member join requests.
   Additive and rerunnable migration. Existing teams are kept active and their
   oldest current member becomes team head where available. */
IF COL_LENGTH('dbo.team','head_member_id') IS NULL ALTER TABLE dbo.team ADD head_member_id int NULL;
IF COL_LENGTH('dbo.team','max_members') IS NULL ALTER TABLE dbo.team ADD max_members int NULL;
GO

UPDATE t SET head_member_id = h.member_id
FROM dbo.team t
CROSS APPLY (SELECT TOP (1) tm.member_id FROM dbo.team_member tm WHERE tm.team_id=t.team_id ORDER BY tm.joined_at,tm.member_id) h
WHERE t.head_member_id IS NULL;
UPDATE dbo.team SET max_members=5 WHERE max_members IS NULL;
GO

ALTER TABLE dbo.team ALTER COLUMN max_members int NOT NULL;
GO

IF NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE name='FK_Team_HeadMember')
  ALTER TABLE dbo.team ADD CONSTRAINT FK_Team_HeadMember FOREIGN KEY(head_member_id) REFERENCES dbo.member(user_id) ON DELETE NO ACTION;
IF NOT EXISTS(SELECT 1 FROM sys.check_constraints WHERE name='CK_Team_MaxMembers')
  ALTER TABLE dbo.team ADD CONSTRAINT CK_Team_MaxMembers CHECK(max_members BETWEEN 2 AND 50);
IF NOT EXISTS(SELECT 1 FROM sys.default_constraints WHERE name='DF_Team_MaxMembers')
  ALTER TABLE dbo.team ADD CONSTRAINT DF_Team_MaxMembers DEFAULT(5) FOR max_members;
GO

IF OBJECT_ID('dbo.team_join_request','U') IS NULL
BEGIN
  CREATE TABLE dbo.team_join_request(
    team_join_request_id int IDENTITY(1,1) NOT NULL CONSTRAINT PK_TeamJoinRequest PRIMARY KEY,
    team_id int NOT NULL,
    member_id int NOT NULL,
    status varchar(20) NOT NULL CONSTRAINT DF_TeamJoinRequest_Status DEFAULT('pending'),
    created_at datetime2(0) NOT NULL CONSTRAINT DF_TeamJoinRequest_Created DEFAULT SYSUTCDATETIME(),
    decided_at datetime2(0) NULL,
    reviewed_by_member_id int NULL,
    CONSTRAINT FK_TeamJoinRequest_Team FOREIGN KEY(team_id) REFERENCES dbo.team(team_id) ON DELETE CASCADE,
    CONSTRAINT FK_TeamJoinRequest_Member FOREIGN KEY(member_id) REFERENCES dbo.member(user_id) ON DELETE CASCADE,
    CONSTRAINT FK_TeamJoinRequest_Reviewer FOREIGN KEY(reviewed_by_member_id) REFERENCES dbo.member(user_id) ON DELETE NO ACTION,
    CONSTRAINT CK_TeamJoinRequest_Status CHECK(status IN('pending','approved','rejected'))
  );
END;
GO
IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE name='UX_TeamJoinRequest_Pending' AND object_id=OBJECT_ID('dbo.team_join_request'))
  CREATE UNIQUE INDEX UX_TeamJoinRequest_Pending ON dbo.team_join_request(team_id,member_id) WHERE status='pending';
GO

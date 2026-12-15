/*
  Purpose: Member team creation/join requests, team-head decisions, admin team
  approval, and full-team tournament entry.
  Tables: team, team_member, team_join_request, member, [user], admin,
          sport, tournament, tournament_team.
  Caller: backend teamDao / tournamentDao only.
*/
CREATE OR ALTER PROCEDURE dbo.sp_member_get_team_dashboard @member_id int AS
BEGIN
  SET NOCOUNT ON;
  SELECT t.team_id,t.name,t.sport_id,s.name AS sport_name,t.head_member_id,
    CONCAT(h.first_name,' ',h.last_name) AS head_name,t.max_members,t.status,
    COUNT(DISTINCT tm.member_id) AS member_count,
    CASE WHEN mine.member_id IS NULL THEN CAST(0 AS bit) ELSE CAST(1 AS bit) END AS is_member,
    jr.status AS my_request_status
  FROM dbo.team t JOIN dbo.sport s ON s.sport_id=t.sport_id
  JOIN dbo.member hm ON hm.user_id=t.head_member_id JOIN dbo.[user] h ON h.user_id=hm.user_id
  LEFT JOIN dbo.team_member tm ON tm.team_id=t.team_id
  LEFT JOIN dbo.team_member mine ON mine.team_id=t.team_id AND mine.member_id=@member_id
  LEFT JOIN dbo.team_join_request jr ON jr.team_id=t.team_id AND jr.member_id=@member_id AND jr.status='pending'
  WHERE t.status='active'
  GROUP BY t.team_id,t.name,t.sport_id,s.name,t.head_member_id,h.first_name,h.last_name,t.max_members,t.status,mine.member_id,jr.status
  ORDER BY t.name;

  SELECT t.team_id,t.name,t.sport_id,s.name AS sport_name,t.head_member_id,
    CONCAT(h.first_name,' ',h.last_name) AS head_name,t.max_members,t.status,
    COUNT(DISTINCT tm.member_id) AS member_count,
    CAST(CASE WHEN t.head_member_id=@member_id THEN 1 ELSE 0 END AS bit) AS is_head
  FROM dbo.team_member mine JOIN dbo.team t ON t.team_id=mine.team_id
  JOIN dbo.sport s ON s.sport_id=t.sport_id LEFT JOIN dbo.member hm ON hm.user_id=t.head_member_id
  LEFT JOIN dbo.[user] h ON h.user_id=hm.user_id LEFT JOIN dbo.team_member tm ON tm.team_id=t.team_id
  WHERE mine.member_id=@member_id
  GROUP BY t.team_id,t.name,t.sport_id,s.name,t.head_member_id,h.first_name,h.last_name,t.max_members,t.status
  ORDER BY t.name;

  SELECT jr.team_join_request_id,jr.team_id,t.name AS team_name,jr.member_id,
    CONCAT(u.first_name,' ',u.last_name) AS member_name,u.email,jr.created_at
  FROM dbo.team_join_request jr JOIN dbo.team t ON t.team_id=jr.team_id
  JOIN dbo.member m ON m.user_id=jr.member_id JOIN dbo.[user] u ON u.user_id=m.user_id
  WHERE t.head_member_id=@member_id AND t.status='active' AND jr.status='pending'
  ORDER BY jr.created_at;

  SELECT jr.team_join_request_id,jr.team_id,t.name AS team_name,jr.status,jr.created_at,
    jr.decided_at,CONCAT(u.first_name,' ',u.last_name) AS head_name
  FROM dbo.team_join_request jr JOIN dbo.team t ON t.team_id=jr.team_id
  JOIN dbo.member hm ON hm.user_id=t.head_member_id JOIN dbo.[user] u ON u.user_id=hm.user_id
  WHERE jr.member_id=@member_id AND jr.status IN('pending','rejected')
  ORDER BY jr.created_at DESC;

  SELECT tr.tournament_id,tr.name,tr.sport_id,s.name AS sport_name,tr.start_date,tr.end_date,
    tr.format,tr.entry_fee,tr.max_teams,tr.status,
    (SELECT COUNT(*) FROM dbo.tournament_team tt WHERE tt.tournament_id=tr.tournament_id) AS registered_team_count,
    COALESCE((SELECT STRING_AGG(CONVERT(varchar(20),tt.team_id), ',') FROM dbo.tournament_team tt WHERE tt.tournament_id=tr.tournament_id),'') AS registered_team_ids_csv
  FROM dbo.tournament tr JOIN dbo.sport s ON s.sport_id=tr.sport_id
  WHERE tr.status IN('upcoming','in_progress') AND tr.prize_awarded=0 AND tr.winner_team_id IS NULL
    AND tr.end_date>=CAST(SYSDATETIME() AS date)
  ORDER BY tr.start_date;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_member_create_team
  @member_id int,@name nvarchar(100),@sport_id int,@max_members int AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  IF @max_members NOT BETWEEN 2 AND 50 THROW 51101,'Team size must be between 2 and 50 members.',1;
  IF NOT EXISTS(SELECT 1 FROM dbo.member WHERE user_id=@member_id) THROW 51102,'Only members can create a team.',1;
  IF NOT EXISTS(SELECT 1 FROM dbo.sport WHERE sport_id=@sport_id) THROW 51103,'Choose a valid sport.',1;
  BEGIN TRANSACTION;
  IF EXISTS(SELECT 1 FROM dbo.team_member tm WITH(UPDLOCK,HOLDLOCK) JOIN dbo.team t ON t.team_id=tm.team_id WHERE tm.member_id=@member_id AND t.sport_id=@sport_id)
    THROW 51124,'SPORT_TEAM_MEMBERSHIP_EXISTS',1;
  INSERT dbo.team(name,sport_id,head_member_id,max_members,status)
    VALUES(@name,@sport_id,@member_id,@max_members,'pending');
  DECLARE @team_id int=CONVERT(int,SCOPE_IDENTITY());
  INSERT dbo.team_member(team_id,member_id) VALUES(@team_id,@member_id);
  COMMIT;
  SELECT @team_id AS team_id,@name AS name,@sport_id AS sport_id,@member_id AS head_member_id,
    @max_members AS max_members,'pending' AS status,1 AS member_count;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_member_leave_team @member_id int,@team_id int AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  BEGIN TRANSACTION;
  BEGIN TRY
    DECLARE @head_member_id int;
    DECLARE @team_exists bit=0;
    -- Older teams created through the tournament workspace use
    -- created_by_member_id; newer team rows use head_member_id.
    SELECT @team_exists=1,@head_member_id=COALESCE(head_member_id,created_by_member_id)
    FROM dbo.team WITH(UPDLOCK,HOLDLOCK) WHERE team_id=@team_id;
    IF @team_exists=0 THROW 51120,'TEAM_NOT_FOUND',1;
    IF NOT EXISTS(SELECT 1 FROM dbo.team_member WITH(UPDLOCK,HOLDLOCK) WHERE team_id=@team_id AND member_id=@member_id)
      THROW 51121,'NOT_TEAM_MEMBER',1;

    IF @head_member_id=@member_id AND EXISTS(
      SELECT 1 FROM dbo.team_member WITH(UPDLOCK,HOLDLOCK) WHERE team_id=@team_id AND member_id<>@member_id
    ) THROW 51122,'TEAM_HAS_MEMBERS',1;

    IF @head_member_id=@member_id
    BEGIN
      DELETE FROM dbo.team_member WHERE team_id=@team_id AND member_id=@member_id;
      UPDATE dbo.team SET head_member_id=NULL,created_by_member_id=NULL,status='archived'
      WHERE team_id=@team_id;
    END
    ELSE
    BEGIN
      DELETE FROM dbo.team_member WHERE team_id=@team_id AND member_id=@member_id;
    END;
    COMMIT;
    SELECT @team_id AS team_id,'left' AS status;
  END TRY
  BEGIN CATCH
    IF @@TRANCOUNT>0 ROLLBACK;
    THROW;
  END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_admin_get_pending_teams AS
BEGIN SET NOCOUNT ON;
  SELECT t.team_id,t.name,t.sport_id,s.name AS sport_name,t.head_member_id,
    CONCAT(u.first_name,' ',u.last_name) AS head_name,u.email,t.max_members,t.status,
    COUNT(DISTINCT tm.member_id) AS member_count,t.created_at
  FROM dbo.team t JOIN dbo.sport s ON s.sport_id=t.sport_id
  JOIN dbo.member m ON m.user_id=t.head_member_id JOIN dbo.[user] u ON u.user_id=m.user_id
  LEFT JOIN dbo.team_member tm ON tm.team_id=t.team_id WHERE t.status='pending'
  GROUP BY t.team_id,t.name,t.sport_id,s.name,t.head_member_id,u.first_name,u.last_name,u.email,t.max_members,t.status,t.created_at
  ORDER BY t.created_at;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_admin_decide_team @admin_id int,@team_id int,@decision varchar(20) AS
BEGIN SET NOCOUNT ON;
  IF @decision NOT IN('active','rejected') THROW 51104,'Choose approve or reject.',1;
  UPDATE dbo.team SET status=@decision,reviewed_by_admin_id=@admin_id,reviewed_at=SYSUTCDATETIME()
    WHERE team_id=@team_id AND status='pending';
  IF @@ROWCOUNT=0 THROW 51105,'Pending team not found.',1;
  SELECT team_id,name,status FROM dbo.team WHERE team_id=@team_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_member_request_team_join @member_id int,@team_id int AS
BEGIN SET NOCOUNT ON; SET XACT_ABORT ON; BEGIN TRANSACTION;
  IF NOT EXISTS(SELECT 1 FROM dbo.member WHERE user_id=@member_id) THROW 51106,'Only members can request to join a team.',1;
  IF NOT EXISTS(SELECT 1 FROM dbo.team WITH(UPDLOCK,HOLDLOCK) WHERE team_id=@team_id AND status='active') THROW 51107,'Team is not accepting requests.',1;
  IF EXISTS(SELECT 1 FROM dbo.team_member WHERE team_id=@team_id AND member_id=@member_id) THROW 51108,'You are already on this team.',1;
  IF EXISTS(SELECT 1 FROM dbo.team_member tm JOIN dbo.team current_team ON current_team.team_id=tm.team_id JOIN dbo.team target_team ON target_team.team_id=@team_id WHERE tm.member_id=@member_id AND current_team.sport_id=target_team.sport_id)
    THROW 51124,'SPORT_TEAM_MEMBERSHIP_EXISTS',1;
  IF (SELECT COUNT(*) FROM dbo.team_member WHERE team_id=@team_id)>=(SELECT max_members FROM dbo.team WHERE team_id=@team_id) THROW 51109,'This team is full.',1;
  IF EXISTS(SELECT 1 FROM dbo.team_join_request WHERE team_id=@team_id AND member_id=@member_id AND status='pending') THROW 51110,'Your request is already waiting for approval.',1;
  INSERT dbo.team_join_request(team_id,member_id) VALUES(@team_id,@member_id);
  COMMIT;
  SELECT CAST(SCOPE_IDENTITY() AS int) AS team_join_request_id,'pending' AS status;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_member_decide_team_join
  @head_member_id int,@request_id int,@decision varchar(20) AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  IF @decision NOT IN('approved','rejected') THROW 51111,'Choose approve or reject.',1;
  BEGIN TRANSACTION;
  DECLARE @team_id int,@request_member_id int,@max_members int;
  SELECT @team_id=jr.team_id,@request_member_id=jr.member_id,@max_members=t.max_members
  FROM dbo.team_join_request jr WITH(UPDLOCK,HOLDLOCK) JOIN dbo.team t WITH(UPDLOCK,HOLDLOCK) ON t.team_id=jr.team_id
  WHERE jr.team_join_request_id=@request_id AND jr.status='pending' AND t.head_member_id=@head_member_id AND t.status='active';
  IF @team_id IS NULL THROW 51112,'This request is not waiting for your decision.',1;
  IF @decision='approved'
  BEGIN
    IF (SELECT COUNT(*) FROM dbo.team_member WHERE team_id=@team_id)>=@max_members THROW 51113,'The team is full. The request cannot be approved.',1;
    IF EXISTS(SELECT 1 FROM dbo.team_member tm JOIN dbo.team current_team ON current_team.team_id=tm.team_id JOIN dbo.team target_team ON target_team.team_id=@team_id WHERE tm.member_id=@request_member_id AND current_team.sport_id=target_team.sport_id)
      THROW 51124,'SPORT_TEAM_MEMBERSHIP_EXISTS',1;
    INSERT dbo.team_member(team_id,member_id) VALUES(@team_id,@request_member_id);
  END;
  UPDATE dbo.team_join_request SET status=@decision,decided_at=SYSUTCDATETIME(),reviewed_by_member_id=@head_member_id
    WHERE team_join_request_id=@request_id;
  COMMIT;
  SELECT @request_id AS team_join_request_id,@decision AS status;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_member_register_team_tournament
  @member_id int,@tournament_id int,@team_id int AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON; BEGIN TRANSACTION;
  IF NOT EXISTS(SELECT 1 FROM dbo.tournament WITH(UPDLOCK,HOLDLOCK) WHERE tournament_id=@tournament_id AND status IN('upcoming','in_progress') AND prize_awarded=0 AND winner_team_id IS NULL AND end_date>=CAST(SYSDATETIME() AS date)) THROW 51114,'Tournament registration is closed.',1;
  IF NOT EXISTS(SELECT 1 FROM dbo.team WHERE team_id=@team_id AND head_member_id=@member_id AND status='active') THROW 51115,'Only the approved team head can register this team.',1;
  IF NOT EXISTS(SELECT 1 FROM dbo.team t JOIN dbo.tournament tr ON tr.sport_id=t.sport_id WHERE t.team_id=@team_id AND tr.tournament_id=@tournament_id) THROW 51116,'Team sport does not match this tournament.',1;
  IF (SELECT COUNT(*) FROM dbo.team_member WHERE team_id=@team_id)<(SELECT max_members FROM dbo.team WHERE team_id=@team_id) THROW 51117,'Complete your team before entering the tournament.',1;
  IF EXISTS(SELECT 1 FROM dbo.tournament_team WHERE tournament_id=@tournament_id AND team_id=@team_id) THROW 51118,'This team is already registered.',1;
  IF (SELECT COUNT(*) FROM dbo.tournament_team WHERE tournament_id=@tournament_id)>=(SELECT max_teams FROM dbo.tournament WHERE tournament_id=@tournament_id) THROW 51119,'Tournament has reached its team limit.',1;
  INSERT dbo.tournament_team(tournament_id,team_id) VALUES(@tournament_id,@team_id);
  COMMIT;
  SELECT @tournament_id AS tournament_id,@team_id AS team_id;
END;
GO

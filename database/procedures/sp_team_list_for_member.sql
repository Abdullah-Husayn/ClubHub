-- Lists tournament teams and rosters; team status is no longer stored.
CREATE OR ALTER PROCEDURE dbo.sp_team_list_for_member @member_id INT AS
BEGIN
  SET NOCOUNT ON;
  SELECT t.team_id,t.name,t.head_member_id AS created_by_member_id,tr.sport_id,t.tournament_id,tr.team_size AS max_members,
    s.name AS sport_name,t.created_at,
    ISNULL(LTRIM(RTRIM(CONCAT(u.first_name,N' ',u.last_name))),N'Club Seeded') AS leader_name,
    CONVERT(bit,CASE WHEN t.head_member_id=@member_id THEN 1 ELSE 0 END) AS is_leader,
    CONVERT(bit,1) AS is_member,
    (SELECT COUNT(*) FROM dbo.team_member x WHERE x.team_id=t.team_id) AS member_count
  FROM dbo.team t JOIN dbo.team_member mine ON mine.team_id=t.team_id
  JOIN dbo.tournament tr ON tr.tournament_id=t.tournament_id
  LEFT JOIN dbo.[user] u ON u.user_id=t.head_member_id
  LEFT JOIN dbo.sport s ON s.sport_id=tr.sport_id
  WHERE mine.member_id=@member_id ORDER BY t.name;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_team_list_all @member_id INT=NULL AS
BEGIN
  SET NOCOUNT ON;
  SELECT t.team_id,t.name,t.head_member_id AS created_by_member_id,tr.sport_id,t.tournament_id,tr.team_size AS max_members,
    s.name AS sport_name,t.created_at,
    ISNULL(LTRIM(RTRIM(CONCAT(u.first_name,N' ',u.last_name))),N'Club Seeded') AS leader_name,
    CONVERT(bit,CASE WHEN @member_id IS NOT NULL AND t.head_member_id=@member_id THEN 1 ELSE 0 END) AS is_leader,
    CONVERT(bit,CASE WHEN @member_id IS NOT NULL AND EXISTS(SELECT 1 FROM dbo.team_member x WHERE x.team_id=t.team_id AND x.member_id=@member_id) THEN 1 ELSE 0 END) AS is_member,
    CONVERT(bit,CASE WHEN @member_id IS NOT NULL AND EXISTS(SELECT 1 FROM dbo.team_join_request jr WHERE jr.team_id=t.team_id AND jr.member_id=@member_id AND jr.status='pending') THEN 1 ELSE 0 END) AS is_pending,
    (SELECT COUNT(*) FROM dbo.team_member x WHERE x.team_id=t.team_id) AS member_count
  FROM dbo.team t JOIN dbo.tournament tr ON tr.tournament_id=t.tournament_id
  LEFT JOIN dbo.[user] u ON u.user_id=t.head_member_id
  LEFT JOIN dbo.sport s ON s.sport_id=tr.sport_id
  ORDER BY t.name;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_team_get @team_id INT AS
BEGIN
  SET NOCOUNT ON;
  SELECT t.team_id,t.name,t.head_member_id AS created_by_member_id,tr.sport_id,t.tournament_id,tr.team_size AS max_members,
    s.name AS sport_name,t.created_at,
    ISNULL(LTRIM(RTRIM(CONCAT(u.first_name,N' ',u.last_name))),N'Club Seeded') AS leader_name,
    (SELECT COUNT(*) FROM dbo.team_member x WHERE x.team_id=t.team_id) AS member_count
  FROM dbo.team t JOIN dbo.tournament tr ON tr.tournament_id=t.tournament_id
  LEFT JOIN dbo.[user] u ON u.user_id=t.head_member_id
  LEFT JOIN dbo.sport s ON s.sport_id=tr.sport_id WHERE t.team_id=@team_id;

  SELECT tm.member_id,u.user_name,u.first_name,u.last_name,
    LTRIM(RTRIM(CONCAT(u.first_name,N' ',u.last_name))) AS full_name,tm.joined_at,
    CONVERT(bit,CASE WHEN t.head_member_id=tm.member_id THEN 1 ELSE 0 END) AS is_leader
  FROM dbo.team_member tm JOIN dbo.team t ON t.team_id=tm.team_id
  JOIN dbo.[user] u ON u.user_id=tm.member_id
  WHERE tm.team_id=@team_id ORDER BY is_leader DESC,tm.joined_at;
END;
GO

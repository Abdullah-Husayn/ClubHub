/* Tournament teams are created through sp_member_create_tournament_team.
   This procedure keeps the legacy dashboard read API on the canonical model. */
CREATE OR ALTER PROCEDURE dbo.sp_member_get_team_dashboard @member_id INT AS
BEGIN
  SET NOCOUNT ON;

  SELECT t.team_id,t.name,tr.sport_id,s.name AS sport_name,t.head_member_id,
    CONCAT(h.first_name,' ',h.last_name) AS head_name,tr.team_size AS max_members,
    COUNT(DISTINCT tm.member_id) AS member_count,
    CONVERT(bit,CASE WHEN mine.member_id IS NULL THEN 0 ELSE 1 END) AS is_member,
    jr.status AS my_request_status
  FROM dbo.team t JOIN dbo.tournament tr ON tr.tournament_id=t.tournament_id
  JOIN dbo.sport s ON s.sport_id=tr.sport_id
  JOIN dbo.member hm ON hm.user_id=t.head_member_id JOIN dbo.[user] h ON h.user_id=hm.user_id
  LEFT JOIN dbo.team_member tm ON tm.team_id=t.team_id
  LEFT JOIN dbo.team_member mine ON mine.team_id=t.team_id AND mine.member_id=@member_id
  LEFT JOIN dbo.team_join_request jr ON jr.team_id=t.team_id AND jr.member_id=@member_id AND jr.status='pending'
  GROUP BY t.team_id,t.name,tr.sport_id,s.name,t.head_member_id,h.first_name,h.last_name,
    tr.team_size,mine.member_id,jr.status
  ORDER BY t.name;

  SELECT t.team_id,t.name,tr.sport_id,s.name AS sport_name,t.head_member_id,
    CONCAT(h.first_name,' ',h.last_name) AS head_name,tr.team_size AS max_members,
    COUNT(DISTINCT tm.member_id) AS member_count,
    CONVERT(bit,CASE WHEN t.head_member_id=@member_id THEN 1 ELSE 0 END) AS is_head
  FROM dbo.team_member mine JOIN dbo.team t ON t.team_id=mine.team_id
  JOIN dbo.tournament tr ON tr.tournament_id=t.tournament_id JOIN dbo.sport s ON s.sport_id=tr.sport_id
  LEFT JOIN dbo.member hm ON hm.user_id=t.head_member_id LEFT JOIN dbo.[user] h ON h.user_id=hm.user_id
  LEFT JOIN dbo.team_member tm ON tm.team_id=t.team_id
  WHERE mine.member_id=@member_id
  GROUP BY t.team_id,t.name,tr.sport_id,s.name,t.head_member_id,h.first_name,h.last_name,tr.team_size
  ORDER BY t.name;

  SELECT jr.team_join_request_id,jr.team_id,t.name AS team_name,jr.member_id,
    CONCAT(u.first_name,' ',u.last_name) AS member_name,u.email,jr.created_at
  FROM dbo.team_join_request jr JOIN dbo.team t ON t.team_id=jr.team_id
  JOIN dbo.member m ON m.user_id=jr.member_id JOIN dbo.[user] u ON u.user_id=m.user_id
  WHERE t.head_member_id=@member_id AND jr.status='pending'
  ORDER BY jr.created_at;

  SELECT jr.team_join_request_id,jr.team_id,t.name AS team_name,jr.status,jr.created_at,
    jr.decided_at,CONCAT(u.first_name,' ',u.last_name) AS head_name
  FROM dbo.team_join_request jr JOIN dbo.team t ON t.team_id=jr.team_id
  JOIN dbo.member hm ON hm.user_id=t.head_member_id JOIN dbo.[user] u ON u.user_id=hm.user_id
  WHERE jr.member_id=@member_id AND jr.status IN('pending','rejected')
  ORDER BY jr.created_at DESC;

  SELECT tr.tournament_id,tr.name,tr.sport_id,s.name AS sport_name,tr.start_date,
    CONVERT(varchar(5),tr.start_time,108) AS start_time,tr.end_date,
    tr.entry_fee,tr.max_teams,tr.status,
    (SELECT COUNT(*) FROM dbo.team tm WHERE tm.tournament_id=tr.tournament_id) AS registered_team_count,
    COALESCE((SELECT STRING_AGG(CONVERT(varchar(20),tm.team_id), ',') FROM dbo.team tm WHERE tm.tournament_id=tr.tournament_id),'') AS registered_team_ids_csv
  FROM dbo.tournament tr JOIN dbo.sport s ON s.sport_id=tr.sport_id
  WHERE tr.status IN('upcoming','in_progress') AND tr.winner_team_id IS NULL
    AND CAST(CONCAT(tr.start_date,' ',CONVERT(varchar(8),tr.start_time,108)) AS datetime2)>
        CAST(SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time' AS datetime2)
  ORDER BY tr.start_date;
END;
GO

DROP PROCEDURE IF EXISTS dbo.sp_member_create_team;
DROP PROCEDURE IF EXISTS dbo.sp_member_leave_team;
DROP PROCEDURE IF EXISTS dbo.sp_admin_get_pending_teams;
DROP PROCEDURE IF EXISTS dbo.sp_admin_decide_team;
DROP PROCEDURE IF EXISTS dbo.sp_member_request_team_join;
DROP PROCEDURE IF EXISTS dbo.sp_member_decide_team_join;
DROP PROCEDURE IF EXISTS dbo.sp_member_register_team_tournament;
GO

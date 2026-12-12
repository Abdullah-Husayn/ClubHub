-- ============================================================================
-- Procedures: dbo.sp_team_list_for_member, dbo.sp_team_list_all, dbo.sp_team_get
-- Purpose: List teams a member belongs to, browse all teams, or inspect a team's roster.
-- Tables Touched: [team], [team_member], [team_join_request], [user]
-- Caller: Backend team API
-- ============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_team_list_for_member
    @member_id INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        t.team_id,
        t.name,
        t.created_by_member_id,
        t.sport_id,
        t.tournament_id,
        t.max_members,
        t.status AS team_status,
        s.name AS sport_name,
        t.created_at,
        CASE WHEN t.status = 'archived' AND COALESCE(t.head_member_id, t.created_by_member_id) IS NULL
             THEN N'No leader'
             ELSE ISNULL(LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))), N'Club Seeded') END AS leader_name,
        CONVERT(BIT, CASE WHEN t.created_by_member_id = @member_id THEN 1 ELSE 0 END) AS is_leader,
        CONVERT(BIT, 1) AS is_member,
        (SELECT COUNT(*) FROM dbo.[team_member] tm2 WHERE tm2.team_id = t.team_id) AS member_count
    FROM dbo.[team] t
    JOIN dbo.[team_member] tm ON tm.team_id = t.team_id
    LEFT JOIN dbo.[user] u ON u.user_id = t.created_by_member_id
    LEFT JOIN dbo.sport s ON s.sport_id = t.sport_id
    WHERE tm.member_id = @member_id
    ORDER BY t.name ASC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_team_list_all
    @member_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        t.team_id,
        t.name,
        t.created_by_member_id,
        t.sport_id,
        t.tournament_id,
        t.max_members,
        t.status AS team_status,
        s.name AS sport_name,
        t.created_at,
        ISNULL(LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))), N'Club Seeded') AS leader_name,
        CONVERT(BIT, CASE WHEN @member_id IS NOT NULL AND t.created_by_member_id = @member_id THEN 1 ELSE 0 END) AS is_leader,
        CONVERT(BIT, CASE WHEN @member_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.[team_member] tm WHERE tm.team_id = t.team_id AND tm.member_id = @member_id
        ) THEN 1 ELSE 0 END) AS is_member,
        CONVERT(BIT, CASE WHEN @member_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.team_join_request jr
            WHERE jr.team_id = t.team_id AND jr.member_id = @member_id AND jr.status = 'pending'
        ) THEN 1 ELSE 0 END) AS is_pending,
        (SELECT COUNT(*) FROM dbo.[team_member] tm2 WHERE tm2.team_id = t.team_id) AS member_count
    FROM dbo.[team] t
    LEFT JOIN dbo.[user] u ON u.user_id = t.created_by_member_id
    LEFT JOIN dbo.sport s ON s.sport_id = t.sport_id
    WHERE t.status <> 'archived'
      AND COALESCE(t.head_member_id, t.created_by_member_id) IS NOT NULL
    ORDER BY t.name ASC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_team_get
    @team_id INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        t.team_id,
        t.name,
        t.created_by_member_id,
        t.sport_id,
        s.name AS sport_name,
        t.created_at,
        CASE WHEN t.status = 'archived' AND COALESCE(t.head_member_id, t.created_by_member_id) IS NULL
             THEN N'No leader'
             ELSE ISNULL(LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))), N'Club Seeded') END AS leader_name,
        (SELECT COUNT(*) FROM dbo.[team_member] tm2 WHERE tm2.team_id = t.team_id) AS member_count
    FROM dbo.[team] t
    LEFT JOIN dbo.[user] u ON u.user_id = t.created_by_member_id
    LEFT JOIN dbo.sport s ON s.sport_id = t.sport_id
    WHERE t.team_id = @team_id;

    SELECT
        tm.member_id,
        u.user_name,
        u.first_name,
        u.last_name,
        LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))) AS full_name,
        tm.joined_at,
        CONVERT(BIT, CASE WHEN t.created_by_member_id = tm.member_id THEN 1 ELSE 0 END) AS is_leader
    FROM dbo.[team_member] tm
    JOIN dbo.[team] t ON t.team_id = tm.team_id
    JOIN dbo.[user] u ON u.user_id = tm.member_id
    WHERE tm.team_id = @team_id
    ORDER BY is_leader DESC, tm.joined_at ASC;
END;
GO

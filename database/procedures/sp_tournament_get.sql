-- ============================================================================
-- Procedure: dbo.sp_tournament_get
-- Purpose: Get tournament details, registered teams, and scheduled/completed matches.
-- Parameters: @tournament_id INT
-- Tables Touched: [tournament], [sport], [team], [team_member], [user],
--                 [match], [court], [referee]
-- Caller: Backend tournament API
-- ============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_tournament_get
    @tournament_id INT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @today DATE = CONVERT(date,SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time');
    DECLARE @now DATETIME2 = CAST(SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time' AS DATETIME2);
    UPDATE dbo.[tournament]
    SET status = CASE
        WHEN winner_team_id IS NOT NULL OR winner_team_name_snapshot IS NOT NULL THEN 'completed'
        WHEN @now < CAST(CONCAT(start_date,' ',CONVERT(varchar(8),start_time,108)) AS datetime2) THEN 'upcoming'
        WHEN @today <= end_date THEN 'in_progress'
        ELSE 'completed'
    END
    WHERE tournament_id = @tournament_id
      AND status <> 'cancelled'
      AND status <> CASE
          WHEN winner_team_id IS NOT NULL OR winner_team_name_snapshot IS NOT NULL THEN 'completed'
          WHEN @now < CAST(CONCAT(start_date,' ',CONVERT(varchar(8),start_time,108)) AS datetime2) THEN 'upcoming'
          WHEN @today <= end_date THEN 'in_progress'
          ELSE 'completed'
      END;

    -- 1. Tournament Header
    SELECT
        t.tournament_id,
        t.name,
        t.sport_id,
        s.name AS sport_name,
        t.start_date,
        CONVERT(VARCHAR(5),t.start_time,108) AS start_time,
        t.end_date,
        t.entry_fee,
        t.max_teams,
        t.team_size,
        t.prize,
        t.winner_team_id,
        COALESCE(w.name,t.winner_team_name_snapshot) AS winner_team_name,
        t.status,
        (SELECT COUNT(*) FROM dbo.[team] tm WHERE tm.tournament_id = t.tournament_id) AS registered_teams
    FROM dbo.[tournament] t
    JOIN dbo.sport s ON s.sport_id = t.sport_id
    LEFT JOIN dbo.[team] w ON w.team_id = t.winner_team_id
    WHERE t.tournament_id = @tournament_id;

    -- 2. Registered Teams
    SELECT
        tm.team_id,
        tm.name AS team_name,
        tm.tournament_id,
        tr.team_size AS max_members,
        LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))) AS leader_name,
        (SELECT COUNT(*) FROM dbo.[team_member] mem WHERE mem.team_id = tm.team_id) AS member_count,
        tm.registered_at,
        tm.amount_paid,
        CONVERT(BIT, 1) AS is_registered
    FROM dbo.[team] tm
    JOIN dbo.[tournament] tr ON tr.tournament_id=tm.tournament_id
    LEFT JOIN dbo.[user] u ON u.user_id = tm.head_member_id
    WHERE tm.tournament_id = @tournament_id
    ORDER BY tm.name ASC;

    -- 3. Tournament Matches
    SELECT
        m.match_id,
        m.tournament_id,
        m.round,
        m.match_date,
        CONVERT(VARCHAR(5), m.start_time, 108) AS start_time,
        CONVERT(VARCHAR(5), m.end_time, 108) AS end_time,
        m.result,
        CASE WHEN m.result IS NULL THEN 'scheduled' ELSE 'completed' END AS status,
        m.team1_id,
        t1.name AS team1_name,
        m.team2_id,
        t2.name AS team2_name,
        m.winner_team_id,
        tw.name AS winner_team_name,
        m.court_id,
        c.name AS court_name,
        m.referee_id,
        CASE
            WHEN rf.referee_id IS NOT NULL THEN LTRIM(RTRIM(CONCAT(rf.first_name, N' ', rf.last_name)))
            ELSE NULL
        END AS referee_name
    FROM dbo.[match] m
    JOIN dbo.[team] t1 ON t1.team_id = m.team1_id
    JOIN dbo.[team] t2 ON t2.team_id = m.team2_id
    LEFT JOIN dbo.[team] tw ON tw.team_id = m.winner_team_id
    JOIN dbo.[court] c ON c.court_id = m.court_id
    LEFT JOIN dbo.[referee] rf ON rf.referee_id = m.referee_id
    WHERE m.tournament_id = @tournament_id
    ORDER BY m.match_date ASC, m.start_time ASC, m.match_id ASC;
END;
GO

-- ============================================================================
-- Procedure: dbo.sp_tournament_list
-- Purpose: List tournaments with sport name, winner team name, and team/match counts.
-- Parameters: @status VARCHAR(20) = NULL
-- Tables Touched: [tournament], [sport], [team], [match]
-- Caller: Backend tournament API
-- ============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_tournament_list
    @status VARCHAR(20) = NULL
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
    WHERE status <> 'cancelled'
      AND status <> CASE
          WHEN winner_team_id IS NOT NULL OR winner_team_name_snapshot IS NOT NULL THEN 'completed'
          WHEN @now < CAST(CONCAT(start_date,' ',CONVERT(varchar(8),start_time,108)) AS datetime2) THEN 'upcoming'
          WHEN @today <= end_date THEN 'in_progress'
          ELSE 'completed'
      END;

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
        (SELECT COUNT(*) FROM dbo.[team] tm WHERE tm.tournament_id = t.tournament_id) AS registered_teams,
        (SELECT COUNT(*) FROM dbo.[match] m WHERE m.tournament_id = t.tournament_id) AS match_count
    FROM dbo.[tournament] t
    JOIN dbo.sport s ON s.sport_id = t.sport_id
    LEFT JOIN dbo.[team] w ON w.team_id = t.winner_team_id
    WHERE (@status = 'completed' AND t.status = 'completed')
       OR ((@status IS NULL OR @status <> 'completed')
           AND t.winner_team_id IS NULL AND t.winner_team_name_snapshot IS NULL
           AND (@status IS NULL OR t.status = @status))
    ORDER BY t.start_date ASC, t.name ASC;
END;
GO

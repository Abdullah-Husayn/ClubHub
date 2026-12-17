-- ============================================================================
-- Procedure: sp_get_courts
-- Purpose: List courts with an effective status derived from scheduled
--          maintenance windows, so admins do not have to change it manually.
-- Parameters: optional sport_id and effective status filters.
-- Tables touched: court, sport, court_maintenance
-- Called by: GET /api/courts through courtDao.
-- ============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_get_courts
    @sport_id INT = NULL,
    @status VARCHAR(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @now DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time');

    ;WITH CourtState AS (
        SELECT
            c.court_id,
            c.name,
            c.sport_id,
            s.name AS sport_name,
            c.price_per_hour,
            CASE
                WHEN EXISTS (
                    SELECT 1 FROM dbo.[court_maintenance] m
                    WHERE m.court_id = c.court_id
                      AND m.status IN ('scheduled', 'in_progress')
                      AND m.start_date <= @now
                      AND m.end_date > @now
                ) THEN 'maintenance'
                WHEN EXISTS (
                    SELECT 1
                    FROM dbo.[booking] b
                    WHERE b.court_id = c.court_id
                      AND b.status = 'confirmed'
                      AND CAST(CONCAT(b.play_date, ' ', b.start_time) AS DATETIME2(0)) <= @now
                      AND CAST(CONCAT(b.play_date, ' ', b.end_time) AS DATETIME2(0)) > @now
                ) THEN 'booked'
                WHEN c.status = 'closed' THEN 'closed'
                WHEN EXISTS (
                    SELECT 1 FROM dbo.[court_maintenance] m
                    WHERE m.court_id = c.court_id
                      AND m.status = 'scheduled'
                      AND m.start_date > @now
                ) THEN 'scheduled'
                -- Older admin screens persisted this temporary state directly
                -- on court.status. Treat it as available once its maintenance
                -- window is no longer active.
                WHEN c.status = 'maintenance' THEN 'available'
                ELSE c.status
            END AS status
        FROM dbo.[court] c
        JOIN dbo.[sport] s ON s.sport_id = c.sport_id
    )
    SELECT court_id, name, sport_id, sport_name, price_per_hour, status
    FROM CourtState
    WHERE (@sport_id IS NULL OR sport_id = @sport_id)
      AND (@status IS NULL OR status = @status)
    ORDER BY sport_name ASC, name ASC;
END;
GO

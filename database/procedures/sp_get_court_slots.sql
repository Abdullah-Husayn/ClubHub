-- Return fixed hourly slots and their current availability for a court/date.
-- Caller: GET /api/courts/:courtId/slots
CREATE OR ALTER PROCEDURE dbo.sp_get_court_slots
    @court_id INT,
    @play_date DATE,
    @current_user_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @now DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time');

    DECLARE @court_name NVARCHAR(100);
    DECLARE @sport_id INT;
    DECLARE @sport_name NVARCHAR(50);
    DECLARE @price_per_hour DECIMAL(10,2);
    DECLARE @court_status VARCHAR(20);

    SELECT @court_name = c.name, @sport_id = c.sport_id,
           @sport_name = s.name, @price_per_hour = c.price_per_hour,
           @court_status = c.status
    FROM dbo.[court] c
    JOIN dbo.sport s ON s.sport_id = c.sport_id
    WHERE c.court_id = @court_id;

    IF @court_name IS NULL THROW 51001, 'COURT_NOT_FOUND', 1;

    DECLARE @discount_percentage DECIMAL(5,2) = 0.00;
    IF @current_user_id IS NOT NULL
    BEGIN
        SELECT TOP 1 @discount_percentage = p.discount_percentage
        FROM dbo.[member_membership] mm
        JOIN dbo.[membership_plan] p ON p.plan_id = mm.plan_id
        WHERE mm.member_id = @current_user_id
          AND mm.status = 'active'
          AND @play_date BETWEEN mm.start_date AND mm.end_date
        ORDER BY p.discount_percentage DESC;
        SET @discount_percentage = ISNULL(@discount_percentage, 0.00);
    END

    ;WITH HoursTable AS (
        SELECT slot_index, slot_index - 1 AS h_start, slot_index AS h_end
        FROM (VALUES (1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12),
                     (13),(14),(15),(16),(17),(18),(19),(20),(21),(22),(23),(24)) v(slot_index)
    ), SlotDefinitions AS (
        SELECT slot_index,
               TIMEFROMPARTS(h_start, 0, 0, 0, 0) AS start_time,
               CASE WHEN h_end = 24 THEN TIMEFROMPARTS(23, 59, 59, 0, 0)
                    ELSE TIMEFROMPARTS(h_end, 0, 0, 0, 0) END AS end_time,
               CONVERT(VARCHAR(5), TIMEFROMPARTS(h_start, 0, 0, 0, 0), 108) + ' - ' +
                   CASE WHEN h_end = 24 THEN '24:00'
                        ELSE CONVERT(VARCHAR(5), TIMEFROMPARTS(h_end, 0, 0, 0, 0), 108) END AS label,
               CASE WHEN h_end = 24 THEN DATEADD(SECOND, -1, DATEADD(DAY, 1, CAST(@play_date AS DATETIME2)))
                    ELSE DATEADD(SECOND, DATEDIFF(SECOND, CAST('00:00:00' AS TIME(0)), TIMEFROMPARTS(h_end, 0, 0, 0, 0)), CAST(@play_date AS DATETIME2(0))) END AS end_datetime,
               DATEADD(SECOND, DATEDIFF(SECOND, CAST('00:00:00' AS TIME(0)), TIMEFROMPARTS(h_start, 0, 0, 0, 0)), CAST(@play_date AS DATETIME2(0))) AS start_datetime
        FROM HoursTable
    )
    SELECT s.slot_index, s.label,
           CONVERT(VARCHAR(5), s.start_time, 108) AS start_time,
           CASE WHEN s.slot_index = 24 THEN '24:00' ELSE CONVERT(VARCHAR(5), s.end_time, 108) END AS end_time,
           @court_id AS court_id, @court_name AS court_name, @sport_name AS sport_name,
           @price_per_hour AS base_price,
           ROUND((@price_per_hour * @discount_percentage) / 100.0, 2) AS discount_applied,
           ROUND(@price_per_hour - (@price_per_hour * @discount_percentage / 100.0), 2) AS final_price,
           CASE
               WHEN @play_date < CAST(@now AS DATE)
                 OR (@play_date = CAST(@now AS DATE) AND s.start_time <= CAST(@now AS TIME(0))) THEN 'past'
               WHEN @court_status <> 'available' THEN 'unavailable'
               WHEN EXISTS (
                   SELECT 1 FROM dbo.[court_maintenance] m
                   WHERE m.court_id = @court_id AND m.status IN ('scheduled', 'in_progress')
                     AND NOT (m.end_date <= s.start_datetime OR m.start_date >= s.end_datetime)
               ) THEN 'maintenance'
               WHEN EXISTS (
                   SELECT 1 FROM dbo.[booking] b
                   WHERE b.court_id = @court_id AND b.play_date = @play_date AND b.status = 'confirmed'
                     AND NOT (b.end_time <= s.start_time OR b.start_time >= s.end_time)
               ) THEN 'booked'
               WHEN OBJECT_ID('dbo.training_session', 'U') IS NOT NULL AND EXISTS (
                   SELECT 1 FROM dbo.[training_session] ts
                   WHERE ts.court_id = @court_id AND ts.session_date = @play_date AND ts.status = 'scheduled'
                     AND NOT (ts.end_time <= s.start_time OR ts.start_time >= s.end_time)
               ) THEN 'training'
               WHEN OBJECT_ID('dbo.[match]', 'U') IS NOT NULL AND EXISTS (
                   SELECT 1 FROM dbo.[match] tm
                   WHERE tm.court_id = @court_id AND tm.match_date = @play_date
                     AND tm.status IN ('scheduled', 'in_progress')
                     AND NOT (tm.end_time <= s.start_time OR tm.start_time >= s.end_time)
               ) THEN 'match'
               ELSE 'available'
           END AS status
    FROM SlotDefinitions s
    ORDER BY s.slot_index;
END;
GO

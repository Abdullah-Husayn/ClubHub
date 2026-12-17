-- ============================================================================
-- Procedure: sp_admin_reports
-- Purpose: Returns club-wide managerial aggregates and detailed relational
--          datasets across all ClubHub domains for the Admin Reports UI.
-- Parameters: @admin_id INT
-- Tables Touched: [user], [member], [coach], [admin], [referee], [sport],
--                 [court], [court_maintenance], [booking], [membership_plan],
--                 [member_membership], [training_program], [program_enrollment],
--                 [coach_rating], [tournament], [team],
--                 [wallet_transaction]
-- Caller: Admin Module (GET /api/admin/reports)
-- ============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_admin_reports
    @admin_id INT
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_id)
        THROW 51020, 'Administrator privileges required.', 1;

    -- 1. Club overview counts & staff salary statistics
    SELECT
        (SELECT COUNT(*) FROM dbo.[member]) AS member_count,
        (SELECT COUNT(*) FROM dbo.[coach]) AS coach_count,
        (SELECT COUNT(*) FROM dbo.[coach] WHERE is_accepted = 1) AS approved_coach_count,
        (SELECT COUNT(*) FROM dbo.[coach] WHERE is_accepted = 0) AS pending_coach_count,
        (SELECT COUNT(*) FROM dbo.[admin]) AS admin_count,
        (SELECT COUNT(*) FROM dbo.[referee]) AS referee_count,
        (SELECT COUNT(*) FROM dbo.sport) AS sport_count,
        (SELECT COUNT(*) FROM dbo.court) AS court_count,
        (SELECT COUNT(*) FROM dbo.team) AS team_count,
        COALESCE(MIN(s.salary), 0) AS staff_min_salary,
        COALESCE(AVG(CAST(s.salary AS DECIMAL(12,2))), 0) AS staff_avg_salary,
        COALESCE(MAX(s.salary), 0) AS staff_max_salary,
        COALESCE(SUM(CAST(s.salary AS DECIMAL(14,2))), 0) AS staff_total_salary
    FROM (
        SELECT salary FROM dbo.[admin]
        UNION ALL
        SELECT salary FROM dbo.[referee]
    ) s;

    -- 2. Detailed: Courts with sport, maintenance count, and booking count
    SELECT
        c.court_id,
        c.name AS court_name,
        sp.name AS sport_name,
        c.price_per_hour,
        c.status,
        COALESCE(m.maintenance_count, 0) AS maintenance_count,
        COALESCE(b.booking_count, 0) AS booking_count
    FROM dbo.court c
    JOIN dbo.sport sp ON sp.sport_id = c.sport_id
    LEFT JOIN (
        SELECT court_id, COUNT(*) AS maintenance_count
        FROM dbo.court_maintenance
        GROUP BY court_id
    ) m ON m.court_id = c.court_id
    LEFT JOIN (
        SELECT court_id, COUNT(*) AS booking_count
        FROM dbo.booking
        GROUP BY court_id
    ) b ON b.court_id = c.court_id
    ORDER BY c.price_per_hour DESC, c.name;

    -- 3. Detailed: Court Bookings
    SELECT
        b.booking_id,
        COALESCE(
            NULLIF(LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))), N''),
            u.user_name,
            u.email
        ) AS member_name,
        c.name AS court_name,
        sp.name AS sport_name,
        b.play_date,
        CONVERT(VARCHAR(5), b.start_time, 108) AS start_time,
        CONVERT(VARCHAR(5), b.end_time, 108) AS end_time,
        DATEDIFF(MINUTE, b.start_time, b.end_time) AS duration,
        b.base_price,
        b.discount_applied,
        b.final_price,
        b.status,
        b.booked_at
    FROM dbo.booking b
    JOIN dbo.[user] u ON u.user_id = b.member_id
    JOIN dbo.court c ON c.court_id = b.court_id
    JOIN dbo.sport sp ON sp.sport_id = c.sport_id
    ORDER BY b.play_date DESC, b.start_time DESC, b.booking_id DESC;

    -- 4. Detailed: Court Maintenance History
    SELECT
        cm.maintenance_id,
        c.name AS court_name,
        sp.name AS sport_name,
        COALESCE(
            NULLIF(LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))), N''),
            u.user_name,
            u.email
        ) AS admin_name,
        CONVERT(VARCHAR(19), cm.start_date, 126)
            + CASE WHEN cm.status IN ('completed', 'cancelled')
                         AND cm.reason <> N'Scheduled surface resurfacing and net inspection'
                   THEN 'Z' ELSE '' END AS start_date,
        CONVERT(VARCHAR(19), cm.end_date, 126)
            + CASE WHEN cm.status IN ('completed', 'cancelled')
                         AND cm.reason <> N'Scheduled surface resurfacing and net inspection'
                   THEN 'Z' ELSE '' END AS end_date,
        CAST(DATEDIFF(MINUTE, cm.start_date, cm.end_date) / 60.0 AS DECIMAL(10,2)) AS duration_hours,
        cm.reason,
        cm.status
    FROM dbo.court_maintenance cm
    JOIN dbo.court c ON c.court_id = cm.court_id
    JOIN dbo.sport sp ON sp.sport_id = c.sport_id
    JOIN dbo.[user] u ON u.user_id = cm.admin_id
    ORDER BY cm.start_date DESC, cm.maintenance_id DESC;

    -- 5. Detailed: Membership Subscriptions
    SELECT
        mm.subscription_id,
        COALESCE(
            NULLIF(LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))), N''),
            u.user_name,
            u.email
        ) AS member_name,
        mp.name AS plan_name,
        mp.price,
        mp.discount_percentage,
        mm.start_date,
        mm.end_date,
        mm.status
    FROM dbo.member_membership mm
    JOIN dbo.[user] u ON u.user_id = mm.member_id
    JOIN dbo.membership_plan mp ON mp.plan_id = mm.plan_id
    ORDER BY mm.start_date DESC, mm.subscription_id DESC;

    -- 6. Detailed: Training Programs & Enrollment counts
    SELECT
        tp.program_id,
        tp.title,
        COALESCE(
            NULLIF(LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))), N''),
            u.user_name,
            u.email
        ) AS coach_name,
        sp.name AS sport_name,
        tp.price,
        tp.capacity,
        COALESCE(e.enrolled_count, 0) AS enrolled_count,
        tp.start_date,
        tp.end_date,
        tp.status
    FROM dbo.training_program tp
    JOIN dbo.[user] u ON u.user_id = tp.coach_id
    JOIN dbo.coach c ON c.user_id = tp.coach_id
    LEFT JOIN dbo.sport sp ON sp.sport_id = c.sport_id
    LEFT JOIN (
        SELECT program_id, COUNT(*) AS enrolled_count
        FROM dbo.program_enrollment
        GROUP BY program_id
    ) e ON e.program_id = tp.program_id
    ORDER BY tp.start_date DESC, tp.program_id DESC;

    -- 7. Detailed: Coach Ratings
    SELECT
        cr.member_id,
        cr.coach_id,
        COALESCE(
            NULLIF(LTRIM(RTRIM(CONCAT(cu.first_name, N' ', cu.last_name))), N''),
            cu.user_name,
            cu.email
        ) AS coach_name,
        COALESCE(sp.name, N'General') AS sport_name,
        COALESCE(
            NULLIF(LTRIM(RTRIM(CONCAT(mu.first_name, N' ', mu.last_name))), N''),
            mu.user_name,
            mu.email
        ) AS member_name,
        cr.score,
        cr.comment,
        cr.created_at
    FROM dbo.coach_rating cr
    JOIN dbo.[user] cu ON cu.user_id = cr.coach_id
    JOIN dbo.coach c ON c.user_id = cr.coach_id
    LEFT JOIN dbo.sport sp ON sp.sport_id = c.sport_id
    JOIN dbo.[user] mu ON mu.user_id = cr.member_id
    ORDER BY cr.created_at DESC, cr.member_id DESC, cr.coach_id DESC;

    -- 8. Detailed: Tournaments
    SELECT
        tr.tournament_id,
        tr.name,
        sp.name AS sport_name,
        tr.entry_fee,
        tr.max_teams,
        COALESCE(tt.registered_teams, 0) AS registered_teams,
        tr.prize,
        COALESCE(wt.name, tr.winner_team_name_snapshot) AS winner_name,
        tr.start_date,
        tr.end_date,
        CASE
            WHEN tr.status = 'cancelled' THEN 'cancelled'
            WHEN tr.prize_awarded = 1 OR tr.winner_team_id IS NOT NULL OR tr.winner_team_name_snapshot IS NOT NULL THEN 'completed'
            WHEN CONVERT(date,SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time') < tr.start_date THEN 'upcoming'
            WHEN CONVERT(date,SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time') > tr.end_date THEN 'completed'
            ELSE 'in_progress'
        END AS status
    FROM dbo.tournament tr
    JOIN dbo.sport sp ON sp.sport_id = tr.sport_id
    LEFT JOIN (
        SELECT tournament_id, COUNT(*) AS registered_teams
        FROM dbo.team
        WHERE tournament_id IS NOT NULL
        GROUP BY tournament_id
    ) tt ON tt.tournament_id = tr.tournament_id
    LEFT JOIN dbo.team wt ON wt.team_id = tr.winner_team_id
    ORDER BY tr.start_date DESC, tr.tournament_id DESC;

    -- 9. Detailed: Wallet Transactions
    IF OBJECT_ID('dbo.wallet_transaction', 'U') IS NOT NULL
    BEGIN
        SELECT
            wt.transaction_id,
            COALESCE(
                NULLIF(LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))), N''),
                u.user_name,
                u.email
            ) AS user_name,
            u.user_type AS user_role,
            wt.type,
            wt.description,
            wt.amount,
            wt.created_at
        FROM dbo.wallet_transaction wt
        JOIN dbo.[user] u ON u.user_id = wt.user_id
        ORDER BY wt.created_at DESC, wt.transaction_id DESC;
    END
    ELSE
    BEGIN
        SELECT
            CAST(0 AS INT) AS transaction_id,
            CAST(N'' AS NVARCHAR(101)) AS user_name,
            CAST('' AS VARCHAR(10)) AS user_role,
            CAST('' AS VARCHAR(30)) AS type,
            CAST(N'' AS NVARCHAR(255)) AS description,
            CAST(0 AS DECIMAL(10,2)) AS amount,
            CAST(GETUTCDATE() AS DATETIME2) AS created_at
        WHERE 1 = 0;
    END;
END;
GO

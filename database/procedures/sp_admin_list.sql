-- Purpose: List every administrator for the Admin Team screen.
-- Parameters: @requesting_admin_id INT.
-- Tables touched: [admin], [user].
-- Caller: Admin API (GET /api/admin/admins).
CREATE OR ALTER PROCEDURE dbo.sp_admin_list
    @requesting_admin_id INT
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @requesting_admin_id)
        THROW 51020, 'Administrator privileges required.', 1;

    SELECT
        u.user_id,
        u.user_name,
        u.first_name,
        u.last_name,
        u.email,
        u.phone,
        NULLIF(LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))), N'') AS admin_name,
        a.salary,
        a.hire_date,
        a.hired_by_admin_id,
        CAST(CASE WHEN a.hired_by_admin_id IS NULL THEN 1 ELSE 0 END AS BIT) AS is_head_admin,
        NULLIF(LTRIM(RTRIM(CONCAT(h.first_name, N' ', h.last_name))), N'') AS hired_by_admin_name,
        u.created_at
    FROM dbo.[admin] a
    JOIN dbo.[user] u ON u.user_id = a.user_id
    LEFT JOIN dbo.[user] h ON h.user_id = a.hired_by_admin_id
    ORDER BY CASE WHEN a.hired_by_admin_id IS NULL THEN 0 ELSE 1 END,
             a.hire_date, u.user_id;
END;
GO

-- Purpose: List every administrator for the Admin Team screen.
-- Parameters: none.
-- Tables touched: [admin], [user].
-- Caller: Admin API (GET /api/admin/admins).
CREATE OR ALTER PROCEDURE dbo.sp_admin_list
    @requesting_admin_id INT
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id=@requesting_admin_id AND hired_by_admin_id IS NULL)
        THROW 51020, 'Only the head administrator can view the admin team.', 1;

    SELECT
        u.user_id,
        u.email,
        NULLIF(LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))), N'') AS admin_name,
        a.salary,
        a.hire_date,
        a.hired_by_admin_id,
        NULLIF(LTRIM(RTRIM(CONCAT(h.first_name, N' ', h.last_name))), N'') AS hired_by_admin_name,
        u.created_at
    FROM dbo.[admin] a
    JOIN dbo.[user] u ON u.user_id = a.user_id
    LEFT JOIN dbo.[user] h ON h.user_id = a.hired_by_admin_id
    ORDER BY CASE WHEN a.hired_by_admin_id IS NULL THEN 0 ELSE 1 END,
             a.hire_date, u.user_id;
END;
GO

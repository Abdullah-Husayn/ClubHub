










CREATE OR ALTER PROCEDURE dbo.sp_get_user_profile
    @user_id INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        u.user_id,
        u.user_name,
        u.first_name,
        u.last_name,
        u.email,
        u.phone,
        u.wallet_balance,
        u.user_type AS role,
        u.created_at,

        c.bio AS coach_bio,
        c.is_accepted AS coach_is_accepted,
        s.name AS coach_sport_name,

        a.salary AS admin_salary,
        a.hire_date AS admin_hire_date,
        a.hired_by_admin_id
    FROM dbo.[user] u
    LEFT JOIN dbo.[coach] c ON u.user_id = c.user_id
    LEFT JOIN dbo.sport s ON c.sport_id = s.sport_id
    LEFT JOIN dbo.[admin] a ON u.user_id = a.user_id
    WHERE u.user_id = @user_id;
END;
GO

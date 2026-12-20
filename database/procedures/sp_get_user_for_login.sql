








CREATE OR ALTER PROCEDURE dbo.sp_get_user_for_login
    @identifier VARCHAR(100)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        u.user_id,
        u.user_name,
        u.email,
        u.password_hash,
        u.first_name,
        u.last_name,
        u.phone,
        u.wallet_balance,
        u.user_type AS role,


        CASE
            WHEN u.user_type = 'coach' THEN
                CASE WHEN c.is_accepted = 1 THEN 'active' ELSE 'pending' END
            ELSE 'active'
        END AS status,
        c.is_accepted AS coach_is_accepted,
        a.salary AS admin_salary,
        a.hired_by_admin_id
    FROM dbo.[user] u
    LEFT JOIN dbo.[coach] c ON u.user_id = c.user_id
    LEFT JOIN dbo.[admin] a ON u.user_id = a.user_id
    WHERE LOWER(u.user_name) = LOWER(TRIM(@identifier))
       OR LOWER(u.email) = LOWER(TRIM(@identifier));
END;
GO

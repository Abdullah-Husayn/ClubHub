










CREATE OR ALTER PROCEDURE dbo.sp_accept_coach
    @coach_user_id INT,
    @admin_user_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;


    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_user_id)
    BEGIN
        THROW 50003, 'UNAUTHORIZED_ADMIN', 1;
    END


    IF NOT EXISTS (SELECT 1 FROM dbo.[coach] WHERE user_id = @coach_user_id)
    BEGIN
        THROW 50004, 'COACH_NOT_FOUND', 1;
    END


    UPDATE dbo.[coach]
    SET
        is_accepted = 1,
        accepted_by_admin_id = @admin_user_id,
        accepted_at = SYSUTCDATETIME()
    WHERE user_id = @coach_user_id;


    SELECT
        u.user_id,
        u.user_name,
        u.first_name,
        u.last_name,
        u.email,
        u.user_type AS role,
        'active' AS status,
        c.accepted_at,
        c.accepted_by_admin_id
    FROM dbo.[user] u
    JOIN dbo.[coach] c ON u.user_id = c.user_id
    WHERE u.user_id = @coach_user_id;
END;
GO

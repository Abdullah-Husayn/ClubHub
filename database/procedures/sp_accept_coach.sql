-- ============================================================================
-- Procedure: sp_accept_coach
-- Purpose: Allows an Admin to accept a registered coach, enabling them to log in.
-- Parameters:
--   @coach_user_id       INT (The user_id of the coach to accept)
--   @admin_user_id       INT (The user_id of the admin performing the action)
-- Output: Returns the updated coach profile.
-- Tables Touched: [coach], [admin], [user]
-- Caller: Admin Module (POST /api/admin/accept-coach)
-- ============================================================================

USE clubhub;
GO

CREATE OR ALTER PROCEDURE dbo.sp_accept_coach
    @coach_user_id INT,
    @admin_user_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    -- 1. Verify that @admin_user_id is indeed a valid Admin
    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_user_id)
    BEGIN
        THROW 50003, 'UNAUTHORIZED_ADMIN', 1;
    END

    -- 2. Verify that @coach_user_id exists and is a Coach
    IF NOT EXISTS (SELECT 1 FROM dbo.[coach] WHERE user_id = @coach_user_id)
    BEGIN
        THROW 50004, 'COACH_NOT_FOUND', 1;
    END

    -- 3. Update coach record to active/accepted
    UPDATE dbo.[coach]
    SET 
        is_accepted = 1,
        accepted_by_admin_id = @admin_user_id,
        accepted_at = SYSUTCDATETIME()
    WHERE user_id = @coach_user_id;

    -- 4. Return updated details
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

-- ============================================================================
-- Procedure: sp_get_user_for_login
-- Purpose: Retrieves user credentials and acceptance status by username or email.
-- Parameters:
--   @identifier VARCHAR(100) (User can log in using either email or username)
-- Output: Single row with user details, password_hash, user_type, and coach approval status.
-- Tables Touched: [user], [coach], [admin], [member]
-- Caller: Auth Module (POST /api/auth/login)
-- ============================================================================
-- revison done 
USE clubhub;
GO

CREATE OR ALTER PROCEDURE dbo.sp_get_user_for_login
    @identifier VARCHAR(100)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT z
        u.user_id,
        u.user_name,
        u.email,
        u.password_hash,
        u.first_name,
        u.last_name,
        u.phone,
        u.wallet_balance,
        u.user_type AS role,
        -- Coach status: pending if is_accepted=0, active if is_accepted=1
        -- For admin and member, status is always 'active'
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

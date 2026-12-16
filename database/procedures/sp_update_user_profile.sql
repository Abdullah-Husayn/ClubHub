-- Purpose: Update a user's name and phone; set username only once for an admin completing first login.
-- Parameters: user_id, first_name, last_name, phone, optional initial user_name.
-- Tables touched: user.
-- Caller: PUT /api/auth/me.
CREATE OR ALTER PROCEDURE dbo.sp_update_user_profile
    @user_id INT,
    @first_name NVARCHAR(50),
    @last_name NVARCHAR(50),
    @phone VARCHAR(25),
    @initial_user_name VARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF NULLIF(LTRIM(RTRIM(@first_name)), N'') IS NULL OR NULLIF(LTRIM(RTRIM(@last_name)), N'') IS NULL OR NULLIF(LTRIM(RTRIM(@phone)), '') IS NULL
        THROW 55401, 'INVALID_PROFILE', 1;

    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE user_id = @user_id AND user_name IS NULL)
    BEGIN
        IF NULLIF(LTRIM(RTRIM(@initial_user_name)), '') IS NULL
            THROW 55402, 'USERNAME_REQUIRED', 1;
        IF EXISTS (SELECT 1 FROM dbo.[user] WHERE user_name = LTRIM(RTRIM(@initial_user_name)))
            THROW 55403, 'USERNAME_TAKEN', 1;
        UPDATE dbo.[user] SET user_name = LTRIM(RTRIM(@initial_user_name)) WHERE user_id = @user_id AND user_name IS NULL;
    END;

    UPDATE dbo.[user]
    SET first_name = LTRIM(RTRIM(@first_name)), last_name = LTRIM(RTRIM(@last_name)), phone = LTRIM(RTRIM(@phone))
    WHERE user_id = @user_id;
    IF @@ROWCOUNT = 0 THROW 55404, 'USER_NOT_FOUND', 1;

    SELECT u.user_id, u.user_name, u.first_name, u.last_name, u.email, u.phone, u.user_type AS role, a.hired_by_admin_id
    FROM dbo.[user] u
    LEFT JOIN dbo.[admin] a ON a.user_id = u.user_id
    WHERE u.user_id = @user_id;
END;
GO

-- Purpose: Return a password hash to backend auth code for current-password verification.
-- Parameters: user_id.
-- Tables touched: user.
-- Caller: POST /api/auth/change-password.
CREATE OR ALTER PROCEDURE dbo.sp_get_user_password_hash @user_id INT AS
BEGIN
    SET NOCOUNT ON;
    SELECT password_hash FROM dbo.[user] WHERE user_id = @user_id;
END;
GO

-- Purpose: Replace a user's password hash after backend verification of the current password.
-- Parameters: user_id, bcrypt password_hash.
-- Tables touched: user.
-- Caller: POST /api/auth/change-password.
CREATE OR ALTER PROCEDURE dbo.sp_set_user_password @user_id INT, @password_hash VARCHAR(255) AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.[user] SET password_hash = @password_hash WHERE user_id = @user_id;
    IF @@ROWCOUNT = 0 THROW 55404, 'USER_NOT_FOUND', 1;
END;
GO

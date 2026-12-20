-- Edit the profile and salary of an added administrator.
-- Only the head administrator may edit another non-head administrator.
CREATE OR ALTER PROCEDURE dbo.sp_edit_admin
    @requesting_admin_id INT,
    @target_admin_id INT,
    @user_name VARCHAR(50),
    @password_hash VARCHAR(255),
    @first_name NVARCHAR(50),
    @last_name NVARCHAR(50),
    @email VARCHAR(100),
    @phone VARCHAR(25) = NULL,
    @salary DECIMAL(10,2)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (
        SELECT 1 FROM dbo.[admin]
        WHERE user_id = @requesting_admin_id AND hired_by_admin_id IS NULL
    )
        THROW 51031, 'UNAUTHORIZED_HEAD_ADMIN', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @target_admin_id)
        THROW 51032, 'ADMIN_NOT_FOUND', 1;

    IF @target_admin_id = @requesting_admin_id
       OR EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @target_admin_id AND hired_by_admin_id IS NULL)
        THROW 51033, 'CANNOT_EDIT_HEAD_ADMIN', 1;

    SET @first_name = NULLIF(LTRIM(RTRIM(@first_name)), N'');
    SET @last_name = NULLIF(LTRIM(RTRIM(@last_name)), N'');
    SET @user_name = NULLIF(LTRIM(RTRIM(@user_name)), '');
    SET @email = LOWER(LTRIM(RTRIM(@email)));
    SET @phone = NULLIF(LTRIM(RTRIM(@phone)), '');

    IF @first_name IS NULL OR @last_name IS NULL OR @email IS NULL
        THROW 51034, 'INVALID_ADMIN_PROFILE', 1;
    IF @user_name IS NULL OR LEN(@user_name) NOT BETWEEN 3 AND 50
       OR @user_name LIKE '%[^A-Za-z0-9_]%' COLLATE Latin1_General_BIN
        THROW 51037, 'INVALID_USERNAME', 1;
    IF @salary < 0 OR @salary > 99999999.99
        THROW 51035, 'INVALID_SALARY', 1;
    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE email = @email AND user_id <> @target_admin_id)
        THROW 51036, 'EMAIL_TAKEN', 1;
    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE user_name = @user_name AND user_id <> @target_admin_id)
        THROW 51038, 'USERNAME_TAKEN', 1;

    UPDATE dbo.[user]
    SET first_name = @first_name,
        last_name = @last_name,
        user_name = @user_name,
        email = @email,
        phone = @phone,
        password_hash = COALESCE(NULLIF(@password_hash, ''), password_hash)
    WHERE user_id = @target_admin_id;

    UPDATE dbo.[admin]
    SET salary = @salary
    WHERE user_id = @target_admin_id;

    SELECT u.user_id, u.user_name, u.first_name, u.last_name, u.email, u.phone,
           a.salary, a.hire_date, a.hired_by_admin_id
    FROM dbo.[admin] a
    JOIN dbo.[user] u ON u.user_id = a.user_id
    WHERE a.user_id = @target_admin_id;
END;
GO

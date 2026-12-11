-- ============================================================================
-- Procedure: sp_create_admin
-- Purpose: Allows an existing Admin to create a new Admin account through the app.
-- Parameters:
--   @creator_admin_id  INT (The admin performing this action)
--   @user_name         VARCHAR(50) (NULL until the admin's first login)
--   @password_hash     VARCHAR(255)
--   @first_name        NVARCHAR(50) (NULL until the admin's first login)
--   @last_name         NVARCHAR(50) (NULL until the admin's first login)
--   @email             VARCHAR(100)
--   @phone             VARCHAR(25) (NULL until the admin's first login)
--   @salary            DECIMAL(10,2) = 0.00
-- Output: Returns the newly created Admin profile.
-- Tables Touched: [user], [admin]
-- Caller: Admin Module (POST /api/admin/create-admin)
-- ============================================================================

CREATE OR ALTER PROCEDURE dbo.sp_create_admin
    @creator_admin_id  INT,
    @user_name         VARCHAR(50) = NULL,
    @password_hash     VARCHAR(255),
    @first_name        NVARCHAR(50) = NULL,
    @last_name         NVARCHAR(50) = NULL,
    @email             VARCHAR(100),
    @phone             VARCHAR(25) = NULL,
    @salary            DECIMAL(10,2) = 0.00
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    -- Only the original head administrator can create additional admins.
    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @creator_admin_id AND hired_by_admin_id IS NULL)
    BEGIN
        THROW 50003, 'UNAUTHORIZED_HEAD_ADMIN', 1;
    END

    -- 2. Check uniqueness
    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE user_name = @user_name)
    BEGIN
        THROW 50001, 'USERNAME_TAKEN', 1;
    END

    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE email = @email)
    BEGIN
        THROW 50002, 'EMAIL_TAKEN', 1;
    END

    -- 3. Atomic insert into [user] and [admin]
    BEGIN TRANSACTION;
    BEGIN TRY
        INSERT INTO dbo.[user] (
            user_name,
            password_hash,
            first_name,
            last_name,
            email,
            phone,
            wallet_balance,
            user_type
        )
        VALUES (
            @user_name,
            @password_hash,
            @first_name,
            @last_name,
            @email,
            @phone,
            0.00,
            'admin'
        );

        DECLARE @new_user_id INT = SCOPE_IDENTITY();

        -- Insert into [admin] with hired_by_admin_id pointing to the creator
        INSERT INTO dbo.[admin] (
            user_id,
            hire_date,
            salary,
            hired_by_admin_id
        )
        VALUES (
            @new_user_id,
            CAST(GETUTCDATE() AS DATE),
            @salary,
            @creator_admin_id
        );

        COMMIT TRANSACTION;

        SELECT 
            u.user_id,
            u.user_name,
            u.first_name,
            u.last_name,
            u.email,
            u.phone,
            u.user_type AS role,
            'active' AS status,
            a.salary,
            a.hire_date,
            a.hired_by_admin_id
        FROM dbo.[user] u
        JOIN dbo.[admin] a ON u.user_id = a.user_id
        WHERE u.user_id = @new_user_id;

    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

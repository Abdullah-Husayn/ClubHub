-- ============================================================================
-- Procedure: sp_register_member
-- Purpose: Atomically registers a new member by inserting into [user] and [member].
-- Parameters:
--   @user_name       VARCHAR(50)
--   @password_hash   VARCHAR(255)
--   @first_name      NVARCHAR(50)
--   @last_name       NVARCHAR(50)
--   @email           VARCHAR(100)
--   @phone           VARCHAR(25)
--   @gender          VARCHAR(10) (optional)
--   @date_of_birth   DATE (optional)
-- Output: Returns the newly created user_id.
-- Tables Touched: [user], [member]
-- Caller: Auth Module (POST /api/auth/register with role='member')
-- ============================================================================

USE clubhub;
GO

CREATE OR ALTER PROCEDURE dbo.sp_register_member
    @user_name      VARCHAR(50),
    @password_hash  VARCHAR(255),
    @first_name     NVARCHAR(50),
    @last_name      NVARCHAR(50),
    @email          VARCHAR(100),
    @phone          VARCHAR(25),
    @gender         VARCHAR(10) = NULL,
    @date_of_birth  DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON; -- Automatically rollback on runtime error

    -- 1. Check uniqueness of username and email before attempting insert
    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE user_name = @user_name)
    BEGIN
        THROW 50001, 'USERNAME_TAKEN', 1;
    END

    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE email = @email)
    BEGIN
        THROW 50002, 'EMAIL_TAKEN', 1;
    END

    -- 2. Use a Transaction to ensure atomicity across [user] and [member]
    BEGIN TRANSACTION;
    BEGIN TRY
        -- Insert into the superclass table [user]
        INSERT INTO dbo.[user] (
            user_name,
            password_hash,
            first_name,
            last_name,
            email,
            phone,
            gender,
            date_of_birth,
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
            @gender,
            @date_of_birth,
            0.00,
            'member'
        );

        DECLARE @new_user_id INT = SCOPE_IDENTITY();

        -- Insert into the subclass table [member]
        INSERT INTO dbo.[member] (user_id)
        VALUES (@new_user_id);

        COMMIT TRANSACTION;

        -- Return newly created user details
        SELECT 
            u.user_id,
            u.user_name,
            u.first_name,
            u.last_name,
            u.email,
            u.phone,
            u.user_type AS role,
            'active' AS status
        FROM dbo.[user] u
        WHERE u.user_id = @new_user_id;

    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

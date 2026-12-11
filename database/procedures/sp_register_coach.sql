-- ============================================================================
-- Procedure: sp_register_coach
-- Purpose: Atomically registers a coach with status 'pending' (is_accepted = 0).
-- Parameters:
--   @user_name       VARCHAR(50)
--   @password_hash   VARCHAR(255)
--   @first_name      NVARCHAR(50)
--   @last_name       NVARCHAR(50)
--   @email           VARCHAR(100)
--   @phone           VARCHAR(25)
--   @sport_name      NVARCHAR(50) (e.g. 'football', 'tennis')
--   @bio             NVARCHAR(500) (optional)
-- Output: Returns the newly created coach user details.
-- Tables Touched: [user], [coach], [sport]
-- Caller: Auth Module (POST /api/auth/register with role='coach')
-- ============================================================================

USE clubhub;
GO

CREATE OR ALTER PROCEDURE dbo.sp_register_coach
    @user_name      VARCHAR(50),
    @password_hash  VARCHAR(255),
    @first_name     NVARCHAR(50),
    @last_name      NVARCHAR(50),
    @email          VARCHAR(100),
    @phone          VARCHAR(25),
    @sport_name     NVARCHAR(50) = NULL,
    @bio            NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    -- 1. Check uniqueness
    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE user_name = @user_name)
    BEGIN
        THROW 50001, 'USERNAME_TAKEN', 1;
    END

    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE email = @email)
    BEGIN
        THROW 50002, 'EMAIL_TAKEN', 1;
    END

    -- 2. Lookup sport_id if sport_name is provided
    DECLARE @resolved_sport_id INT = NULL;
    IF @sport_name IS NOT NULL AND LEN(TRIM(@sport_name)) > 0
    BEGIN
        SELECT @resolved_sport_id = sport_id 
        FROM dbo.sport 
        WHERE LOWER(name) = LOWER(TRIM(@sport_name));
    END

    -- 3. Atomic insert into [user] and [coach]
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
            'coach'
        );

        DECLARE @new_user_id INT = SCOPE_IDENTITY();

        -- Insert into [coach] with is_accepted = 0 (Pending admin acceptance)
        INSERT INTO dbo.[coach] (
            user_id,
            bio,
            sport_id,
            is_accepted,
            accepted_by_admin_id,
            accepted_at
        )
        VALUES (
            @new_user_id,
            @bio,
            @resolved_sport_id,
            0, -- Pending approval
            NULL,
            NULL
        );

        DECLARE @notification_id INT;
        INSERT dbo.notification(message, type)
        VALUES (N'A new coach account is waiting for approval.', 'coach_approval');
        SET @notification_id = SCOPE_IDENTITY();
        INSERT dbo.user_notification(notification_id, user_id)
        SELECT @notification_id, user_id FROM dbo.[admin];

        COMMIT TRANSACTION;

        SELECT 
            u.user_id,
            u.user_name,
            u.first_name,
            u.last_name,
            u.email,
            u.phone,
            u.user_type AS role,
            'pending' AS status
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

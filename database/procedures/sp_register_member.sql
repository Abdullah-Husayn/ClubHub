














CREATE OR ALTER PROCEDURE dbo.sp_register_member
    @user_name      VARCHAR(50),
    @password_hash  VARCHAR(255),
    @first_name     NVARCHAR(50),
    @last_name      NVARCHAR(50),
    @email          VARCHAR(100),
    @phone          VARCHAR(25)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;


    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE user_name = @user_name)
    BEGIN
        THROW 50001, 'USERNAME_TAKEN', 1;
    END

    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE email = @email)
    BEGIN
        THROW 50002, 'EMAIL_TAKEN', 1;
    END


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
            'member'
        );

        DECLARE @new_user_id INT = SCOPE_IDENTITY();


        INSERT INTO dbo.[member] (user_id)
        VALUES (@new_user_id);

        COMMIT TRANSACTION;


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

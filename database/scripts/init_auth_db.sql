-- ============================================================================
-- Script: init_auth_db.sql
-- Description: Master script to initialize the authentication database,
--              all 5 stored procedures, and initial seed data in one run.
-- Usage: Run this script in SQL Server Management Studio (SSMS) or via sqlcmd.
-- ============================================================================

-- Step 1: Create Database
IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = 'clubhub')
BEGIN
    CREATE DATABASE clubhub;
    PRINT 'Database clubhub created.';
END
GO

USE clubhub;
GO

-- Step 2: Tables
PRINT 'Creating tables...';
GO

IF OBJECT_ID('dbo.sport', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.sport (
        sport_id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(50) NOT NULL UNIQUE
    );
END
GO

IF OBJECT_ID('dbo.[user]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[user] (
        user_id INT IDENTITY(1,1) PRIMARY KEY,
        user_name VARCHAR(50) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        first_name NVARCHAR(50) NOT NULL,
        last_name NVARCHAR(50) NOT NULL,
        email VARCHAR(100) NOT NULL UNIQUE,
        phone VARCHAR(25) NOT NULL,
        gender VARCHAR(10) NULL CHECK (gender IN ('Male', 'Female', 'Other')),
        date_of_birth DATE NULL,
        wallet_balance DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        user_type VARCHAR(10) NOT NULL CHECK (user_type IN ('admin', 'coach', 'member')),
        created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

IF OBJECT_ID('dbo.[admin]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[admin] (
        user_id INT PRIMARY KEY,
        hire_date DATE NOT NULL DEFAULT CAST(GETUTCDATE() AS DATE),
        salary DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        hired_by_admin_id INT NULL,
        CONSTRAINT FK_Admin_User FOREIGN KEY (user_id) 
            REFERENCES dbo.[user](user_id) ON DELETE CASCADE,
        CONSTRAINT FK_Admin_HiredBy FOREIGN KEY (hired_by_admin_id) 
            REFERENCES dbo.[admin](user_id)
    );
END
GO

IF OBJECT_ID('dbo.[coach]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[coach] (
        user_id INT PRIMARY KEY,
        bio NVARCHAR(500) NULL,
        sport_id INT NULL,
        is_accepted BIT NOT NULL DEFAULT 0,
        accepted_by_admin_id INT NULL,
        accepted_at DATETIME2 NULL,
        CONSTRAINT FK_Coach_User FOREIGN KEY (user_id) 
            REFERENCES dbo.[user](user_id) ON DELETE CASCADE,
        CONSTRAINT FK_Coach_Sport FOREIGN KEY (sport_id) 
            REFERENCES dbo.sport(sport_id) ON DELETE SET NULL,
        CONSTRAINT FK_Coach_AcceptedBy FOREIGN KEY (accepted_by_admin_id) 
            REFERENCES dbo.[admin](user_id)
    );
END
GO

IF OBJECT_ID('dbo.[member]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[member] (
        user_id INT PRIMARY KEY,
        CONSTRAINT FK_Member_User FOREIGN KEY (user_id) 
            REFERENCES dbo.[user](user_id) ON DELETE CASCADE
    );
END
GO

-- Step 3: Stored Procedures
PRINT 'Creating stored procedures...';
GO

-- 1. sp_register_member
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
            user_name, password_hash, first_name, last_name, email,
            phone, gender, date_of_birth, wallet_balance, user_type
        )
        VALUES (
            @user_name, @password_hash, @first_name, @last_name, @email,
            @phone, @gender, @date_of_birth, 0.00, 'member'
        );

        DECLARE @new_user_id INT = SCOPE_IDENTITY();

        INSERT INTO dbo.[member] (user_id)
        VALUES (@new_user_id);

        COMMIT TRANSACTION;

        SELECT 
            u.user_id, u.user_name, u.first_name, u.last_name, u.email,
            u.phone, u.user_type AS role, 'active' AS status
        FROM dbo.[user] u
        WHERE u.user_id = @new_user_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 2. sp_register_coach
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

    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE user_name = @user_name)
    BEGIN
        THROW 50001, 'USERNAME_TAKEN', 1;
    END

    IF EXISTS (SELECT 1 FROM dbo.[user] WHERE email = @email)
    BEGIN
        THROW 50002, 'EMAIL_TAKEN', 1;
    END

    DECLARE @resolved_sport_id INT = NULL;
    IF @sport_name IS NOT NULL AND LEN(TRIM(@sport_name)) > 0
    BEGIN
        SELECT @resolved_sport_id = sport_id 
        FROM dbo.sport 
        WHERE LOWER(name) = LOWER(TRIM(@sport_name));
    END

    BEGIN TRANSACTION;
    BEGIN TRY
        INSERT INTO dbo.[user] (
            user_name, password_hash, first_name, last_name, email,
            phone, wallet_balance, user_type
        )
        VALUES (
            @user_name, @password_hash, @first_name, @last_name, @email,
            @phone, 0.00, 'coach'
        );

        DECLARE @new_user_id INT = SCOPE_IDENTITY();

        INSERT INTO dbo.[coach] (
            user_id, bio, sport_id, is_accepted, accepted_by_admin_id, accepted_at
        )
        VALUES (
            @new_user_id, @bio, @resolved_sport_id, 0, NULL, NULL
        );

        COMMIT TRANSACTION;

        SELECT 
            u.user_id, u.user_name, u.first_name, u.last_name, u.email,
            u.phone, u.user_type AS role, 'pending' AS status
        FROM dbo.[user] u
        WHERE u.user_id = @new_user_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 3. sp_get_user_for_login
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

-- 4. sp_accept_coach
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
        u.user_id, u.user_name, u.first_name, u.last_name, u.email,
        u.user_type AS role, 'active' AS status,
        c.accepted_at, c.accepted_by_admin_id
    FROM dbo.[user] u
    JOIN dbo.[coach] c ON u.user_id = c.user_id
    WHERE u.user_id = @coach_user_id;
END;
GO

-- 5. sp_create_admin
CREATE OR ALTER PROCEDURE dbo.sp_create_admin
    @creator_admin_id  INT,
    @user_name         VARCHAR(50),
    @password_hash     VARCHAR(255),
    @first_name        NVARCHAR(50),
    @last_name         NVARCHAR(50),
    @email             VARCHAR(100),
    @phone             VARCHAR(25),
    @salary            DECIMAL(10,2) = 0.00
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @creator_admin_id)
    BEGIN
        THROW 50003, 'UNAUTHORIZED_ADMIN', 1;
    END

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
            user_name, password_hash, first_name, last_name, email,
            phone, wallet_balance, user_type
        )
        VALUES (
            @user_name, @password_hash, @first_name, @last_name, @email,
            @phone, 0.00, 'admin'
        );

        DECLARE @new_user_id INT = SCOPE_IDENTITY();

        INSERT INTO dbo.[admin] (user_id, hire_date, salary, hired_by_admin_id)
        VALUES (@new_user_id, CAST(GETUTCDATE() AS DATE), @salary, @creator_admin_id);

        COMMIT TRANSACTION;

        SELECT 
            u.user_id, u.user_name, u.first_name, u.last_name, u.email,
            u.phone, u.user_type AS role, 'active' AS status,
            a.salary, a.hire_date, a.hired_by_admin_id
        FROM dbo.[user] u
        JOIN dbo.[admin] a ON u.user_id = a.user_id
        WHERE u.user_id = @new_user_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- Step 4: Seed Initial Data
PRINT 'Seeding initial data...';
GO

MERGE INTO dbo.sport AS target
USING (VALUES 
    (N'Football'), (N'Basketball'), (N'Tennis'), (N'Padel'),
    (N'Volleyball'), (N'Badminton'), (N'Squash'), (N'Futsal')
) AS source (name)
ON target.name = source.name
WHEN NOT MATCHED THEN
    INSERT (name) VALUES (source.name);
GO

IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE user_name = 'headadmin' OR email = 'admin@clubhub.com')
BEGIN
    BEGIN TRANSACTION;
    INSERT INTO dbo.[user] (
        user_name, password_hash, first_name, last_name, email,
        phone, gender, wallet_balance, user_type
    )
    VALUES (
        'headadmin',
        '$2b$10$oUlZL.dXFhWfFEXlBRyi5ewAcNZINltfDofK/S/Vb6q03eZBGyWde', -- Admin@2026
        N'Club', N'Admin', 'admin@clubhub.com', '+201000000001', 'Male', 0.00, 'admin'
    );

    DECLARE @head_admin_id INT = SCOPE_IDENTITY();

    INSERT INTO dbo.[admin] (user_id, hire_date, salary, hired_by_admin_id)
    VALUES (@head_admin_id, CAST(GETUTCDATE() AS DATE), 15000.00, NULL);
    COMMIT TRANSACTION;
    PRINT 'Head Admin seeded: admin@clubhub.com / Admin@2026';
END
GO

PRINT 'Database initialization completed successfully.';
GO

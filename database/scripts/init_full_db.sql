-- ============================================================================
-- Script: init_full_db.sql
-- Description: Master script to initialize the COMPLETE ClubHub database schema,
--              all stored procedures, and full seed data.
-- Database: Microsoft SQL Server 2022/2025 (T-SQL)
-- Course: Introduction to Database Systems - Cairo University
-- ============================================================================

-- ============================================================================
-- PART 1: CORE TABLES
-- ============================================================================

-- 1. [sport]
IF OBJECT_ID('dbo.sport', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.sport (
        sport_id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(50) NOT NULL UNIQUE
    );
END
GO

-- 2. [user]
IF OBJECT_ID('dbo.[user]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[user] (
        user_id INT IDENTITY(1,1) PRIMARY KEY,
        user_name VARCHAR(50) NULL,
        password_hash VARCHAR(255) NOT NULL,
        first_name NVARCHAR(50) NULL,
        last_name NVARCHAR(50) NULL,
        email VARCHAR(100) NOT NULL UNIQUE,
        phone VARCHAR(25) NULL,
        wallet_balance DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        user_type VARCHAR(10) NOT NULL CHECK (user_type IN ('admin', 'coach', 'member')),
        created_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

-- 3. [admin]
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

-- 4. [coach]
IF OBJECT_ID('dbo.[coach]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[coach] (
        user_id INT PRIMARY KEY,
        bio NVARCHAR(MAX) NULL,
        sport_id INT NULL,
        is_accepted BIT NOT NULL DEFAULT 0,
        accepted_by_admin_id INT NULL,
        accepted_at DATETIME2(0) NULL,
        CONSTRAINT FK_Coach_User FOREIGN KEY (user_id) 
            REFERENCES dbo.[user](user_id) ON DELETE CASCADE,
        CONSTRAINT FK_Coach_Sport FOREIGN KEY (sport_id) 
            REFERENCES dbo.sport(sport_id) ON DELETE SET NULL,
        CONSTRAINT FK_Coach_AcceptedBy FOREIGN KEY (accepted_by_admin_id) 
            REFERENCES dbo.[admin](user_id)
    );
END
GO

-- 5. [member]
IF OBJECT_ID('dbo.[member]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[member] (
        user_id INT PRIMARY KEY,
        CONSTRAINT FK_Member_User FOREIGN KEY (user_id) 
            REFERENCES dbo.[user](user_id) ON DELETE CASCADE
    );
END
GO

-- 6. [referee]
IF OBJECT_ID('dbo.[referee]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[referee] (
        referee_id INT IDENTITY(1,1) PRIMARY KEY,
        first_name NVARCHAR(50) NOT NULL,
        last_name NVARCHAR(50) NOT NULL,
        phone VARCHAR(25) NOT NULL,
        salary DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        is_available BIT NOT NULL DEFAULT 1,
        sport_id INT NOT NULL,
        CONSTRAINT FK_Referee_Sport FOREIGN KEY (sport_id) 
            REFERENCES dbo.sport(sport_id)
    );
END
GO

-- 7. [court]
IF OBJECT_ID('dbo.[court]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[court] (
        court_id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(100) NOT NULL,
        sport_id INT NOT NULL,
        price_per_hour DECIMAL(10,2) NOT NULL CHECK (price_per_hour >= 0),
        status VARCHAR(20) NOT NULL DEFAULT 'available' 
            CHECK (status IN ('available', 'maintenance', 'closed')),
        CONSTRAINT FK_Court_Sport FOREIGN KEY (sport_id) 
            REFERENCES dbo.sport(sport_id)
    );
END
GO

-- 8. [court_maintenance]
IF OBJECT_ID('dbo.[court_maintenance]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[court_maintenance] (
        maintenance_id INT IDENTITY(1,1) PRIMARY KEY,
        court_id INT NOT NULL,
        admin_id INT NOT NULL,
        start_date DATETIME2(0) NOT NULL,
        end_date DATETIME2(0) NOT NULL,
        reason NVARCHAR(255) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'scheduled'
            CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
        scheduled_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_Maintenance_Court FOREIGN KEY (court_id) 
            REFERENCES dbo.[court](court_id) ON DELETE CASCADE,
        CONSTRAINT FK_Maintenance_Admin FOREIGN KEY (admin_id) 
            REFERENCES dbo.[admin](user_id),
        CONSTRAINT CK_Maintenance_Dates CHECK (end_date > start_date)
    );
END
GO

-- 9. [membership_plan]
IF OBJECT_ID('dbo.[membership_plan]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[membership_plan] (
        plan_id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(100) NOT NULL UNIQUE,
        price DECIMAL(10,2) NOT NULL CHECK (price >= 0),
        duration_months INT NOT NULL CHECK (duration_months > 0),
        discount_percentage DECIMAL(5,2) NOT NULL 
            CHECK (discount_percentage >= 0 AND discount_percentage <= 100)
    );
END
GO

-- 10. [member_membership] (Relationship: Subscribe In)
IF OBJECT_ID('dbo.[member_membership]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[member_membership] (
        subscription_id INT IDENTITY(1,1) PRIMARY KEY,
        member_id INT NOT NULL,
        plan_id INT NOT NULL,
        start_date DATE NOT NULL DEFAULT CAST(GETUTCDATE() AS DATE),
        end_date DATE NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'active'
            CHECK (status IN ('active', 'expired', 'cancelled')),
        CONSTRAINT FK_Sub_Member FOREIGN KEY (member_id) 
            REFERENCES dbo.[member](user_id) ON DELETE CASCADE,
        CONSTRAINT FK_Sub_Plan FOREIGN KEY (plan_id) 
            REFERENCES dbo.[membership_plan](plan_id),
        CONSTRAINT CK_Subscription_Dates CHECK (end_date >= start_date)
    );
END
GO

-- 11. [booking]
IF OBJECT_ID('dbo.[booking]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[booking] (
        booking_id INT IDENTITY(1,1) PRIMARY KEY,
        member_id INT NOT NULL,
        court_id INT NOT NULL,
        play_date DATE NOT NULL,
        start_time TIME(0) NOT NULL,
        duration INT NOT NULL CHECK (duration > 0),
        end_time TIME(0) NOT NULL,
        base_price DECIMAL(10,2) NOT NULL CHECK (base_price >= 0),
        discount_applied DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (discount_applied >= 0),
        final_price DECIMAL(10,2) NOT NULL CHECK (final_price >= 0),
        status VARCHAR(20) NOT NULL DEFAULT 'confirmed'
            CHECK (status IN ('confirmed', 'cancelled', 'completed')),
        booked_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_Booking_Member FOREIGN KEY (member_id) 
            REFERENCES dbo.[member](user_id),
        CONSTRAINT FK_Booking_Court FOREIGN KEY (court_id) 
            REFERENCES dbo.[court](court_id)
    );
END
GO

IF OBJECT_ID('dbo.booking_cancellation', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.booking_cancellation (
        booking_id INT NOT NULL PRIMARY KEY,
        cancelled_at DATETIME2(0) NOT NULL,
        CONSTRAINT FK_BookingCancellation_Booking FOREIGN KEY (booking_id)
            REFERENCES dbo.[booking](booking_id) ON DELETE CASCADE
    );
END
GO

IF COL_LENGTH('dbo.booking', 'cancelled_at') IS NOT NULL
BEGIN
    EXEC sys.sp_executesql N'
        IF EXISTS (
            SELECT 1
            FROM dbo.[booking]
            WHERE status = ''cancelled'' AND cancelled_at IS NULL
        )
        BEGIN
            ;THROW 51030, ''CANCELLED_BOOKING_MISSING_TIMESTAMP'', 1;
        END;

        INSERT INTO dbo.booking_cancellation (booking_id, cancelled_at)
        SELECT b.booking_id, b.cancelled_at
        FROM dbo.[booking] b
        WHERE b.status = ''cancelled''
          AND NOT EXISTS (
              SELECT 1
              FROM dbo.booking_cancellation bc
              WHERE bc.booking_id = b.booking_id
          );

        ALTER TABLE dbo.[booking] DROP COLUMN cancelled_at;
    ';
END
GO

-- 12. [training_program]
IF OBJECT_ID('dbo.[training_program]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[training_program] (
        program_id INT IDENTITY(1,1) PRIMARY KEY,
        coach_id INT NOT NULL,
        title NVARCHAR(150) NOT NULL,
        price DECIMAL(10,2) NOT NULL CHECK (price >= 0),
        capacity INT NOT NULL CHECK (capacity > 0),
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'active'
            CHECK (status IN ('active', 'completed', 'cancelled')),
        CONSTRAINT FK_Program_Coach FOREIGN KEY (coach_id) 
            REFERENCES dbo.[coach](user_id),
        CONSTRAINT UQ_TrainingProgram_Coach_Title UNIQUE (coach_id, title),
        CONSTRAINT CK_Program_Dates CHECK (end_date >= start_date)
    );
END
GO

IF OBJECT_ID('dbo.program_cancellation', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.program_cancellation (
        program_id INT NOT NULL PRIMARY KEY,
        cancelled_at DATETIME2(0) NOT NULL,
        CONSTRAINT FK_ProgramCancellation_Program FOREIGN KEY (program_id)
            REFERENCES dbo.training_program(program_id) ON DELETE CASCADE
    );
END
GO

-- 13. [training_session] (Weak Entity identified by program_id)
IF OBJECT_ID('dbo.[training_session]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[training_session] (
        program_id INT NOT NULL,
        session_number INT NOT NULL,
        court_id INT NOT NULL,
        session_date DATE NOT NULL,
        start_time TIME(0) NOT NULL,
        end_time TIME(0) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'scheduled'
            CHECK (status IN ('scheduled', 'completed', 'cancelled', 'rescheduled')),
        CONSTRAINT PK_TrainingSession PRIMARY KEY (program_id, session_number),
        CONSTRAINT FK_Session_Program FOREIGN KEY (program_id) 
            REFERENCES dbo.[training_program](program_id) ON DELETE CASCADE,
        CONSTRAINT FK_Session_Court FOREIGN KEY (court_id) 
            REFERENCES dbo.[court](court_id)
    );
END
GO

-- 14. [program_enrollment] (Relationship: Enroll In)
IF OBJECT_ID('dbo.[program_enrollment]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[program_enrollment] (
        enrollment_id INT IDENTITY(1,1) PRIMARY KEY,
        program_id INT NOT NULL,
        member_id INT NOT NULL,
        enrollment_date DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        amount_paid DECIMAL(10,2) NOT NULL CHECK (amount_paid >= 0),
        CONSTRAINT FK_Enrollment_Program FOREIGN KEY (program_id) 
            REFERENCES dbo.[training_program](program_id) ON DELETE CASCADE,
        CONSTRAINT FK_Enrollment_Member FOREIGN KEY (member_id) 
            REFERENCES dbo.[member](user_id),
        CONSTRAINT UQ_Program_Member_Enrollment UNIQUE (program_id, member_id)
    );
END
GO

-- 15. [coach_rating] (Relationship: Rates)
IF OBJECT_ID('dbo.[coach_rating]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[coach_rating] (
        member_id INT NOT NULL,
        coach_id INT NOT NULL,
        score INT NOT NULL CHECK (score >= 1 AND score <= 5),
        comment NVARCHAR(500) NULL,
        created_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_coach_rating PRIMARY KEY (member_id, coach_id),
        CONSTRAINT FK_Rating_Member FOREIGN KEY (member_id) 
            REFERENCES dbo.[member](user_id),
        CONSTRAINT FK_Rating_Coach FOREIGN KEY (coach_id) 
            REFERENCES dbo.[coach](user_id)
    );
END
GO

-- 16. [team]
IF OBJECT_ID('dbo.[team]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[team] (
        team_id INT IDENTITY(1,1) PRIMARY KEY,
        tournament_id INT NOT NULL,
        name NVARCHAR(100) NOT NULL,
        head_member_id INT NOT NULL,
        amount_paid DECIMAL(10,2) NOT NULL DEFAULT 0.00 CONSTRAINT CK_Team_AmountPaid CHECK (amount_paid >= 0),
        created_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        registered_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT UQ_Team_Tournament_Name UNIQUE (tournament_id, name),
        CONSTRAINT FK_Team_HeadMember FOREIGN KEY (head_member_id) REFERENCES dbo.[member](user_id)
    );
END
GO

-- 17. [team_member] (Relationship: Consists Of)
IF OBJECT_ID('dbo.[team_member]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[team_member] (
        team_id INT NOT NULL,
        member_id INT NOT NULL,
        joined_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_TeamMember PRIMARY KEY (team_id, member_id),
        CONSTRAINT FK_TM_Team FOREIGN KEY (team_id) 
            REFERENCES dbo.[team](team_id) ON DELETE CASCADE,
        CONSTRAINT FK_TM_Member FOREIGN KEY (member_id) 
            REFERENCES dbo.[member](user_id) ON DELETE CASCADE
    );
END
GO

-- 18. [tournament]
IF OBJECT_ID('dbo.[tournament]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[tournament] (
        tournament_id INT IDENTITY(1,1) PRIMARY KEY,
        sport_id INT NOT NULL,
        name NVARCHAR(150) NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        entry_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (entry_fee >= 0),
        max_teams INT NOT NULL CHECK (max_teams >= 2),
        prize DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (prize >= 0),
        winner_team_id INT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'upcoming'
            CHECK (status IN ('upcoming', 'in_progress', 'completed', 'cancelled')),
        CONSTRAINT FK_Tournament_Sport FOREIGN KEY (sport_id) 
            REFERENCES dbo.sport(sport_id),
        CONSTRAINT CK_Tournament_Dates CHECK (end_date >= start_date)
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_Team_Tournament')
    ALTER TABLE dbo.[team] ADD CONSTRAINT FK_Team_Tournament
        FOREIGN KEY (tournament_id) REFERENCES dbo.[tournament](tournament_id) ON DELETE CASCADE;
GO

-- 20. [match]
IF OBJECT_ID('dbo.[match]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[match] (
        match_id INT IDENTITY(1,1) PRIMARY KEY,
        tournament_id INT NOT NULL,
        court_id INT NOT NULL,
        referee_id INT NOT NULL,
        team1_id INT NOT NULL,
        team2_id INT NOT NULL,
        winner_team_id INT NULL,
        round NVARCHAR(50) NOT NULL,
        match_date DATE NOT NULL,
        start_time TIME(0) NOT NULL,
        end_time TIME(0) NOT NULL,
        result NVARCHAR(100) NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'scheduled'
            CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
        CONSTRAINT FK_Match_Tournament FOREIGN KEY (tournament_id) 
            REFERENCES dbo.[tournament](tournament_id) ON DELETE CASCADE,
        CONSTRAINT FK_Match_Court FOREIGN KEY (court_id) 
            REFERENCES dbo.[court](court_id),
        CONSTRAINT FK_Match_Referee FOREIGN KEY (referee_id) 
            REFERENCES dbo.[referee](referee_id) ON DELETE NO ACTION,
        CONSTRAINT FK_Match_Team1 FOREIGN KEY (team1_id) 
            REFERENCES dbo.[team](team_id),
        CONSTRAINT FK_Match_Team2 FOREIGN KEY (team2_id) 
            REFERENCES dbo.[team](team_id),
        CONSTRAINT FK_Match_Winner FOREIGN KEY (winner_team_id) 
            REFERENCES dbo.[team](team_id)
    );
END
GO

-- 21. [notification]
IF OBJECT_ID('dbo.[notification]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[notification] (
        notification_id INT IDENTITY(1,1) PRIMARY KEY,
        message NVARCHAR(500) NOT NULL,
        type VARCHAR(50) NOT NULL,
        sent_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

-- 22. [user_notification] (Relationship: Receive)
IF OBJECT_ID('dbo.[user_notification]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[user_notification] (
        notification_id INT NOT NULL,
        user_id INT NOT NULL,
        is_read BIT NOT NULL DEFAULT 0,
        read_at DATETIME2(0) NULL,
        CONSTRAINT PK_UserNotification PRIMARY KEY (notification_id, user_id),
        CONSTRAINT FK_UN_Notification FOREIGN KEY (notification_id) 
            REFERENCES dbo.[notification](notification_id) ON DELETE CASCADE,
        CONSTRAINT FK_UN_User FOREIGN KEY (user_id) 
            REFERENCES dbo.[user](user_id) ON DELETE CASCADE
    );
END
GO

-- ============================================================================
-- PART 2: STORED PROCEDURES
-- ============================================================================

-- 1. sp_register_member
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
            user_name, password_hash, first_name, last_name, email,
            phone, wallet_balance, user_type
        )
        VALUES (
            @user_name, @password_hash, @first_name, @last_name, @email,
            @phone, 0.00, 'member'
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
    @bio            NVARCHAR(MAX) = NULL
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

-- 4. sp_get_user_profile
CREATE OR ALTER PROCEDURE dbo.sp_get_user_profile
    @user_id INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT 
        u.user_id,
        u.user_name,
        u.first_name,
        u.last_name,
        u.email,
        u.phone,
        u.wallet_balance,
        u.user_type AS role,
        u.created_at,
        c.bio AS coach_bio,
        c.is_accepted AS coach_is_accepted,
        s.name AS coach_sport_name,
        a.salary AS admin_salary,
        a.hire_date AS admin_hire_date,
        a.hired_by_admin_id
    FROM dbo.[user] u
    LEFT JOIN dbo.[coach] c ON u.user_id = c.user_id
    LEFT JOIN dbo.sport s ON c.sport_id = s.sport_id
    LEFT JOIN dbo.[admin] a ON u.user_id = a.user_id
    WHERE u.user_id = @user_id;
END;
GO

-- 5. sp_accept_coach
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

-- 6. sp_create_admin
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

-- ============================================================================
-- Procedure: dbo.sp_book_court
-- Purpose: Atomically validate, charge, and create a court booking.
-- Parameters: @member_id, @court_id, @play_date, @start_time, @duration.
-- Tables touched: booking, court, court_maintenance, training_session, match,
--                 member_membership, membership_plan, user.
-- Caller: Member booking API and legacy booking API.
-- ============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_book_court
    @member_id       INT,
    @court_id        INT,
    @play_date       DATE,
    @start_time      TIME(0),
    @duration        INT = 60
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @now DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time');

    BEGIN TRANSACTION;
    BEGIN TRY
        IF NOT EXISTS (SELECT 1 FROM dbo.[member] WHERE user_id = @member_id)
            THROW 51001, 'MEMBER_NOT_FOUND', 1;

        DECLARE @court_status VARCHAR(20);
        DECLARE @price_per_hour DECIMAL(10,2);
        SELECT @court_status = status, @price_per_hour = price_per_hour
        FROM dbo.[court] WITH (UPDLOCK, HOLDLOCK)
        WHERE court_id = @court_id;

        IF @court_status IS NULL THROW 51002, 'COURT_NOT_FOUND', 1;
        IF @court_status <> 'available' THROW 51003, 'COURT_NOT_AVAILABLE', 1;
        IF @duration <= 0 OR @duration > 1440
            THROW 51008, 'INVALID_BOOKING_DURATION', 1;
        IF @play_date < CAST(@now AS DATE)
           OR (@play_date = CAST(@now AS DATE) AND @start_time <= CAST(@now AS TIME(0)))
            THROW 51009, 'CANNOT_BOOK_PAST_SLOT', 1;

        DECLARE @start_minutes INT = DATEDIFF(MINUTE, CAST('00:00' AS TIME(0)), @start_time);
        IF @start_minutes + @duration > 1440
            THROW 51010, 'INVALID_BOOKING_DURATION', 1;

        DECLARE @end_time TIME(0) = CASE
            WHEN @start_minutes + @duration >= 1440 THEN CAST('23:59:59' AS TIME(0))
            ELSE CAST(DATEADD(MINUTE, @duration, CAST(@start_time AS DATETIME2(0))) AS TIME(0))
        END;
        DECLARE @start_datetime DATETIME2(0) = CAST(CONCAT(@play_date, ' ', CONVERT(VARCHAR(8), @start_time, 108)) AS DATETIME2(0));
        DECLARE @end_datetime DATETIME2(0) = CASE
            WHEN @start_minutes + @duration >= 1440 THEN DATEADD(SECOND, -1, DATEADD(DAY, 1, CAST(@play_date AS DATETIME2(0))))
            ELSE DATEADD(MINUTE, @duration, @start_datetime)
        END;

        IF EXISTS (
            SELECT 1 FROM dbo.[booking] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id AND play_date = @play_date AND status = 'confirmed'
              AND NOT (end_time <= @start_time OR start_time >= @end_time)
        ) THROW 51005, 'SLOT_ALREADY_BOOKED', 1;

        IF EXISTS (
            SELECT 1 FROM dbo.[court_maintenance] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id AND status IN ('scheduled', 'in_progress')
              AND NOT (end_date <= @start_datetime OR start_date >= @end_datetime)
        ) THROW 51004, 'COURT_UNDER_MAINTENANCE', 1;

        IF OBJECT_ID('dbo.training_session', 'U') IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.[training_session] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id AND session_date = @play_date AND status = 'scheduled'
              AND NOT (end_time <= @start_time OR start_time >= @end_time)
        ) THROW 51011, 'SLOT_BLOCKED_TRAINING', 1;

        IF OBJECT_ID('dbo.[match]', 'U') IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.[match] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id AND match_date = @play_date
              AND status IN ('scheduled', 'in_progress')
              AND NOT (end_time <= @start_time OR start_time >= @end_time)
        ) THROW 51012, 'SLOT_BLOCKED_MATCH', 1;

        DECLARE @discount_percentage DECIMAL(5,2) = 0.00;
        SELECT TOP 1 @discount_percentage = p.discount_percentage
        FROM dbo.[member_membership] mm
        JOIN dbo.[membership_plan] p ON mm.plan_id = p.plan_id
        WHERE mm.member_id = @member_id AND mm.status = 'active'
          AND @play_date BETWEEN mm.start_date AND mm.end_date
        ORDER BY p.discount_percentage DESC;

        DECLARE @base_price DECIMAL(10,2) = ROUND(@price_per_hour * (@duration / 60.0), 2);
        DECLARE @discount_applied DECIMAL(10,2) = ROUND(@base_price * (@discount_percentage / 100.0), 2);
        DECLARE @final_price DECIMAL(10,2) = @base_price - @discount_applied;
        DECLARE @current_wallet DECIMAL(10,2);
        SELECT @current_wallet = wallet_balance
        FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
        WHERE user_id = @member_id;

        IF @current_wallet IS NULL THROW 51013, 'MEMBER_NOT_FOUND', 1;
        IF @current_wallet < @final_price THROW 51006, 'INSUFFICIENT_WALLET_BALANCE', 1;

        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance - @final_price
        WHERE user_id = @member_id;

        INSERT INTO dbo.[booking] (
            member_id, court_id, play_date, start_time, duration, end_time,
            base_price, discount_applied, final_price, status, booked_at
        )
        VALUES (
            @member_id, @court_id, @play_date, @start_time, @duration, @end_time,
            @base_price, @discount_applied, @final_price, 'confirmed', SYSUTCDATETIME()
        );

        DECLARE @new_booking_id INT = SCOPE_IDENTITY();
        COMMIT TRANSACTION;

        SELECT b.booking_id, b.play_date, b.start_time, b.duration, b.end_time,
               c.name AS court_name, s.name AS sport_name,
               b.base_price, b.discount_applied, b.final_price, b.status,
               u.wallet_balance AS new_wallet_balance
        FROM dbo.[booking] b
        JOIN dbo.[court] c ON c.court_id = b.court_id
        JOIN dbo.sport s ON s.sport_id = c.sport_id
        JOIN dbo.[user] u ON u.user_id = b.member_id
        WHERE b.booking_id = @new_booking_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 8. sp_cancel_booking (Complex)
CREATE OR ALTER PROCEDURE dbo.sp_cancel_booking
    @booking_id INT,
    @user_id    INT,
    @cancellation_reason NVARCHAR(255) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @member_id INT;
    DECLARE @final_price DECIMAL(10,2);
    DECLARE @status VARCHAR(20);

    SELECT 
        @member_id = member_id,
        @final_price = final_price,
        @status = status
    FROM dbo.[booking]
    WHERE booking_id = @booking_id;

    IF @member_id IS NULL
    BEGIN
        THROW 52001, 'BOOKING_NOT_FOUND', 1;
    END

    IF @member_id <> @user_id AND NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @user_id)
    BEGIN
        THROW 52002, 'UNAUTHORIZED_CANCELLATION', 1;
    END

    IF @status <> 'confirmed'
    BEGIN
        THROW 52003, 'BOOKING_NOT_ACTIVE', 1;
    END

    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @cancelled_at DATETIME2(0) = SYSUTCDATETIME();

        UPDATE dbo.[booking]
        SET status = 'cancelled'
        WHERE booking_id = @booking_id;

        INSERT INTO dbo.booking_cancellation
            (booking_id, cancelled_at)
        VALUES
            (@booking_id, @cancelled_at);

        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance + @final_price
        WHERE user_id = @member_id;

        IF @final_price > 0
        BEGIN
            INSERT INTO dbo.wallet_transaction
            (user_id, amount, type, description)
            VALUES
            (@member_id, @final_price, 'booking_refund',
                 CONCAT(N'Booking #', @booking_id, N' cancellation refund'));
        END;

        IF @cancellation_reason = N'maintenance' AND @member_id <> @user_id
        BEGIN
            DECLARE @notification_id INT;
            INSERT INTO dbo.[notification] (message, type, sent_at)
            VALUES (
                CONCAT(N'Your court booking #', @booking_id,
                    N' was cancelled because the court is scheduled for maintenance. ',
                    FORMAT(@final_price, 'N2'), N' EGP was refunded to your wallet.'),
                'booking', SYSUTCDATETIME()
            );
            SET @notification_id = SCOPE_IDENTITY();

            INSERT INTO dbo.[user_notification] (notification_id, user_id, is_read)
            VALUES (@notification_id, @member_id, 0);
        END;

        COMMIT TRANSACTION;

        SELECT 
            b.booking_id, b.status, bc.cancelled_at,
            u.wallet_balance AS updated_wallet_balance
        FROM dbo.[booking] b
        JOIN dbo.booking_cancellation bc ON bc.booking_id = b.booking_id
        JOIN dbo.[user] u ON b.member_id = u.user_id
        WHERE b.booking_id = @booking_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 9. sp_subscribe_membership
CREATE OR ALTER PROCEDURE dbo.sp_subscribe_membership
    @member_id INT,
    @plan_id   INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[member] WHERE user_id = @member_id)
    BEGIN
        THROW 53001, 'MEMBER_NOT_FOUND', 1;
    END

    DECLARE @plan_price DECIMAL(10,2);
    DECLARE @duration_months INT;

    SELECT 
        @plan_price = price,
        @duration_months = duration_months
    FROM dbo.[membership_plan]
    WHERE plan_id = @plan_id;

    IF @plan_price IS NULL
    BEGIN
        THROW 53002, 'PLAN_NOT_FOUND', 1;
    END

    IF EXISTS (
        SELECT 1 FROM dbo.[member_membership]
        WHERE member_id = @member_id
          AND status = 'active'
          AND end_date >= CAST(GETUTCDATE() AS DATE)
    )
    BEGIN
        THROW 53003, 'ACTIVE_MEMBERSHIP_ALREADY_EXISTS', 1;
    END

    DECLARE @wallet_balance DECIMAL(10,2);
    SELECT @wallet_balance = wallet_balance FROM dbo.[user] WHERE user_id = @member_id;

    IF @wallet_balance < @plan_price
    BEGIN
        THROW 53004, 'INSUFFICIENT_WALLET_BALANCE', 1;
    END

    DECLARE @start_date DATE = CAST(GETUTCDATE() AS DATE);
    DECLARE @end_date DATE = DATEADD(month, @duration_months, @start_date);

    BEGIN TRANSACTION;
    BEGIN TRY
        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance - @plan_price
        WHERE user_id = @member_id;

        INSERT INTO dbo.[member_membership] (
            member_id, plan_id, start_date, end_date, status
        )
        VALUES (
            @member_id, @plan_id, @start_date, @end_date, 'active'
        );

        DECLARE @new_sub_id INT = SCOPE_IDENTITY();

        COMMIT TRANSACTION;

        SELECT 
            mm.subscription_id, p.name AS plan_name, p.discount_percentage,
            mm.start_date, mm.end_date, mm.status,
            u.wallet_balance AS updated_wallet_balance
        FROM dbo.[member_membership] mm
        JOIN dbo.[membership_plan] p ON mm.plan_id = p.plan_id
        JOIN dbo.[user] u ON mm.member_id = u.user_id
        WHERE mm.subscription_id = @new_sub_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 10. sp_enroll_training_program
CREATE OR ALTER PROCEDURE dbo.sp_enroll_training_program
    @program_id INT,
    @member_id  INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRANSACTION;
    BEGIN TRY
    IF NOT EXISTS (SELECT 1 FROM dbo.[member] WITH (UPDLOCK, HOLDLOCK) WHERE user_id = @member_id)
    BEGIN
        THROW 54001, 'MEMBER_NOT_FOUND', 1;
    END

    DECLARE @program_price DECIMAL(10,2);
    DECLARE @capacity INT;
    DECLARE @status VARCHAR(20);
    DECLARE @coach_id INT;
    DECLARE @discount_percentage DECIMAL(5,2) = 0.00;
    DECLARE @discount_applied DECIMAL(10,2) = 0.00;
    DECLARE @amount_paid DECIMAL(10,2);
    DECLARE @enrollment_date DATE = CAST(SYSUTCDATETIME() AS DATE);

    SELECT 
        @program_price = price,
        @capacity = capacity,
        @status = status,
        @coach_id = coach_id
    FROM dbo.[training_program] WITH (UPDLOCK, HOLDLOCK)
    WHERE program_id = @program_id;

    IF @program_price IS NULL
    BEGIN
        THROW 54002, 'PROGRAM_NOT_FOUND', 1;
    END

    IF @status NOT IN ('active', 'upcoming')
    BEGIN
        THROW 54003, 'PROGRAM_NOT_ACTIVE', 1;
    END

    IF EXISTS (
        SELECT 1 FROM dbo.[program_enrollment] WITH (UPDLOCK, HOLDLOCK)
        WHERE program_id = @program_id AND member_id = @member_id
    )
    BEGIN
        THROW 54004, 'ALREADY_ENROLLED', 1;
    END

    DECLARE @current_enrolled INT;
    SELECT @current_enrolled = COUNT(*) 
    FROM dbo.[program_enrollment] WITH (UPDLOCK, HOLDLOCK)
    WHERE program_id = @program_id;

    IF @current_enrolled >= @capacity
    BEGIN
        THROW 54005, 'PROGRAM_CAPACITY_FULL', 1;
    END

    SELECT TOP 1 @discount_percentage = p.discount_percentage
    FROM dbo.[member_membership] mm
    JOIN dbo.[membership_plan] p ON mm.plan_id = p.plan_id
    WHERE mm.member_id = @member_id
      AND mm.status = 'active'
      AND @enrollment_date BETWEEN mm.start_date AND mm.end_date
    ORDER BY p.discount_percentage DESC;

    SET @discount_applied = ROUND(@program_price * (@discount_percentage / 100.0), 2);
    SET @amount_paid = @program_price - @discount_applied;

    DECLARE @member_wallet DECIMAL(10,2);
    SELECT @member_wallet = wallet_balance FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK) WHERE user_id = @member_id;

    IF @member_wallet < @amount_paid
    BEGIN
        THROW 54006, 'INSUFFICIENT_WALLET_BALANCE', 1;
    END

        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance - @amount_paid
        WHERE user_id = @member_id;

        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance + @amount_paid
        WHERE user_id = @coach_id;

        INSERT INTO dbo.[program_enrollment] (
            program_id, member_id, enrollment_date, amount_paid
        )
        VALUES (
            @program_id, @member_id, SYSUTCDATETIME(), @amount_paid
        );

        DECLARE @new_enrollment_id INT = SCOPE_IDENTITY();

        COMMIT TRANSACTION;

        SELECT 
            pe.enrollment_id, tp.title AS program_title, pe.amount_paid,
            pe.enrollment_date, u.wallet_balance AS member_new_wallet_balance
        FROM dbo.[program_enrollment] pe
        JOIN dbo.[training_program] tp ON pe.program_id = tp.program_id
        JOIN dbo.[user] u ON pe.member_id = u.user_id
        WHERE pe.enrollment_id = @new_enrollment_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 11. sp_schedule_maintenance
CREATE OR ALTER PROCEDURE dbo.sp_schedule_maintenance
    @court_id    INT,
    @admin_id    INT,
    @start_date  DATETIME2(0),
    @end_date    DATETIME2(0),
    @reason      NVARCHAR(255)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @now DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time');

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_id)
    BEGIN
        THROW 55001, 'UNAUTHORIZED_ADMIN', 1;
    END

    IF NOT EXISTS (SELECT 1 FROM dbo.[court] WHERE court_id = @court_id)
    BEGIN
        THROW 55002, 'COURT_NOT_FOUND', 1;
    END

    IF @start_date <= @now OR @end_date <= @start_date
    BEGIN
        THROW 55003, 'INVALID_MAINTENANCE_DATES', 1;
    END

    BEGIN TRANSACTION;
    BEGIN TRY
        -- Lock the court row to serialize match and maintenance scheduling.
        DECLARE @locked_court_id INT;
        SELECT @locked_court_id = court_id
        FROM dbo.[court] WITH (UPDLOCK, HOLDLOCK)
        WHERE court_id = @court_id;
        IF EXISTS (
            SELECT 1
            FROM dbo.[court_maintenance] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id
              AND status IN ('scheduled', 'in_progress')
              AND start_date < @end_date
              AND end_date > @start_date
        )
        BEGIN
            THROW 55004, 'MAINTENANCE_OVERLAP', 1;
        END

        IF EXISTS (
            SELECT 1
            FROM dbo.[match] WITH (UPDLOCK, HOLDLOCK)
            WHERE court_id = @court_id
              AND status IN ('scheduled', 'in_progress')
              AND CAST(CONCAT(match_date, ' ', CONVERT(VARCHAR(8), end_time, 108)) AS DATETIME2(0)) > @start_date
              AND CAST(CONCAT(match_date, ' ', CONVERT(VARCHAR(8), start_time, 108)) AS DATETIME2(0)) < @end_date
        )
            THROW 55005, 'MAINTENANCE_CONFLICTS_MATCH', 1;

        INSERT INTO dbo.[court_maintenance] (
            court_id, admin_id, start_date, end_date, reason, status, scheduled_at
        )
        VALUES (
            @court_id, @admin_id, @start_date, @end_date, @reason, 'scheduled', SYSUTCDATETIME()
        );

        DECLARE @new_maintenance_id INT = SCOPE_IDENTITY();

        COMMIT TRANSACTION;

        SELECT 
            m.maintenance_id, c.name AS court_name, m.start_date,
            m.end_date, m.reason, m.status, m.scheduled_at
        FROM dbo.[court_maintenance] m
        JOIN dbo.[court] c ON m.court_id = c.court_id
        WHERE m.maintenance_id = @new_maintenance_id;

        SELECT
            b.booking_id,
            b.member_id,
            u.first_name + ' ' + u.last_name AS member_name,
            u.phone AS member_phone,
            b.play_date,
            b.start_time,
            b.end_time,
            b.final_price
        FROM dbo.[booking] b
        JOIN dbo.[user] u ON b.member_id = u.user_id
        WHERE b.court_id = @court_id
          AND b.status = 'confirmed'
          AND NOT (
              CAST(CONCAT(b.play_date, ' ', b.end_time) AS DATETIME2(0)) <= @start_date
              OR CAST(CONCAT(b.play_date, ' ', b.start_time) AS DATETIME2(0)) >= @end_date
          );
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 12. sp_add_court
CREATE OR ALTER PROCEDURE dbo.sp_add_court
    @name           NVARCHAR(100),
    @sport_id       INT,
    @price_per_hour DECIMAL(10,2)
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.sport WHERE sport_id = @sport_id)
    BEGIN
        THROW 56001, 'SPORT_NOT_FOUND', 1;
    END

    IF @price_per_hour < 0
    BEGIN
        THROW 56002, 'INVALID_PRICE', 1;
    END

    INSERT INTO dbo.[court] (name, sport_id, price_per_hour, status)
    VALUES (TRIM(@name), @sport_id, @price_per_hour, 'available');

    DECLARE @new_court_id INT = SCOPE_IDENTITY();

    SELECT c.court_id, c.name, s.name AS sport_name, c.price_per_hour, c.status
    FROM dbo.[court] c
    JOIN dbo.sport s ON c.sport_id = s.sport_id
    WHERE c.court_id = @new_court_id;
END;
GO

-- ============================================================================
-- PART 3: SEED DATA
-- ============================================================================

-- Sports
MERGE INTO dbo.sport AS target
USING (VALUES 
    (N'Football'), (N'Basketball'), (N'Tennis'), (N'Padel'),
    (N'Volleyball'), (N'Badminton'), (N'Squash'), (N'Futsal')
) AS source (name)
ON target.name = source.name
WHEN NOT MATCHED THEN INSERT (name) VALUES (source.name);
GO

-- Membership Plans
MERGE INTO dbo.[membership_plan] AS target
USING (VALUES 
    (N'Bronze Plan (Monthly)', 300.00, 1, 10.00),
    (N'Silver Plan (Quarterly)', 750.00, 3, 15.00),
    (N'Gold Plan (Semi-Annual)', 1350.00, 6, 25.00),
    (N'Platinum VIP (Annual)', 2400.00, 12, 35.00)
) AS source (name, price, duration_months, discount_percentage)
ON target.name = source.name
WHEN NOT MATCHED THEN
    INSERT (name, price, duration_months, discount_percentage)
    VALUES (source.name, source.price, source.duration_months, source.discount_percentage);
GO

-- Courts (22 courts)
DECLARE @football_id INT, @basketball_id INT, @tennis_id INT, @padel_id INT,
        @volleyball_id INT, @badminton_id INT, @squash_id INT, @futsal_id INT;

SELECT @football_id = sport_id FROM dbo.sport WHERE name = N'Football';
SELECT @basketball_id = sport_id FROM dbo.sport WHERE name = N'Basketball';
SELECT @tennis_id = sport_id FROM dbo.sport WHERE name = N'Tennis';
SELECT @padel_id = sport_id FROM dbo.sport WHERE name = N'Padel';
SELECT @volleyball_id = sport_id FROM dbo.sport WHERE name = N'Volleyball';
SELECT @badminton_id = sport_id FROM dbo.sport WHERE name = N'Badminton';
SELECT @squash_id = sport_id FROM dbo.sport WHERE name = N'Squash';
SELECT @futsal_id = sport_id FROM dbo.sport WHERE name = N'Futsal';

MERGE INTO dbo.[court] AS target
USING (VALUES 
    (N'Main Stadium Pitch (Grass)', @football_id, 350.00, 'available'),
    (N'Field 2 (Artificial Turf)', @football_id, 250.00, 'available'),
    (N'Field 3 – Youth Academy Pitch', @football_id, 220.00, 'available'),
    (N'Center Court (Clay)', @tennis_id, 180.00, 'available'),
    (N'Court 2 (Hard Court)', @tennis_id, 140.00, 'available'),
    (N'Court 3 (Grass Court)', @tennis_id, 200.00, 'available'),
    (N'Court 4 (Hard Court - Floodlit)', @tennis_id, 160.00, 'available'),
    (N'Padel Court 1 (Panoramic Glass)', @padel_id, 220.00, 'available'),
    (N'Padel Court 2 (Panoramic Glass)', @padel_id, 220.00, 'available'),
    (N'Padel Court 3 (Standard)', @padel_id, 180.00, 'available'),
    (N'Padel Court 4 (Standard)', @padel_id, 180.00, 'available'),
    (N'Main Indoor Arena (Hardwood)', @basketball_id, 200.00, 'available'),
    (N'Court B (Outdoor Court)', @basketball_id, 120.00, 'available'),
    (N'Glass Court 1 (Championship)', @squash_id, 150.00, 'available'),
    (N'Court 2 (Standard Air Conditioned)', @squash_id, 110.00, 'available'),
    (N'Court 3 (Standard Air Conditioned)', @squash_id, 110.00, 'available'),
    (N'Court 4 (Standard Air Conditioned)', @squash_id, 110.00, 'available'),
    (N'Hall A – Court 1', @badminton_id, 90.00, 'available'),
    (N'Hall A – Court 2', @badminton_id, 90.00, 'available'),
    (N'Olympic Indoor Volleyball Court', @volleyball_id, 160.00, 'available'),
    (N'Beach Volleyball Arena', @volleyball_id, 130.00, 'available'),
    (N'Indoor Futsal Arena 1', @futsal_id, 240.00, 'available')
) AS source (name, sport_id, price_per_hour, status)
ON target.name = source.name
WHEN NOT MATCHED THEN
    INSERT (name, sport_id, price_per_hour, status) 
    VALUES (source.name, source.sport_id, source.price_per_hour, source.status);
GO

-- Referees (10 referees)
DECLARE @football_id INT, @basketball_id INT, @tennis_id INT, @padel_id INT,
        @volleyball_id INT, @badminton_id INT, @squash_id INT, @futsal_id INT;

SELECT @football_id = sport_id FROM dbo.sport WHERE name = N'Football';
SELECT @basketball_id = sport_id FROM dbo.sport WHERE name = N'Basketball';
SELECT @tennis_id = sport_id FROM dbo.sport WHERE name = N'Tennis';
SELECT @padel_id = sport_id FROM dbo.sport WHERE name = N'Padel';
SELECT @volleyball_id = sport_id FROM dbo.sport WHERE name = N'Volleyball';
SELECT @badminton_id = sport_id FROM dbo.sport WHERE name = N'Badminton';
SELECT @squash_id = sport_id FROM dbo.sport WHERE name = N'Squash';
SELECT @futsal_id = sport_id FROM dbo.sport WHERE name = N'Futsal';

MERGE INTO dbo.[referee] AS target
USING (VALUES 
    (N'Mahmoud', N'Ashour', '+201011223344', 3500.00, 1, @football_id),
    (N'Amin', N'Omar', '+201022334455', 4000.00, 1, @football_id),
    (N'Tarek', N'Magdi', '+201033445566', 3200.00, 1, @futsal_id),
    (N'Youssef', N'Hassan', '+201044556677', 2800.00, 1, @tennis_id),
    (N'Mona', N'Al-Sayed', '+201055667788', 3000.00, 1, @tennis_id),
    (N'Khaled', N'Fawzy', '+201066778899', 2600.00, 1, @padel_id),
    (N'Hossam', N'Badawi', '+201077889900', 2500.00, 1, @padel_id),
    (N'Sherif', N'Morsy', '+201088990011', 2700.00, 1, @basketball_id),
    (N'Amr', N'Gawad', '+201099001122', 2400.00, 1, @squash_id),
    (N'Nabil', N'Soliman', '+201000112233', 2200.00, 1, @volleyball_id)
) AS source (first_name, last_name, phone, salary, is_available, sport_id)
ON target.phone = source.phone
WHEN NOT MATCHED THEN
    INSERT (first_name, last_name, phone, salary, is_available, sport_id)
    VALUES (source.first_name, source.last_name, source.phone, source.salary, source.is_available, source.sport_id);
GO

-- Teams (8 Teams)
MERGE INTO dbo.[team] AS target
USING (VALUES 
    (N'Cairo Thunder'), (N'Nile Titans'), (N'Giza Eagles'),
    (N'Alexandria Waves'), (N'Red Sea Strikers'), (N'Pyramids FC'),
    (N'Zamalek Warriors'), (N'Ahly Legends')
) AS source (name)
ON target.name = source.name
WHEN NOT MATCHED THEN INSERT (name) VALUES (source.name);
GO

-- ============================================================================
-- Script: 001_initial_auth_seed.sql
-- Description: Seeds initial sports, the Head Admin account, and starter accounts
--              for testing member and coach login/signup flows.
-- Passwords:
--   Head Admin:  admin@clubhub.com  / Admin@2026
--   Demo Coach:  coach@clubhub.com  / Coach2026
--   Demo Member: alex@clubhub.com   / ClubHub2026
--   Pending Coach: pending@clubhub.com / Coach2026 (is_accepted = 0)
-- ============================================================================

USE clubhub;
GO

-- ----------------------------------------------------------------------------
-- 1. Seed Sports
-- ----------------------------------------------------------------------------
MERGE INTO dbo.sport AS target
USING (VALUES 
    (N'Football'),
    (N'Basketball'),
    (N'Tennis'),
    (N'Padel'),
    (N'Volleyball'),
    (N'Badminton'),
    (N'Squash'),
    (N'Futsal')
) AS source (name)
ON target.name = source.name
WHEN NOT MATCHED THEN
    INSERT (name) VALUES (source.name);
GO

-- ----------------------------------------------------------------------------
-- 2. Seed Head Admin
-- Hard Rule: Only the first admin is created manually/via seed.
-- Subsequent admins are created through sp_create_admin.
-- ----------------------------------------------------------------------------
IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE user_name = 'headadmin' OR email = 'admin@clubhub.com')
BEGIN
    BEGIN TRANSACTION;

    INSERT INTO dbo.[user] (
        user_name,
        password_hash,
        first_name,
        last_name,
        email,
        phone,
        gender,
        wallet_balance,
        user_type
    )
    VALUES (
        'headadmin',
        '$2b$10$oUlZL.dXFhWfFEXlBRyi5ewAcNZINltfDofK/S/Vb6q03eZBGyWde', -- Hash for: Admin@2026
        N'Club',
        N'Admin',
        'admin@clubhub.com',
        '+201000000001',
        'Male',
        0.00,
        'admin'
    );

    DECLARE @head_admin_id INT = SCOPE_IDENTITY();

    INSERT INTO dbo.[admin] (
        user_id,
        hire_date,
        salary,
        hired_by_admin_id
    )
    VALUES (
        @head_admin_id,
        CAST(GETUTCDATE() AS DATE),
        15000.00,
        NULL -- Head Admin has NULL hired_by_admin_id
    );

    COMMIT TRANSACTION;
    PRINT 'Head Admin seeded successfully.';
END
GO

-- ----------------------------------------------------------------------------
-- 3. Seed Demo Pre-Approved Coach
-- ----------------------------------------------------------------------------
IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE user_name = 'coach' OR email = 'coach@clubhub.com')
BEGIN
    BEGIN TRANSACTION;

    DECLARE @tennis_id INT;
    SELECT @tennis_id = sport_id FROM dbo.sport WHERE name = N'Tennis';

    INSERT INTO dbo.[user] (
        user_name,
        password_hash,
        first_name,
        last_name,
        email,
        phone,
        gender,
        wallet_balance,
        user_type
    )
    VALUES (
        'coach',
        '$2b$10$JG2N0UuxLBJGPk8SYlEJDucT1yIcd782W2ZIgmQ131rgRRe.5s83G', -- Hash for: Coach2026
        N'Ahmed',
        N'Khaled',
        'coach@clubhub.com',
        '+201100000002',
        'Male',
        0.00,
        'coach'
    );

    DECLARE @coach_id INT = SCOPE_IDENTITY();
    DECLARE @head_admin_id INT;
    SELECT @head_admin_id = user_id FROM dbo.[user] WHERE user_name = 'headadmin';

    INSERT INTO dbo.[coach] (
        user_id,
        bio,
        sport_id,
        is_accepted,
        accepted_by_admin_id,
        accepted_at
    )
    VALUES (
        @coach_id,
        N'Certified professional tennis coach with 8 years of club experience.',
        @tennis_id,
        1, -- Pre-approved
        @head_admin_id,
        SYSUTCDATETIME()
    );

    COMMIT TRANSACTION;
    PRINT 'Demo Coach seeded successfully.';
END
GO

-- ----------------------------------------------------------------------------
-- 4. Seed Demo Active Member
-- ----------------------------------------------------------------------------
IF NOT EXISTS (SELECT 1 FROM dbo.[user] WHERE user_name = 'alex' OR email = 'alex@clubhub.com')
BEGIN
    BEGIN TRANSACTION;

    INSERT INTO dbo.[user] (
        user_name,
        password_hash,
        first_name,
        last_name,
        email,
        phone,
        gender,
        wallet_balance,
        user_type
    )
    VALUES (
        'alex',
        '$2b$10$HzJUqeGpu4tg8kOay251qugcGUPoe8.o2nt0JSGae1LjRFqbZdfjm', -- Hash for: ClubHub2026
        N'Alex',
        N'Johnson',
        'alex@clubhub.com',
        '+201200000003',
        'Male',
        500.00, -- Initial wallet balance for testing court booking
        'member'
    );

    DECLARE @member_id INT = SCOPE_IDENTITY();

    INSERT INTO dbo.[member] (user_id)
    VALUES (@member_id);

    COMMIT TRANSACTION;
    PRINT 'Demo Member seeded successfully.';
END
GO

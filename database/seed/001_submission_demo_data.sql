-- ClubHub submission demo data. Run after `npm run setup-db` with `npm run seed-db`.
-- Demo logins: admin@clubhub.com / Admin@2026; coach@clubhub.com / Coach2026; alex@clubhub.com / ClubHub2026.
-- Passwords are stored as bcrypt hashes only.
-- ============================================================================
-- Submission demo data: sports, login accounts, courts, plans, referees,
-- tournaments, and sample members for the ClubHub demonstration.
-- Passwords:
--   Head Admin:  admin@clubhub.com  / Admin@2026
--   Demo Coach:  coach@clubhub.com  / Coach2026
--   Demo Member: alex@clubhub.com   / ClubHub2026
-- ============================================================================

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

-- ============================================================================
-- Catalog and tournament sample data. Major sample tables include at least
-- twenty courts and twenty member accounts across this seed file.
-- Database: Microsoft SQL Server (T-SQL)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. SEED SPORTS (8 Sports)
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
-- 2. SEED COURTS (22 Realistic Courts across all sports)
-- ----------------------------------------------------------------------------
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
    -- Football
    (N'Main Stadium Pitch (Grass)', @football_id, 350.00, 'available'),
    (N'Field 2 (Artificial Turf)', @football_id, 250.00, 'available'),
    (N'Field 3 – Youth Academy Pitch', @football_id, 220.00, 'available'),
    -- Tennis
    (N'Center Court (Clay)', @tennis_id, 180.00, 'available'),
    (N'Court 2 (Hard Court)', @tennis_id, 140.00, 'available'),
    (N'Court 3 (Grass Court)', @tennis_id, 200.00, 'available'),
    (N'Court 4 (Hard Court - Floodlit)', @tennis_id, 160.00, 'available'),
    -- Padel
    (N'Padel Court 1 (Panoramic Glass)', @padel_id, 220.00, 'available'),
    (N'Padel Court 2 (Panoramic Glass)', @padel_id, 220.00, 'available'),
    (N'Padel Court 3 (Standard)', @padel_id, 180.00, 'available'),
    (N'Padel Court 4 (Standard)', @padel_id, 180.00, 'available'),
    -- Basketball
    (N'Main Indoor Arena (Hardwood)', @basketball_id, 200.00, 'available'),
    (N'Court B (Outdoor Court)', @basketball_id, 120.00, 'available'),
    -- Squash
    (N'Glass Court 1 (Championship)', @squash_id, 150.00, 'available'),
    (N'Court 2 (Standard Air Conditioned)', @squash_id, 110.00, 'available'),
    (N'Court 3 (Standard Air Conditioned)', @squash_id, 110.00, 'available'),
    (N'Court 4 (Standard Air Conditioned)', @squash_id, 110.00, 'available'),
    -- Badminton
    (N'Hall A – Court 1', @badminton_id, 90.00, 'available'),
    (N'Hall A – Court 2', @badminton_id, 90.00, 'available'),
    -- Volleyball
    (N'Olympic Indoor Volleyball Court', @volleyball_id, 160.00, 'available'),
    (N'Beach Volleyball Arena', @volleyball_id, 130.00, 'available'),
    -- Futsal
    (N'Indoor Futsal Arena 1', @futsal_id, 240.00, 'available')
) AS source (name, sport_id, price_per_hour, status)
ON target.name = source.name
WHEN NOT MATCHED THEN
    INSERT (name, sport_id, price_per_hour, status) 
    VALUES (source.name, source.sport_id, source.price_per_hour, source.status);
GO

-- ----------------------------------------------------------------------------
-- 3. SEED MEMBERSHIP PLANS (4 Tiers)
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 4. SEED REFEREES (10 Certified Referees across sports)
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 6. SEED TOURNAMENTS (2 Active Tournaments)
-- ----------------------------------------------------------------------------
DECLARE @football_id INT, @padel_id INT;
SELECT @football_id = sport_id FROM dbo.sport WHERE name = N'Football';
SELECT @padel_id = sport_id FROM dbo.sport WHERE name = N'Padel';

IF NOT EXISTS (SELECT 1 FROM dbo.[tournament] WHERE name = N'ClubHub Autumn Cup 2026')
BEGIN
    INSERT INTO dbo.[tournament] (
        sport_id, name, start_date, end_date, entry_fee, max_teams, prize, status
    )
    VALUES (
        @football_id,
        N'ClubHub Autumn Cup 2026',
        DATEADD(day, 7, CAST(GETUTCDATE() AS DATE)),
        DATEADD(day, 21, CAST(GETUTCDATE() AS DATE)),
        500.00,
        8,
        10000.00,
        'upcoming'
    );
END

IF NOT EXISTS (SELECT 1 FROM dbo.[tournament] WHERE name = N'Open Padel Masters')
BEGIN
    INSERT INTO dbo.[tournament] (
        sport_id, name, start_date, end_date, entry_fee, max_teams, prize, status
    )
    VALUES (
        @padel_id,
        N'Open Padel Masters',
        DATEADD(day, 14, CAST(GETUTCDATE() AS DATE)),
        DATEADD(day, 28, CAST(GETUTCDATE() AS DATE)),
        300.00,
        6,
        6000.00,
        'upcoming'
    );
END
GO


-- Additional demo members (shared password: ClubHub2026; bcrypt hash only).
DECLARE @demo_members TABLE (user_name VARCHAR(50), first_name NVARCHAR(50), last_name NVARCHAR(50), email VARCHAR(100), phone VARCHAR(25));
INSERT INTO @demo_members VALUES
('omar_k',N'Omar',N'Khalil','omar@example.com','+201099000001'),('nour_h',N'Nour',N'Hassan','nour@example.com','+201099000002'),('youssef_a',N'Youssef',N'Ali','youssef@example.com','+201099000003'),('menna_s',N'Menna',N'Samir','menna@example.com','+201099000004'),('karim_f',N'Karim',N'Farouk','karim.f@example.com','+201099000005'),('layla_i',N'Layla',N'Ibrahim','layla@example.com','+201099000006'),('hana_m',N'Hana',N'Mostafa','hana@example.com','+201099000007'),('ziad_f',N'Ziad',N'Fathy','ziad@example.com','+201099000008'),('salma_a',N'Salma',N'Adel','salma@example.com','+201099000009'),('adam_n',N'Adam',N'Nabil','adam@example.com','+201099000010'),('farida_h',N'Farida',N'Hossam','farida@example.com','+201099000011'),('mariam_e',N'Mariam',N'Ezz','mariam@example.com','+201099000012'),('omar_t',N'Omar',N'Tarek','omar.tarek@example.com','+201099000013'),('lina_s',N'Lina',N'Sameh','lina@example.com','+201099000014'),('yara_e',N'Yara',N'Emad','yara@example.com','+201099000015'),('seif_r',N'Seif',N'Rami','seif@example.com','+201099000016'),('jana_w',N'Jana',N'Wael','jana@example.com','+201099000017'),('malik_s',N'Malik',N'Sherif','malik@example.com','+201099000018'),('dina_m',N'Dina',N'Mahmoud','dina@example.com','+201099000019');
DECLARE @name VARCHAR(50), @first NVARCHAR(50), @last NVARCHAR(50), @email VARCHAR(100), @phone VARCHAR(25), @id INT;
DECLARE member_cursor CURSOR LOCAL FAST_FORWARD FOR SELECT user_name,first_name,last_name,email,phone FROM @demo_members;
OPEN member_cursor; FETCH NEXT FROM member_cursor INTO @name,@first,@last,@email,@phone;
WHILE @@FETCH_STATUS=0
BEGIN
 SET @id=NULL; SELECT @id=user_id FROM dbo.[user] WHERE email=@email OR user_name=@name;
 IF @id IS NULL BEGIN
  INSERT dbo.[user](user_name,password_hash,first_name,last_name,email,phone,wallet_balance,user_type)
  VALUES(@name,'$2b$10$HzJUqeGpu4tg8kOay251qugcGUPoe8.o2nt0JSGae1LjRFqbZdfjm',@first,@last,@email,@phone,500.00,'member'); SET @id=SCOPE_IDENTITY();
 END;
 IF NOT EXISTS(SELECT 1 FROM dbo.[member] WHERE user_id=@id) INSERT dbo.[member](user_id) VALUES(@id);
 FETCH NEXT FROM member_cursor INTO @name,@first,@last,@email,@phone;
END;
CLOSE member_cursor; DEALLOCATE member_cursor;
GO

-- ============================================================================
-- Script: 002_full_seed_data.sql
-- Description: Comprehensive realistic seed data meeting course rule:
--              "major tables need at least 20 meaningful rows (no test123 data)".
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
-- 5. SEED TEAMS (8 Teams for Tournaments)
-- ----------------------------------------------------------------------------
MERGE INTO dbo.[team] AS target
USING (VALUES 
    (N'Cairo Thunder'),
    (N'Nile Titans'),
    (N'Giza Eagles'),
    (N'Alexandria Waves'),
    (N'Red Sea Strikers'),
    (N'Pyramids FC'),
    (N'Zamalek Warriors'),
    (N'Ahly Legends')
) AS source (name)
ON target.name = source.name
WHEN NOT MATCHED THEN
    INSERT (name) VALUES (source.name);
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
        sport_id, name, start_date, end_date, format, entry_fee, max_teams, prize, status
    )
    VALUES (
        @football_id,
        N'ClubHub Autumn Cup 2026',
        DATEADD(day, 7, CAST(GETUTCDATE() AS DATE)),
        DATEADD(day, 21, CAST(GETUTCDATE() AS DATE)),
        'Single Elimination',
        500.00,
        8,
        10000.00,
        'upcoming'
    );
END

IF NOT EXISTS (SELECT 1 FROM dbo.[tournament] WHERE name = N'Open Padel Masters')
BEGIN
    INSERT INTO dbo.[tournament] (
        sport_id, name, start_date, end_date, format, entry_fee, max_teams, prize, status
    )
    VALUES (
        @padel_id,
        N'Open Padel Masters',
        DATEADD(day, 14, CAST(GETUTCDATE() AS DATE)),
        DATEADD(day, 28, CAST(GETUTCDATE() AS DATE)),
        'Round Robin',
        300.00,
        6,
        6000.00,
        'upcoming'
    );
END
GO

-- ============================================================================
-- Script: 002_courts_and_maintenance.sql
-- Description: Creates tables for courts, referees, and court maintenance.
-- Database: Microsoft SQL Server (T-SQL)
-- ============================================================================

-- 1. Table: [referee]
-- Represents club referees who officiate bookings and tournament matches.
-- Relationship 'Specialized In': A referee specializes in one sport.
IF OBJECT_ID('dbo.[referee]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[referee] (
        referee_id INT IDENTITY(1,1) PRIMARY KEY,
        first_name NVARCHAR(50) NOT NULL,            -- Composite attribute Name
        last_name NVARCHAR(50) NOT NULL,             -- Composite attribute Name
        phone VARCHAR(25) NOT NULL,
        salary DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        is_available BIT NOT NULL DEFAULT 1,
        sport_id INT NOT NULL,
        CONSTRAINT FK_Referee_Sport FOREIGN KEY (sport_id) 
            REFERENCES dbo.sport(sport_id)
    );
END
GO

-- 2. Table: [court]
-- Places where sports are played and that can be booked by the hour.
-- Relationship 'Has': Sport has courts.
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

-- 3. Table: [court_maintenance]
-- Maintenance windows during which a court CANNOT be booked.
-- Relationship 'Undergoes': Court undergoes maintenance periods.
-- Relationship 'Schedules': Admin schedules court maintenance.
IF OBJECT_ID('dbo.[court_maintenance]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[court_maintenance] (
        maintenance_id INT IDENTITY(1,1) PRIMARY KEY,
        court_id INT NOT NULL,
        admin_id INT NOT NULL,
        start_date DATETIME2 NOT NULL,
        end_date DATETIME2 NOT NULL,
        reason NVARCHAR(255) NOT NULL,
        cost DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        status VARCHAR(20) NOT NULL DEFAULT 'scheduled'
            CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
        scheduled_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_Maintenance_Court FOREIGN KEY (court_id) 
            REFERENCES dbo.[court](court_id) ON DELETE CASCADE,
        CONSTRAINT FK_Maintenance_Admin FOREIGN KEY (admin_id) 
            REFERENCES dbo.[admin](user_id),
        CONSTRAINT CK_Maintenance_Dates CHECK (end_date > start_date)
    );
END
GO

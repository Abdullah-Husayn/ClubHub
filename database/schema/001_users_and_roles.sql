-- ============================================================================
-- Script: 001_users_and_roles.sql
-- Description: Creates the core tables for authentication and user role specialization:
--              [sport], [user], [admin], [coach], [member].
-- Database: Microsoft SQL Server (T-SQL)
-- Course: Introduction to Database Systems - Cairo University
-- ============================================================================

-- Switch to the ClubHub database if it exists
IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = 'clubhub')
BEGIN
    CREATE DATABASE clubhub;
END
GO

USE clubhub;
GO

-- ============================================================================
-- 1. Table: [sport]
-- Represents sports offered by the club.
-- Required early because coaches specialize in a sport when registering.
-- ============================================================================
IF OBJECT_ID('dbo.sport', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.sport (
        sport_id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(50) NOT NULL UNIQUE
    );
END
GO

-- ============================================================================
-- 2. Table: [user] (Superclass Entity)
-- Holds personal info, login credentials, and digital wallet balance.
-- All users (Admin, Coach, Member) exist as a row in this table.
-- ============================================================================
IF OBJECT_ID('dbo.[user]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[user] (
        user_id INT IDENTITY(1,1) PRIMARY KEY,
        user_name VARCHAR(50) NULL,
        password_hash VARCHAR(255) NOT NULL,          -- Hashed using bcrypt, never plain text
        first_name NVARCHAR(50) NULL,                 -- Set during first login for newly hired admins
        last_name NVARCHAR(50) NULL,
        email VARCHAR(100) NOT NULL UNIQUE,
        phone VARCHAR(25) NULL,
        wallet_balance DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        user_type VARCHAR(10) NOT NULL CHECK (user_type IN ('admin', 'coach', 'member')),
        created_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.[user]') AND name = 'UX_user_user_name')
    CREATE UNIQUE INDEX UX_user_user_name ON dbo.[user](user_name) WHERE user_name IS NOT NULL;
GO

-- ============================================================================
-- 3. Table: [admin] (Subclass Entity)
-- Represents club administrators who manage courts, coaches, and sports.
-- Relationship 'Hire': An admin can hire other admins (hired_by_admin_id).
-- The very first admin (Head Admin) has hired_by_admin_id = NULL.
-- ============================================================================
IF OBJECT_ID('dbo.[admin]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[admin] (
        user_id INT PRIMARY KEY,
        hire_date DATE NOT NULL DEFAULT CAST(GETUTCDATE() AS DATE),
        salary DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        hired_by_admin_id INT NULL,                   -- Self-referencing FK (Admin hires Admin)
        CONSTRAINT FK_Admin_User FOREIGN KEY (user_id) 
            REFERENCES dbo.[user](user_id) ON DELETE CASCADE,
        CONSTRAINT FK_Admin_HiredBy FOREIGN KEY (hired_by_admin_id) 
            REFERENCES dbo.[admin](user_id)
    );
END
GO

-- ============================================================================
-- 4. Table: [coach] (Subclass Entity)
-- Represents coaches offering training programs.
-- Relationship 'Specialized In': Coach specializes in a sport (sport_id).
-- Relationship 'Accept': Admin accepts a coach account before they can log in.
-- ============================================================================
IF OBJECT_ID('dbo.[coach]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[coach] (
        user_id INT PRIMARY KEY,
        bio NVARCHAR(500) NULL,
        sport_id INT NULL,                            -- Sport specialization
        availability_days NVARCHAR(200) NULL DEFAULT N'Sunday,Monday,Tuesday,Wednesday,Thursday',
        availability_start_time VARCHAR(10) NULL DEFAULT '09:00',
        availability_end_time VARCHAR(10) NULL DEFAULT '17:00',
        is_accepted BIT NOT NULL DEFAULT 0,           -- 0 = pending review, 1 = approved
        accepted_by_admin_id INT NULL,                -- Admin who accepted this coach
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

-- ============================================================================
-- 5. Table: [member] (Subclass Entity)
-- Represents regular club players who book courts and join programs.
-- Inherits all its attributes from [user].
-- ============================================================================
IF OBJECT_ID('dbo.[member]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[member] (
        user_id INT PRIMARY KEY,
        CONSTRAINT FK_Member_User FOREIGN KEY (user_id) 
            REFERENCES dbo.[user](user_id) ON DELETE CASCADE
    );
END
GO

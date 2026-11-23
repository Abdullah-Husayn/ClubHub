-- ============================================================================
-- Script: 007_slot_holds_and_booking_updates.sql
-- Description: Creates [slot_hold] table, updates [booking] FK to reference [user],
--              and adds filtered unique index on confirmed bookings.
-- Database: Microsoft SQL Server (T-SQL)
-- Idempotent: Safe to execute multiple times.
-- ============================================================================

-- 1. Table: [slot_hold]
IF OBJECT_ID('dbo.[slot_hold]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[slot_hold] (
        hold_id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL,
        court_id INT NOT NULL,
        play_date DATE NOT NULL,
        start_time TIME NOT NULL,
        end_time TIME NOT NULL,
        base_price DECIMAL(10,2) NOT NULL CHECK (base_price >= 0),
        discount_applied DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (discount_applied >= 0),
        final_price DECIMAL(10,2) NOT NULL CHECK (final_price >= 0),
        created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        expires_at DATETIME2 NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'Active' 
            CHECK (status IN ('Active', 'Expired', 'Converted', 'Released')),
        CONSTRAINT FK_SlotHold_User FOREIGN KEY (user_id) 
            REFERENCES dbo.[user](user_id),
        CONSTRAINT FK_SlotHold_Court FOREIGN KEY (court_id) 
            REFERENCES dbo.[court](court_id),
        CONSTRAINT CK_SlotHold_Times CHECK (end_time > start_time)
    );

    PRINT 'Created table dbo.[slot_hold]';
END
ELSE
BEGIN
    PRINT 'Table dbo.[slot_hold] already exists.';
END
GO

-- 2. Indexes for [slot_hold]
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_SlotHold_CourtDateStatus' AND object_id = OBJECT_ID('dbo.slot_hold'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_SlotHold_CourtDateStatus
    ON dbo.[slot_hold] (court_id, play_date, status, expires_at)
    INCLUDE (user_id, start_time, end_time, final_price);

    PRINT 'Created index IX_SlotHold_CourtDateStatus';
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_SlotHold_UserStatus' AND object_id = OBJECT_ID('dbo.slot_hold'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_SlotHold_UserStatus
    ON dbo.[slot_hold] (user_id, status);

    PRINT 'Created index IX_SlotHold_UserStatus';
END
GO

-- 3. Update FK on [booking] to reference [user] so Members, Coaches, and Admins can book
IF EXISTS (
    SELECT 1 FROM sys.foreign_keys 
    WHERE name = 'FK_Booking_Member' 
      AND OBJECT_NAME(referenced_object_id) = 'member'
)
BEGIN
    ALTER TABLE dbo.[booking] DROP CONSTRAINT FK_Booking_Member;
    ALTER TABLE dbo.[booking] ADD CONSTRAINT FK_Booking_Member 
        FOREIGN KEY (member_id) REFERENCES dbo.[user](user_id);
    PRINT 'Updated FK_Booking_Member to reference dbo.[user](user_id)';
END
ELSE IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_Booking_Member')
BEGIN
    ALTER TABLE dbo.[booking] ADD CONSTRAINT FK_Booking_Member 
        FOREIGN KEY (member_id) REFERENCES dbo.[user](user_id);
    PRINT 'Added FK_Booking_Member referencing dbo.[user](user_id)';
END
GO

-- 4. Safety net: Filtered unique index on [booking] (court_id, play_date, start_time) WHERE status = 'confirmed'
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_Booking_Court_Slot_Confirmed' AND object_id = OBJECT_ID('dbo.booking'))
BEGIN
    CREATE UNIQUE NONCLUSTERED INDEX UQ_Booking_Court_Slot_Confirmed
    ON dbo.[booking] (court_id, play_date, start_time)
    WHERE status = 'confirmed';

    PRINT 'Created filtered unique index UQ_Booking_Court_Slot_Confirmed';
END
ELSE
BEGIN
    PRINT 'Index UQ_Booking_Court_Slot_Confirmed already exists.';
END
GO

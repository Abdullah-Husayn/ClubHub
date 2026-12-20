-- ============================================================================
-- Script: 003_memberships_and_bookings.sql
-- Description: Creates tables for membership plans, subscriptions, and court bookings.
-- Database: Microsoft SQL Server (T-SQL)
-- ============================================================================

-- 1. Table: [membership_plan]
-- Subscription offerings with duration in months and booking discount percentage.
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

-- 2. Table: [member_membership] (Relationship: Subscribe In)
-- Connects Member to Membership Plan.
-- Rule: A member has at most ONE active membership plan at a time.
-- Attributes: start_date, end_date (derived = start_date + duration_months).
IF OBJECT_ID('dbo.[member_membership]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[member_membership] (
        subscription_id INT IDENTITY(1,1) PRIMARY KEY,
        member_id INT NOT NULL,
        plan_id INT NOT NULL,
        start_date DATE NOT NULL DEFAULT CAST(GETUTCDATE() AS DATE),
        end_date DATE NOT NULL,                        -- Derived from plan duration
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

-- 3. Table: [booking]
-- Reservation of a court by a user for a date and time slot.
-- Attributes:
--   - The requested duration is used to calculate end_time and is not stored.
--   - final_price is derived: base_price - discount_applied
--   - discount_applied is calculated at booking time from member's active membership plan
IF OBJECT_ID('dbo.[booking]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[booking] (
        booking_id INT IDENTITY(1,1) PRIMARY KEY,
        member_id INT NOT NULL,
        court_id INT NOT NULL,
        play_date DATE NOT NULL,
        start_time TIME(0) NOT NULL,
        end_time TIME(0) NOT NULL,                     -- Derived: start_time + duration
        base_price DECIMAL(10,2) NOT NULL CHECK (base_price >= 0),
        discount_applied DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (discount_applied >= 0),
        final_price DECIMAL(10,2) NOT NULL CHECK (final_price >= 0), -- Derived: base - discount
        status VARCHAR(20) NOT NULL DEFAULT 'confirmed'
            CHECK (status IN ('confirmed', 'cancelled', 'completed')),
        CONSTRAINT CK_Booking_Times CHECK (end_time > start_time),
        booked_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_Booking_Member FOREIGN KEY (member_id)
            REFERENCES dbo.[user](user_id),
        CONSTRAINT FK_Booking_Court FOREIGN KEY (court_id) 
            REFERENCES dbo.[court](court_id)
    );
END
GO

-- A member cannot confirm two bookings for the same court and start time.
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_Booking_Court_Slot_Confirmed' AND object_id = OBJECT_ID('dbo.booking'))
    CREATE UNIQUE NONCLUSTERED INDEX UQ_Booking_Court_Slot_Confirmed
        ON dbo.[booking] (court_id, play_date, start_time)
        WHERE status = 'confirmed';
GO

-- A cancellation row exists only for a booking that has been cancelled.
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

-- Wallet activity is stored as a ledger; current balances remain on dbo.[user].
IF OBJECT_ID('dbo.wallet_transaction', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.wallet_transaction (
        transaction_id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL,
        amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
        type VARCHAR(30) NOT NULL CHECK (type IN (
            'earning', 'withdrawal', 'topup', 'booking_fee', 'booking_refund',
            'membership_fee', 'tournament_fee'
        )),
        description NVARCHAR(255) NULL,
        created_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_WalletTx_User FOREIGN KEY (user_id)
            REFERENCES dbo.[user](user_id) ON DELETE CASCADE
    );
END
GO

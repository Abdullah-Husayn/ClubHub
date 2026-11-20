-- ============================================================================
-- Script: 003_coach_dashboard_seed.sql
-- Description: Seeds realistic live database data for Coach Dashboard:
--              programs, sessions, trainees, ratings, notifications, and wallet.
-- Database: Microsoft SQL Server (T-SQL)
-- ============================================================================

-- 1. Ensure Coach Availability Columns Exist
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'coach' AND COLUMN_NAME = 'availability_days')
BEGIN
    ALTER TABLE dbo.coach ADD availability_days NVARCHAR(200) NULL DEFAULT 'Sunday,Monday,Tuesday,Wednesday,Thursday';
END

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'coach' AND COLUMN_NAME = 'availability_start_time')
BEGIN
    ALTER TABLE dbo.coach ADD availability_start_time VARCHAR(10) NULL DEFAULT '09:00';
END

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'coach' AND COLUMN_NAME = 'availability_end_time')
BEGIN
    ALTER TABLE dbo.coach ADD availability_end_time VARCHAR(10) NULL DEFAULT '17:00';
END

-- 2. Ensure Wallet Transactions Table Exists
IF OBJECT_ID('dbo.[wallet_transaction]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[wallet_transaction] (
        transaction_id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL,
        amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
        type VARCHAR(30) NOT NULL CHECK (type IN ('earning', 'withdrawal', 'topup', 'booking_fee', 'booking_refund', 'membership_fee')),
        status VARCHAR(20) NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'pending', 'rejected')),
        description NVARCHAR(255) NULL,
        description_ar NVARCHAR(255) NULL,
        created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_WalletTx_User FOREIGN KEY (user_id) 
            REFERENCES dbo.[user](user_id) ON DELETE CASCADE
    );
END

-- 3. Ensure Session Attendance Table Exists
IF OBJECT_ID('dbo.[session_attendance]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[session_attendance] (
        program_id INT NOT NULL,
        session_number INT NOT NULL,
        member_id INT NOT NULL,
        present BIT NOT NULL,
        rating INT NULL CHECK (rating >= 1 AND rating <= 5),
        confirmed_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_SessionAttendance PRIMARY KEY (program_id, session_number, member_id),
        CONSTRAINT FK_Att_Session FOREIGN KEY (program_id, session_number) 
            REFERENCES dbo.[training_session](program_id, session_number) ON DELETE CASCADE,
        CONSTRAINT FK_Att_Member FOREIGN KEY (member_id) 
            REFERENCES dbo.[member](user_id)
    );
END

-- 4. Update training_program status CHECK constraint if needed
DECLARE @chkName NVARCHAR(256);
SELECT @chkName = name FROM sys.check_constraints 
WHERE parent_object_id = OBJECT_ID('dbo.training_program') AND definition LIKE '%status%';

IF @chkName IS NOT NULL AND @chkName NOT LIKE '%pending%'
BEGIN
    DECLARE @dropSql NVARCHAR(500) = N'ALTER TABLE dbo.training_program DROP CONSTRAINT ' + QUOTENAME(@chkName);
    EXEC sp_executesql @dropSql;
    
    ALTER TABLE dbo.training_program 
    ADD CONSTRAINT CK_TrainingProgram_Status 
    CHECK (status IN ('active', 'completed', 'cancelled', 'upcoming', 'pending'));
END

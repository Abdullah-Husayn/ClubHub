-- ============================================================================
-- Script: 006_notifications.sql
-- Description: Creates tables for notifications and user notifications.
-- Database: Microsoft SQL Server (T-SQL)
-- ============================================================================

-- 1. Table: [notification]
-- Messages sent to users (booking confirmation, program schedule change, etc.)
-- Relationship 'Concern': A notification concerns a training session (optional).
IF OBJECT_ID('dbo.[notification]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[notification] (
        notification_id INT IDENTITY(1,1) PRIMARY KEY,
        message NVARCHAR(500) NOT NULL,
        type VARCHAR(50) NOT NULL,                    -- e.g. 'booking', 'session_rescheduled', 'maintenance'
        session_program_id INT NULL,
        session_number INT NULL,
        sent_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_Notification_TrainingSession FOREIGN KEY (session_program_id, session_number) 
            REFERENCES dbo.[training_session](program_id, session_number) ON DELETE SET NULL
    );
END
GO

-- 2. Table: [user_notification] (Relationship: Receive)
-- Users receive notifications.
IF OBJECT_ID('dbo.[user_notification]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[user_notification] (
        notification_id INT NOT NULL,
        user_id INT NOT NULL,
        is_read BIT NOT NULL DEFAULT 0,
        read_at DATETIME2 NULL,
        CONSTRAINT PK_UserNotification PRIMARY KEY (notification_id, user_id),
        CONSTRAINT FK_UN_Notification FOREIGN KEY (notification_id) 
            REFERENCES dbo.[notification](notification_id) ON DELETE CASCADE,
        CONSTRAINT FK_UN_User FOREIGN KEY (user_id) 
            REFERENCES dbo.[user](user_id) ON DELETE CASCADE
    );
END
GO

-- ============================================================================
-- Script: 004_training_programs.sql
-- Description: Creates tables for training programs, sessions, enrollments, and ratings.
-- Database: Microsoft SQL Server (T-SQL)
-- ============================================================================

-- 1. Table: [training_program]
-- Coaching program created by a coach with a title, price, capacity, and dates.
-- Relationship 'Create / Modify': Coach creates and modifies training programs.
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
            CHECK (status IN ('active', 'completed', 'cancelled', 'upcoming', 'pending')),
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

-- 2. Table: [training_session] (Weak Entity)
-- Identifying relationship 'Consists Of': Training Program consists of its sessions.
-- Cannot exist without Training Program.
-- Primary Key is composite: (program_id, session_number) where session_number is partial key.
-- Relationship 'Is Played In': A training session is played in a court.
IF OBJECT_ID('dbo.[training_session]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[training_session] (
        program_id INT NOT NULL,
        session_number INT NOT NULL,                  -- Partial key
        court_id INT NOT NULL,
        session_date DATE NOT NULL,
        start_time TIME(0) NOT NULL,
        end_time TIME(0) NOT NULL,
        amount_paid DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (amount_paid >= 0),
        status VARCHAR(20) NOT NULL DEFAULT 'scheduled'
            CHECK (status IN ('scheduled', 'completed', 'cancelled', 'rescheduled')),
        CONSTRAINT PK_TrainingSession PRIMARY KEY (program_id, session_number),
        CONSTRAINT FK_Session_Program FOREIGN KEY (program_id) 
            REFERENCES dbo.[training_program](program_id) ON DELETE CASCADE,
        CONSTRAINT FK_Session_Court FOREIGN KEY (court_id)
            REFERENCES dbo.[court](court_id),
        CONSTRAINT CK_TrainingSession_Times CHECK (end_time > start_time)
    );
END
GO

-- Attendance depends on training_session, so create it after the session table.
IF OBJECT_ID('dbo.[session_attendance]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[session_attendance] (
        program_id INT NOT NULL,
        session_number INT NOT NULL,
        member_id INT NOT NULL,
        present BIT NOT NULL,
        confirmed_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_SessionAttendance PRIMARY KEY (program_id, session_number, member_id),
        CONSTRAINT FK_Att_Session FOREIGN KEY (program_id, session_number)
            REFERENCES dbo.[training_session](program_id, session_number) ON DELETE CASCADE,
        CONSTRAINT FK_Att_Member FOREIGN KEY (member_id)
            REFERENCES dbo.[member](user_id)
    );
END
GO

-- 3. Table: [program_enrollment] (Relationship: Enroll In)
-- Member enrolls in a training program.
-- Attributes: enrollment_date, amount_paid.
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

-- 4. Table: [coach_rating] (Relationship: Rates)
-- A member rates a coach after finishing a training program.
-- Attributes: score (1-5), comment.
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

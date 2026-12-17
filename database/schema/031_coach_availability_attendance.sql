-- Adds coach availability and attendance support to existing databases.
IF OBJECT_ID(N'dbo.coach', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH(N'dbo.coach', N'availability_days') IS NULL
        ALTER TABLE dbo.coach ADD availability_days NVARCHAR(200) NULL CONSTRAINT DF_coach_availability_days DEFAULT N'Sunday,Monday,Tuesday,Wednesday,Thursday';
    IF COL_LENGTH(N'dbo.coach', N'availability_start_time') IS NULL
        ALTER TABLE dbo.coach ADD availability_start_time VARCHAR(10) NULL CONSTRAINT DF_coach_availability_start_time DEFAULT '09:00';
    IF COL_LENGTH(N'dbo.coach', N'availability_end_time') IS NULL
        ALTER TABLE dbo.coach ADD availability_end_time VARCHAR(10) NULL CONSTRAINT DF_coach_availability_end_time DEFAULT '17:00';
END;
GO
IF OBJECT_ID(N'dbo.training_program', N'U') IS NOT NULL
BEGIN
    DECLARE @status_constraint SYSNAME;
    SELECT TOP (1) @status_constraint = cc.name FROM sys.check_constraints cc
    WHERE cc.parent_object_id = OBJECT_ID(N'dbo.training_program') AND cc.definition LIKE N'%status%';
    IF @status_constraint IS NOT NULL AND @status_constraint NOT LIKE N'%pending%'
    BEGIN
        EXEC(N'ALTER TABLE dbo.training_program DROP CONSTRAINT ' + QUOTENAME(@status_constraint));
        ALTER TABLE dbo.training_program ADD CONSTRAINT CK_TrainingProgram_Status
            CHECK (status IN (''active'', ''completed'', ''cancelled'', ''upcoming'', ''pending''));
    END;
END;
GO
IF OBJECT_ID(N'dbo.training_session', N'U') IS NOT NULL AND OBJECT_ID(N'dbo.session_attendance', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.session_attendance (
        program_id INT NOT NULL, session_number INT NOT NULL, member_id INT NOT NULL, present BIT NOT NULL,
        confirmed_at DATETIME2(0) NOT NULL CONSTRAINT DF_SessionAttendance_ConfirmedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_SessionAttendance PRIMARY KEY (program_id, session_number, member_id),
        CONSTRAINT FK_Att_Session FOREIGN KEY (program_id, session_number) REFERENCES dbo.training_session(program_id, session_number) ON DELETE CASCADE,
        CONSTRAINT FK_Att_Member FOREIGN KEY (member_id) REFERENCES dbo.[member](user_id)
    );
END;
GO

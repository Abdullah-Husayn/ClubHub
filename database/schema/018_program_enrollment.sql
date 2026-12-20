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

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

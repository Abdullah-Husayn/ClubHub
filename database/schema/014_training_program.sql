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
            CONSTRAINT CK_TrainingProgram_Status CHECK (status IN ('active', 'completed', 'cancelled', 'upcoming', 'pending', 'in_progress')),
        CONSTRAINT FK_Program_Coach FOREIGN KEY (coach_id) 
            REFERENCES dbo.[coach](user_id),
        CONSTRAINT UQ_TrainingProgram_Coach_Title UNIQUE (coach_id, title),
        CONSTRAINT CK_Program_Dates CHECK (end_date >= start_date)
    );
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID('dbo.training_program')
      AND name = 'CK_TrainingProgram_Status'
)
BEGIN
    DECLARE @status_check_name sysname;
    SELECT TOP (1) @status_check_name = name
    FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID('dbo.training_program')
      AND parent_column_id = COLUMNPROPERTY(OBJECT_ID('dbo.training_program'), 'status', 'ColumnId');
    IF @status_check_name IS NOT NULL
    BEGIN
        DECLARE @drop_status_check NVARCHAR(300) = N'ALTER TABLE dbo.training_program DROP CONSTRAINT ' + QUOTENAME(@status_check_name);
        EXEC sys.sp_executesql @drop_status_check;
    END;
    ALTER TABLE dbo.training_program ADD CONSTRAINT CK_TrainingProgram_Status
        CHECK (status IN ('active', 'completed', 'cancelled', 'upcoming', 'pending', 'in_progress'));
END;
GO

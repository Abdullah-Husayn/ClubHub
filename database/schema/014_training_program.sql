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

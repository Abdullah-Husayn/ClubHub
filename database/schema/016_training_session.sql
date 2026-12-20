IF OBJECT_ID('dbo.[training_session]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[training_session] (
        program_id INT NOT NULL,
        session_number INT NOT NULL,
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

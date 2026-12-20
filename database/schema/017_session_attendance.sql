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

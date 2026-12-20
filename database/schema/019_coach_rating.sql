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

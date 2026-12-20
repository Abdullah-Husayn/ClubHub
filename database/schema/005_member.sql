IF OBJECT_ID('dbo.[member]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[member] (
        user_id INT PRIMARY KEY,
        CONSTRAINT FK_Member_User FOREIGN KEY (user_id) 
            REFERENCES dbo.[user](user_id) ON DELETE CASCADE
    );
END
GO

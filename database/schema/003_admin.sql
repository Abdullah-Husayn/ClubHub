IF OBJECT_ID('dbo.[admin]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[admin] (
        user_id INT PRIMARY KEY,
        hire_date DATE NOT NULL DEFAULT CAST(GETUTCDATE() AS DATE),
        salary DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        hired_by_admin_id INT NULL,
        CONSTRAINT FK_Admin_User FOREIGN KEY (user_id) 
            REFERENCES dbo.[user](user_id) ON DELETE CASCADE,
        CONSTRAINT FK_Admin_HiredBy FOREIGN KEY (hired_by_admin_id) 
            REFERENCES dbo.[admin](user_id)
    );
END
GO

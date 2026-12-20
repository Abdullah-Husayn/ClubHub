IF OBJECT_ID('dbo.[coach]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[coach] (
        user_id INT PRIMARY KEY,
        bio NVARCHAR(500) NULL,
        sport_id INT NULL,
        availability_days NVARCHAR(200) NULL DEFAULT N'Sunday,Monday,Tuesday,Wednesday,Thursday',
        availability_start_time VARCHAR(10) NULL DEFAULT '09:00',
        availability_end_time VARCHAR(10) NULL DEFAULT '17:00',
        is_accepted BIT NOT NULL DEFAULT 0,
        accepted_by_admin_id INT NULL,
        accepted_at DATETIME2(0) NULL,
        CONSTRAINT FK_Coach_User FOREIGN KEY (user_id) 
            REFERENCES dbo.[user](user_id) ON DELETE CASCADE,
        CONSTRAINT FK_Coach_Sport FOREIGN KEY (sport_id) 
            REFERENCES dbo.sport(sport_id) ON DELETE SET NULL,
        CONSTRAINT FK_Coach_AcceptedBy FOREIGN KEY (accepted_by_admin_id) 
            REFERENCES dbo.[admin](user_id)
    );
END
GO

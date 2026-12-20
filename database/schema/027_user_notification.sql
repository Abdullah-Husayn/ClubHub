IF OBJECT_ID('dbo.[user_notification]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[user_notification] (
        notification_id INT NOT NULL,
        user_id INT NOT NULL,
        is_read BIT NOT NULL DEFAULT 0,
        read_at DATETIME2(0) NULL,
        CONSTRAINT PK_UserNotification PRIMARY KEY (notification_id, user_id),
        CONSTRAINT FK_UN_Notification FOREIGN KEY (notification_id) 
            REFERENCES dbo.[notification](notification_id) ON DELETE CASCADE,
        CONSTRAINT FK_UN_User FOREIGN KEY (user_id) 
            REFERENCES dbo.[user](user_id) ON DELETE CASCADE
    );
END
GO

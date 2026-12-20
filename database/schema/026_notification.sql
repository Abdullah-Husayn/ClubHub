IF OBJECT_ID('dbo.[notification]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[notification] (
        notification_id INT IDENTITY(1,1) PRIMARY KEY,
        message NVARCHAR(500) NOT NULL,
        type VARCHAR(50) NOT NULL,
        sent_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

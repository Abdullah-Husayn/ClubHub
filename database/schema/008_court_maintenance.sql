IF OBJECT_ID('dbo.[court_maintenance]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[court_maintenance] (
        maintenance_id INT IDENTITY(1,1) PRIMARY KEY,
        court_id INT NOT NULL,
        admin_id INT NOT NULL,
        start_date DATETIME2(0) NOT NULL,
        end_date DATETIME2(0) NOT NULL,
        reason NVARCHAR(255) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'scheduled'
            CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
        scheduled_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_Maintenance_Court FOREIGN KEY (court_id) 
            REFERENCES dbo.[court](court_id) ON DELETE CASCADE,
        CONSTRAINT FK_Maintenance_Admin FOREIGN KEY (admin_id) 
            REFERENCES dbo.[admin](user_id),
        CONSTRAINT CK_Maintenance_Dates CHECK (end_date > start_date)
    );
END
GO

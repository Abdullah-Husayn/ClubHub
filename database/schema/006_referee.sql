IF OBJECT_ID('dbo.[referee]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[referee] (
        referee_id INT IDENTITY(1,1) PRIMARY KEY,
        first_name NVARCHAR(50) NOT NULL,
        last_name NVARCHAR(50) NOT NULL,
        phone VARCHAR(25) NOT NULL,
        salary DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        is_available BIT NOT NULL DEFAULT 1,
        sport_id INT NOT NULL,
        CONSTRAINT FK_Referee_Sport FOREIGN KEY (sport_id) 
            REFERENCES dbo.sport(sport_id)
    );
END
GO

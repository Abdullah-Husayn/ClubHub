IF OBJECT_ID('dbo.[court]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[court] (
        court_id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(100) NOT NULL,
        sport_id INT NOT NULL,
        price_per_hour DECIMAL(10,2) NOT NULL CHECK (price_per_hour >= 0),
        status VARCHAR(20) NOT NULL DEFAULT 'available' 
            CHECK (status IN ('available', 'maintenance', 'closed')),
        CONSTRAINT FK_Court_Sport FOREIGN KEY (sport_id) 
            REFERENCES dbo.sport(sport_id)
    );
END
GO

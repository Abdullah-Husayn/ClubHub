IF OBJECT_ID('dbo.sport', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.sport (
        sport_id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(50) NOT NULL UNIQUE
    );
END
GO

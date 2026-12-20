IF OBJECT_ID('dbo.[referee]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[referee] (
        referee_id INT IDENTITY(1,1) PRIMARY KEY,
        first_name NVARCHAR(50) NOT NULL,
        last_name NVARCHAR(50) NOT NULL,
        phone VARCHAR(25) NOT NULL,
        salary DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        sport_id INT NOT NULL,
        CONSTRAINT FK_Referee_Sport FOREIGN KEY (sport_id) 
            REFERENCES dbo.sport(sport_id)
    );
END
GO

IF COL_LENGTH('dbo.referee', 'is_available') IS NOT NULL
BEGIN
    DECLARE @availability_default sysname;
    SELECT @availability_default = dc.name
    FROM sys.default_constraints dc
    JOIN sys.columns c ON c.object_id = dc.parent_object_id AND c.column_id = dc.parent_column_id
    WHERE dc.parent_object_id = OBJECT_ID('dbo.referee') AND c.name = 'is_available';
    IF @availability_default IS NOT NULL
    BEGIN
        DECLARE @drop_availability_default NVARCHAR(300) = N'ALTER TABLE dbo.referee DROP CONSTRAINT ' + QUOTENAME(@availability_default);
        EXEC sys.sp_executesql @drop_availability_default;
    END;
    ALTER TABLE dbo.referee DROP COLUMN is_available;
END;
GO

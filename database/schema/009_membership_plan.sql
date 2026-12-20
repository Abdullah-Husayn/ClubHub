IF OBJECT_ID('dbo.[membership_plan]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[membership_plan] (
        plan_id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(100) NOT NULL UNIQUE,
        price DECIMAL(10,2) NOT NULL CHECK (price >= 0),
        duration_months INT NOT NULL CHECK (duration_months > 0),
        discount_percentage DECIMAL(5,2) NOT NULL 
            CHECK (discount_percentage >= 0 AND discount_percentage <= 100)
    );
END
GO

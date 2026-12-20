IF OBJECT_ID('dbo.[user]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[user] (
        user_id INT IDENTITY(1,1) PRIMARY KEY,
        user_name VARCHAR(50) NULL,
        password_hash VARCHAR(255) NOT NULL,
        first_name NVARCHAR(50) NULL,
        last_name NVARCHAR(50) NULL,
        email VARCHAR(100) NOT NULL UNIQUE,
        phone VARCHAR(25) NULL,
        wallet_balance DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        user_type VARCHAR(10) NOT NULL CHECK (user_type IN ('admin', 'coach', 'member')),
        created_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.[user]') AND name = 'UX_user_user_name')
    CREATE UNIQUE INDEX UX_user_user_name ON dbo.[user](user_name) WHERE user_name IS NOT NULL;
GO

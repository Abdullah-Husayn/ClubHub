IF OBJECT_ID('dbo.wallet_transaction', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.wallet_transaction (
        transaction_id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL,
        amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
        type VARCHAR(30) NOT NULL CHECK (type IN ('earning', 'withdrawal', 'topup', 'booking_fee', 'booking_refund', 'membership_fee')),
        status VARCHAR(20) NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'pending', 'rejected')),
        description NVARCHAR(255) NULL,
        description_ar NVARCHAR(255) NULL,
        created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_WalletTx_User FOREIGN KEY (user_id) REFERENCES dbo.[user](user_id) ON DELETE CASCADE
    );
END;
GO

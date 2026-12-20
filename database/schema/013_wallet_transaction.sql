IF OBJECT_ID('dbo.wallet_transaction', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.wallet_transaction (
        transaction_id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL,
        amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
        type VARCHAR(30) NOT NULL CHECK (type IN (
            'earning', 'withdrawal', 'topup', 'booking_fee', 'booking_refund',
            'membership_fee', 'tournament_fee', 'tournament_fee_income', 'tournament_refund',
            'tournament_prize', 'tournament_prize_reserve', 'tournament_prize_release'
        )),
        description NVARCHAR(255) NULL,
        created_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_WalletTx_User FOREIGN KEY (user_id)
            REFERENCES dbo.[user](user_id) ON DELETE CASCADE
    );
END
GO

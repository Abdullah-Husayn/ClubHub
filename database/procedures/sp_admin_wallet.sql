CREATE OR ALTER PROCEDURE dbo.sp_admin_wallet_adjust
    @admin_id INT,
    @amount DECIMAL(10,2),
    @action VARCHAR(10),
    @note NVARCHAR(150) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_id)
    BEGIN ROLLBACK; THROW 51004, 'Admin account not found.', 1; END;
    IF @action = 'remove' AND (SELECT wallet_balance FROM dbo.[user] WITH (UPDLOCK, ROWLOCK) WHERE user_id = @admin_id) < @amount
    BEGIN ROLLBACK; THROW 51003, 'Insufficient wallet balance.', 1; END;
    UPDATE dbo.[user] SET wallet_balance = wallet_balance + CASE WHEN @action = 'add' THEN @amount ELSE -@amount END
    WHERE user_id = @admin_id;
    INSERT INTO dbo.wallet_transaction (user_id, amount, type, status, description)
    VALUES (@admin_id, @amount, CASE WHEN @action = 'add' THEN 'topup' ELSE 'withdrawal' END, 'completed',
        COALESCE(NULLIF(@note, N''), CASE WHEN @action = 'add' THEN N'Admin wallet credit' ELSE N'Admin wallet debit' END));
    COMMIT;
    SELECT wallet_balance FROM dbo.[user] WHERE user_id = @admin_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_admin_wallet_history
    @admin_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT transaction_id, amount, type, status, description, created_at
    FROM dbo.wallet_transaction
    WHERE user_id = @admin_id
    ORDER BY created_at DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_coach_wallet_topup
    @coach_id INT,
    @amount DECIMAL(10,2)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @amount IS NULL OR @amount <= 0
        THROW 51051, 'INVALID_AMOUNT', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.[coach] WHERE user_id = @coach_id)
        THROW 51052, 'COACH_NOT_FOUND', 1;

    BEGIN TRANSACTION;

    UPDATE dbo.[user] WITH (ROWLOCK)
    SET wallet_balance = wallet_balance + @amount
    WHERE user_id = @coach_id;

    INSERT INTO dbo.wallet_transaction
        (user_id, amount, type, status, description)
    VALUES
        (@coach_id, @amount, 'topup', 'completed', N'Wallet top-up');

    DECLARE @transaction_id INT = CONVERT(INT, SCOPE_IDENTITY());
    DECLARE @new_balance DECIMAL(10,2);
    SELECT @new_balance = wallet_balance FROM dbo.[user] WHERE user_id = @coach_id;

    COMMIT TRANSACTION;

    SELECT
        @transaction_id AS transaction_id,
        @coach_id AS coach_id,
        @amount AS amount,
        @new_balance AS new_balance,
        CONVERT(VARCHAR(10), SYSUTCDATETIME(), 23) AS tx_date;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_admin_wallet_adjust
    @admin_id INT,
    @amount DECIMAL(10,2),
    @action VARCHAR(10),
    @note NVARCHAR(150) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @amount <= 0 OR @action NOT IN ('add', 'remove')
        THROW 51005, 'Invalid wallet adjustment.', 1;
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
    DECLARE @transaction_id INT = CONVERT(INT, SCOPE_IDENTITY());
    COMMIT;
    SELECT wt.transaction_id, wt.user_id, wt.amount, wt.type, wt.status, wt.description, wt.created_at,
           u.wallet_balance
    FROM dbo.wallet_transaction wt
    JOIN dbo.[user] u ON u.user_id = wt.user_id
    WHERE wt.transaction_id = @transaction_id;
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

CREATE OR ALTER PROCEDURE dbo.sp_admin_wallet_edit
    @admin_id INT,
    @transaction_id INT,
    @amount DECIMAL(10,2),
    @note NVARCHAR(150) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @amount <= 0 THROW 51005, 'Invalid wallet adjustment.', 1;

    BEGIN TRANSACTION;
    BEGIN TRY
        IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_id)
            THROW 51004, 'Admin account not found.', 1;

        DECLARE @wallet_balance DECIMAL(10,2);
        SELECT @wallet_balance = wallet_balance
        FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
        WHERE user_id = @admin_id;

        DECLARE @old_amount DECIMAL(10,2);
        DECLARE @type VARCHAR(30);
        SELECT @old_amount = amount, @type = type
        FROM dbo.wallet_transaction WITH (UPDLOCK, HOLDLOCK)
        WHERE transaction_id = @transaction_id AND user_id = @admin_id;

        IF @type IS NULL THROW 51006, 'Wallet transaction not found.', 1;
        IF @type NOT IN ('topup', 'withdrawal') THROW 51007, 'This wallet transaction cannot be edited.', 1;

        DECLARE @balance_delta DECIMAL(10,2) =
            CASE WHEN @type = 'topup' THEN @amount - @old_amount ELSE @old_amount - @amount END;
        IF @wallet_balance + @balance_delta < 0
            THROW 51008, 'The wallet balance is too low for this edit.', 1;

        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance + @balance_delta
        WHERE user_id = @admin_id;

        UPDATE dbo.wallet_transaction
        SET amount = @amount,
            description = COALESCE(NULLIF(LTRIM(RTRIM(@note)), N''),
                CASE WHEN @type = 'topup' THEN N'Admin wallet credit' ELSE N'Admin wallet debit' END)
        WHERE transaction_id = @transaction_id AND user_id = @admin_id;

        COMMIT TRANSACTION;

        SELECT wt.transaction_id, wt.user_id, wt.amount, wt.type, wt.status,
               wt.description, wt.created_at, u.wallet_balance
        FROM dbo.wallet_transaction wt
        JOIN dbo.[user] u ON u.user_id = wt.user_id
        WHERE wt.transaction_id = @transaction_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_admin_wallet_delete
    @admin_id INT,
    @transaction_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRANSACTION;
    BEGIN TRY
        IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_id)
            THROW 51004, 'Admin account not found.', 1;

        DECLARE @wallet_balance DECIMAL(10,2);
        SELECT @wallet_balance = wallet_balance
        FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
        WHERE user_id = @admin_id;

        DECLARE @amount DECIMAL(10,2);
        DECLARE @type VARCHAR(30);
        SELECT @amount = amount, @type = type
        FROM dbo.wallet_transaction WITH (UPDLOCK, HOLDLOCK)
        WHERE transaction_id = @transaction_id AND user_id = @admin_id;

        IF @type IS NULL THROW 51006, 'Wallet transaction not found.', 1;
        IF @type NOT IN ('topup', 'withdrawal') THROW 51007, 'This wallet transaction cannot be deleted.', 1;

        DECLARE @balance_delta DECIMAL(10,2) =
            CASE WHEN @type = 'topup' THEN -@amount ELSE @amount END;
        IF @wallet_balance + @balance_delta < 0
            THROW 51008, 'The wallet balance is too low to delete this credit.', 1;

        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance + @balance_delta
        WHERE user_id = @admin_id;

        DELETE FROM dbo.wallet_transaction
        WHERE transaction_id = @transaction_id AND user_id = @admin_id;

        COMMIT TRANSACTION;
        SELECT @transaction_id AS transaction_id, @admin_id AS user_id,
               @wallet_balance + @balance_delta AS wallet_balance;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

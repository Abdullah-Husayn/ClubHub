-- Purpose: Atomically add funds to the authenticated coach's internal wallet,
--          record the wallet transaction, and notify the coach.
-- Parameters: @coach_id, @amount.
-- Tables touched: user, coach, wallet_transaction, notification, user_notification.
-- Caller: POST /api/coach/wallet/topup.
CREATE OR ALTER PROCEDURE dbo.sp_coach_wallet_topup
    @coach_id INT,
    @amount DECIMAL(10,2)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @amount IS NULL OR @amount <= 0 OR @amount > 99999999.99
        THROW 51020, 'INVALID_AMOUNT', 1;

    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @new_balance DECIMAL(10,2);
        SELECT @new_balance = wallet_balance
        FROM dbo.[user] AS u WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.coach AS co ON co.user_id = u.user_id
        WHERE u.user_id = @coach_id;

        IF @new_balance IS NULL THROW 51021, 'COACH_NOT_FOUND', 1;

        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance + @amount
        WHERE user_id = @coach_id;
        SET @new_balance = @new_balance + @amount;

        INSERT INTO dbo.wallet_transaction
            (user_id, amount, type, status, description, description_ar)
        VALUES
            (@coach_id, @amount, 'topup', 'completed',
             N'Coach wallet top-up', NULL);
        DECLARE @transaction_id INT = CONVERT(INT, SCOPE_IDENTITY());

        DECLARE @message NVARCHAR(500) = CONCAT(
            N'Your wallet was topped up by ', FORMAT(@amount, 'N2'), N' EGP.');
        INSERT INTO dbo.notification (message, type, sent_at)
        VALUES (@message, 'wallet', SYSUTCDATETIME());

        DECLARE @notification_id INT = CONVERT(INT, SCOPE_IDENTITY());
        INSERT INTO dbo.user_notification (notification_id, user_id, is_read)
        VALUES (@notification_id, @coach_id, 0);

        COMMIT TRANSACTION;
        SELECT @transaction_id AS transaction_id, @amount AS amount,
               @new_balance AS wallet_balance,
               N'Coach wallet top-up' AS description,
               CAST(NULL AS NVARCHAR(255)) AS description_ar,
               SYSUTCDATETIME() AS created_at;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

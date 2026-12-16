-- Purpose: Search member and coach wallet owners and atomically credit a selected wallet.
-- Parameters: @search_text for search; @admin_id, @target_user_id, @amount, @note for credit.
-- Tables touched: user, admin, member, coach, wallet_transaction, notification, user_notification.
-- Caller: GET/POST /api/wallet/admin/users and /api/wallet/admin/credit (admin only).
CREATE OR ALTER PROCEDURE dbo.sp_admin_wallet_users
    @search_text NVARCHAR(100) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT TOP (50)
        u.user_id,
        COALESCE(NULLIF(LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))), N''), u.user_name, u.email) AS full_name,
        u.user_name,
        u.email,
        u.user_type AS role,
        u.wallet_balance
    FROM dbo.[user] u
    WHERE u.user_type IN ('member', 'coach')
      AND (@search_text IS NULL OR @search_text = N''
           OR CONCAT(u.first_name, N' ', u.last_name) LIKE N'%' + @search_text + N'%'
           OR u.user_name LIKE '%' + @search_text + '%'
           OR u.email LIKE '%' + @search_text + '%')
    ORDER BY full_name, u.user_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_admin_credit_wallet
    @admin_id INT,
    @target_user_id INT,
    @amount DECIMAL(10,2),
    @note NVARCHAR(150) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @amount <= 0 THROW 51005, 'INVALID_AMOUNT', 1;

    BEGIN TRANSACTION;
    BEGIN TRY
        IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_id)
            THROW 51004, 'ADMIN_NOT_FOUND', 1;
        IF NOT EXISTS (SELECT 1 FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
                       WHERE user_id = @target_user_id AND user_type IN ('member', 'coach'))
            THROW 51006, 'WALLET_USER_NOT_FOUND', 1;

        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance + @amount
        WHERE user_id = @target_user_id;

        INSERT INTO dbo.wallet_transaction (user_id, amount, type, status, description, description_ar)
        VALUES (@target_user_id, @amount, 'topup', 'completed',
            CONCAT(N'Wallet credit by club admin', CASE WHEN NULLIF(@note, N'') IS NULL THEN N'' ELSE CONCAT(N': ', @note) END),
            CONCAT(N'إضافة رصيد بواسطة إدارة النادي', CASE WHEN NULLIF(@note, N'') IS NULL THEN N'' ELSE CONCAT(N': ', @note) END));
        DECLARE @transaction_id INT = CONVERT(INT, SCOPE_IDENTITY());

        DECLARE @message NVARCHAR(500) = CONCAT(N'Club admin added ', FORMAT(@amount, 'N2'),
            N' EGP to your wallet.', CASE WHEN NULLIF(@note, N'') IS NULL THEN N'' ELSE CONCAT(N' Note: ', @note) END);
        INSERT INTO dbo.notification (message, type, sent_at)
        VALUES (@message, 'wallet', SYSUTCDATETIME());
        DECLARE @notification_id INT = CONVERT(INT, SCOPE_IDENTITY());
        INSERT INTO dbo.user_notification (notification_id, user_id, is_read)
        VALUES (@notification_id, @target_user_id, 0);

        COMMIT TRANSACTION;
        SELECT u.user_id, u.wallet_balance, wt.transaction_id, wt.amount, wt.description, wt.created_at
        FROM dbo.[user] u
        JOIN dbo.wallet_transaction wt ON wt.user_id = u.user_id
        WHERE u.user_id = @target_user_id AND wt.transaction_id = @transaction_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_cancel_coach_training_session
    @coach_id INT,
    @program_id INT,
    @session_number INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    DECLARE @now DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time');
    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @amount DECIMAL(10,2), @court_name NVARCHAR(100), @session_date DATE, @start TIME;
        SELECT @amount = ts.amount_paid, @court_name = c.name, @session_date = ts.session_date, @start = ts.start_time
        FROM dbo.training_session ts WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.training_program tp ON tp.program_id = ts.program_id AND tp.coach_id = @coach_id
        JOIN dbo.court c ON c.court_id = ts.court_id
        WHERE ts.program_id = @program_id AND ts.session_number = @session_number AND ts.status = 'scheduled';
        IF @amount IS NULL THROW 51011, 'SESSION_NOT_CANCELLABLE', 1;
        IF CAST(CONCAT(@session_date, ' ', CONVERT(VARCHAR(8), @start, 108)) AS DATETIME2(0)) <= @now
            THROW 51012, 'SESSION_ALREADY_STARTED', 1;

        UPDATE dbo.training_session SET status = 'cancelled'
        WHERE program_id = @program_id AND session_number = @session_number;
        IF @amount > 0
        BEGIN
            UPDATE dbo.[user] SET wallet_balance = wallet_balance + @amount WHERE user_id = @coach_id;
            INSERT INTO dbo.wallet_transaction(user_id, amount, type, description)
            VALUES (@coach_id, @amount, 'booking_refund', CONCAT(N'Refund: cancelled training session at ', @court_name));
        END;
        INSERT INTO dbo.notification(message, type, sent_at)
        VALUES (CONCAT(N'Training session cancelled. ', FORMAT(@amount, 'N2'), N' EGP refunded to your wallet.'), 'wallet', SYSUTCDATETIME());
        DECLARE @notification_id INT = CONVERT(INT, SCOPE_IDENTITY());
        INSERT INTO dbo.user_notification(notification_id, user_id, is_read) VALUES (@notification_id, @coach_id, 0);
        COMMIT TRANSACTION;
        SELECT @amount AS amount_refunded, wallet_balance
        FROM dbo.[user] WHERE user_id = @coach_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

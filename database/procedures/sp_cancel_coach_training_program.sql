CREATE OR ALTER PROCEDURE dbo.sp_cancel_coach_training_program
    @coach_id INT,
    @program_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    EXEC dbo.sp_sync_training_program_status;
    DECLARE @now DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time');
    BEGIN TRANSACTION;
    BEGIN TRY
        IF NOT EXISTS (SELECT 1 FROM dbo.training_program WITH (UPDLOCK, HOLDLOCK)
            WHERE program_id = @program_id AND coach_id = @coach_id AND status <> 'cancelled')
            THROW 51001, 'PROGRAM_NOT_FOUND', 1;

        DECLARE @refund DECIMAL(10,2) = 0;
        SELECT @refund = COALESCE(SUM(ts.amount_paid), 0)
        FROM dbo.training_session ts WITH (UPDLOCK, HOLDLOCK)
        WHERE ts.program_id = @program_id AND ts.status = 'scheduled'
          AND CAST(CONCAT(ts.session_date, ' ', CONVERT(VARCHAR(8), ts.start_time, 108)) AS DATETIME2(0)) > @now;

        UPDATE dbo.training_session
        SET status = CASE WHEN CAST(CONCAT(session_date, ' ', CONVERT(VARCHAR(8), start_time, 108)) AS DATETIME2(0)) > @now
                          THEN 'cancelled' ELSE 'completed' END
        WHERE program_id = @program_id AND status = 'scheduled';
        DECLARE @cancelled_at DATETIME2 = SYSUTCDATETIME();
        INSERT dbo.program_cancellation(program_id, cancelled_at) VALUES(@program_id, @cancelled_at);
        UPDATE dbo.training_program
        SET status = 'cancelled'
        WHERE program_id = @program_id AND coach_id = @coach_id;

        IF @refund > 0
        BEGIN
            UPDATE dbo.[user] SET wallet_balance = wallet_balance + @refund WHERE user_id = @coach_id;
            INSERT INTO dbo.wallet_transaction(user_id, amount, type, description)
            VALUES (@coach_id, @refund, 'booking_refund', N'Refund: cancelled future training sessions');
        END;
        INSERT INTO dbo.notification(message, type, sent_at)
        VALUES (CONCAT(N'Training program cancelled. ', FORMAT(@refund, 'N2'), N' EGP refunded for remaining sessions.'), 'wallet', SYSUTCDATETIME());
        DECLARE @notification_id INT = CONVERT(INT, SCOPE_IDENTITY());
        INSERT INTO dbo.user_notification(notification_id, user_id, is_read) VALUES (@notification_id, @coach_id, 0);
        COMMIT TRANSACTION;
        SELECT @refund AS amount_refunded, wallet_balance FROM dbo.[user] WHERE user_id = @coach_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

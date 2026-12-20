-- ============================================================================
-- Procedure: sp_cancel_booking (COMPLEX STORED PROCEDURE)
-- Purpose: Cancels a confirmed court booking and refunds the EXACT amount actually paid.
-- Rules:
--   - Refund follows the amount actually paid (final_price), NOT base_price.
--   - Refund is credited back to the user's internal wallet.
--   - Booking status updated to 'cancelled'.
-- Parameters:
--   @booking_id  INT
--   @user_id     INT (The member or admin requesting cancellation)
-- Output: Returns cancellation confirmation and updated wallet balance.
-- Tables Touched: [booking], booking_cancellation, [user], wallet_transaction
-- ============================================================================

CREATE OR ALTER PROCEDURE dbo.sp_cancel_booking
    @booking_id INT,
    @user_id    INT,
    @cancellation_reason NVARCHAR(255) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    -- 1. Fetch booking details
    DECLARE @member_id INT;
    DECLARE @final_price DECIMAL(10,2);
    DECLARE @status VARCHAR(20);
    DECLARE @play_date DATE;
    DECLARE @court_name NVARCHAR(100);

    SELECT 
        @member_id = b.member_id,
        @final_price = b.final_price,
        @status = b.status,
        @play_date = b.play_date,
        @court_name = c.name
    FROM dbo.[booking] b
    JOIN dbo.[court] c ON c.court_id = b.court_id
    WHERE b.booking_id = @booking_id;

    IF @member_id IS NULL
    BEGIN
        THROW 52001, 'BOOKING_NOT_FOUND', 1;
    END

    -- 2. Authorization check: must be the booking owner or an admin
    IF @member_id <> @user_id AND NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @user_id)
    BEGIN
        THROW 52002, 'UNAUTHORIZED_CANCELLATION', 1;
    END

    -- 3. Check booking status
    IF @status <> 'confirmed'
    BEGIN
        THROW 52003, 'BOOKING_NOT_ACTIVE', 1;
    END

    -- 4. Atomic Cancellation & Refund
    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @cancelled_at DATETIME2 = SYSUTCDATETIME();

        -- Mark booking as cancelled
        UPDATE dbo.[booking]
        SET status = 'cancelled'
        WHERE booking_id = @booking_id;

        INSERT INTO dbo.booking_cancellation
            (booking_id, cancelled_at)
        VALUES
            (@booking_id, @cancelled_at);

        -- Refund the amount actually paid to the member's wallet
        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance + @final_price
        WHERE user_id = @member_id;

        IF @final_price > 0
        BEGIN
            INSERT INTO dbo.wallet_transaction
                (user_id, amount, type, description)
            VALUES
                (@member_id, @final_price, 'booking_refund',
                 CONCAT(N'Court booking refund: ', @court_name));
        END;

        IF @cancellation_reason = N'maintenance' AND @member_id <> @user_id
        BEGIN
            DECLARE @notification_id INT;
            INSERT INTO dbo.[notification] (message, type, sent_at)
            VALUES (
                CONCAT(N'Your booking at ', @court_name,
                    N' on ', CONVERT(NVARCHAR(10), @play_date, 23),
                    N' was cancelled because the court is scheduled for maintenance. ',
                    FORMAT(@final_price, 'N2'), N' EGP was refunded to your wallet.'),
                'booking', SYSUTCDATETIME()
            );
            SET @notification_id = SCOPE_IDENTITY();

            INSERT INTO dbo.[user_notification] (notification_id, user_id, is_read)
            VALUES (@notification_id, @member_id, 0);
        END;

        COMMIT TRANSACTION;

        -- Return result
        SELECT 
            b.booking_id,
            c.name AS court_name,
            b.status,
            bc.cancelled_at,
            u.wallet_balance AS updated_wallet_balance
        FROM dbo.[booking] b
        JOIN dbo.[court] c ON c.court_id = b.court_id
        JOIN dbo.booking_cancellation bc ON bc.booking_id = b.booking_id
        JOIN dbo.[user] u ON b.member_id = u.user_id
        WHERE b.booking_id = @booking_id;

    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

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

    SELECT 
        @member_id = member_id,
        @final_price = final_price,
        @status = status,
        @play_date = play_date
    FROM dbo.[booking]
    WHERE booking_id = @booking_id;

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
            (booking_id, cancelled_at, refund_amount, reason)
        VALUES
            (@booking_id, @cancelled_at, @final_price, NULLIF(LTRIM(RTRIM(@cancellation_reason)), N''));

        -- Refund the amount actually paid to the member's wallet
        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance + @final_price
        WHERE user_id = @member_id;

        IF @final_price > 0
        BEGIN
            INSERT INTO dbo.wallet_transaction
                (user_id, amount, type, status, description, description_ar)
            VALUES
                (@member_id, @final_price, 'booking_refund', 'completed',
                 CONCAT(N'Booking #', @booking_id, N' cancellation refund'),
                 CONCAT(N'استرداد إلغاء الحجز #', @booking_id));
        END;

        IF @cancellation_reason = N'maintenance' AND @member_id <> @user_id
        BEGIN
            DECLARE @notification_id INT;
            INSERT INTO dbo.[notification] (message, type, sent_at)
            VALUES (
                CONCAT(N'Your court booking #', @booking_id,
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
            b.status,
            bc.cancelled_at,
            @final_price AS refunded_amount,
            u.wallet_balance AS updated_wallet_balance
        FROM dbo.[booking] b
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

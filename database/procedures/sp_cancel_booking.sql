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
-- Tables Touched: [booking], [user]
-- ============================================================================

CREATE OR ALTER PROCEDURE dbo.sp_cancel_booking
    @booking_id INT,
    @user_id    INT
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
        -- Mark booking as cancelled
        UPDATE dbo.[booking]
        SET 
            status = 'cancelled',
            cancelled_at = SYSUTCDATETIME()
        WHERE booking_id = @booking_id;

        -- Refund the amount actually paid to the member's wallet
        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance + @final_price
        WHERE user_id = @member_id;

        COMMIT TRANSACTION;

        -- Return result
        SELECT 
            b.booking_id,
            b.status,
            b.cancelled_at,
            @final_price AS refunded_amount,
            u.wallet_balance AS updated_wallet_balance
        FROM dbo.[booking] b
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

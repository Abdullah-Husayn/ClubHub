IF OBJECT_ID('dbo.booking_cancellation', 'U') IS NULL
   OR OBJECT_ID('dbo.wallet_transaction', 'U') IS NULL
   OR OBJECT_ID('dbo.booking', 'U') IS NULL
BEGIN
    ;THROW 51031, 'BOOKING_REFUND_BACKFILL_SCHEMA_MISSING', 1;
END;
GO

SET XACT_ABORT ON;

BEGIN TRANSACTION;
BEGIN TRY
    INSERT INTO dbo.wallet_transaction
        (user_id, amount, type, status, description, description_ar)
    SELECT
        b.member_id,
        b.final_price,
        'booking_refund',
        'completed',
        CONCAT(N'Booking #', b.booking_id, N' cancellation refund'),
        CONCAT(N'استرداد إلغاء الحجز #', b.booking_id)
    FROM dbo.booking_cancellation bc
    JOIN dbo.[booking] b ON b.booking_id = bc.booking_id
    WHERE b.final_price > 0
      AND NOT EXISTS (
          SELECT 1
          FROM dbo.wallet_transaction wt
          WHERE wt.user_id = b.member_id
            AND wt.type = 'booking_refund'
            AND wt.description = CONCAT(N'Booking #', b.booking_id, N' cancellation refund')
      );

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

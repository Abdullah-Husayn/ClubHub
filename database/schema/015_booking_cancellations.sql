-- Store cancellation details only for bookings that were cancelled.
IF OBJECT_ID('dbo.booking_cancellation', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.booking_cancellation (
        booking_id INT NOT NULL PRIMARY KEY,
        cancelled_at DATETIME2 NOT NULL,
        refund_amount DECIMAL(10,2) NOT NULL
            CONSTRAINT CK_BookingCancellation_Refund CHECK (refund_amount >= 0),
        reason NVARCHAR(255) NULL,
        CONSTRAINT FK_BookingCancellation_Booking FOREIGN KEY (booking_id)
            REFERENCES dbo.[booking](booking_id) ON DELETE CASCADE
    );
END
GO

-- Preserve known cancellation history before removing the optional column from booking.
IF COL_LENGTH('dbo.booking', 'cancelled_at') IS NOT NULL
BEGIN
    EXEC sys.sp_executesql N'
        IF EXISTS (
            SELECT 1
            FROM dbo.[booking]
            WHERE status = ''cancelled'' AND cancelled_at IS NULL
        )
        BEGIN
            ;THROW 51030, ''CANCELLED_BOOKING_MISSING_TIMESTAMP'', 1;
        END;

        INSERT INTO dbo.booking_cancellation (booking_id, cancelled_at, refund_amount)
        SELECT b.booking_id, b.cancelled_at, b.final_price
        FROM dbo.[booking] b
        WHERE b.status = ''cancelled''
          AND NOT EXISTS (
              SELECT 1
              FROM dbo.booking_cancellation bc
              WHERE bc.booking_id = b.booking_id
          );

        ALTER TABLE dbo.[booking] DROP COLUMN cancelled_at;
    ';
END
GO

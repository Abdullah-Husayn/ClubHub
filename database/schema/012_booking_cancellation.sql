IF OBJECT_ID('dbo.booking_cancellation', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.booking_cancellation (
        booking_id INT NOT NULL PRIMARY KEY,
        cancelled_at DATETIME2(0) NOT NULL,
        CONSTRAINT FK_BookingCancellation_Booking FOREIGN KEY (booking_id)
            REFERENCES dbo.[booking](booking_id) ON DELETE CASCADE
    );
END
GO

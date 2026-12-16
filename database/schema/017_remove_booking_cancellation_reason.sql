IF OBJECT_ID('dbo.booking_cancellation', 'U') IS NOT NULL
   AND COL_LENGTH('dbo.booking_cancellation', 'reason') IS NOT NULL
BEGIN
    ALTER TABLE dbo.booking_cancellation DROP COLUMN reason;
END;
GO

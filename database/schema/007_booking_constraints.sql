-- Ensure bookings reference the common user record and prevent duplicate starts.
IF OBJECT_ID('dbo.[booking]', 'U') IS NOT NULL
BEGIN
    IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Booking_Member'
          AND OBJECT_NAME(referenced_object_id) = 'member'
    )
    BEGIN
        ALTER TABLE dbo.[booking] DROP CONSTRAINT FK_Booking_Member;
        ALTER TABLE dbo.[booking] ADD CONSTRAINT FK_Booking_Member
            FOREIGN KEY (member_id) REFERENCES dbo.[user](user_id);
    END
    ELSE IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_Booking_Member')
        ALTER TABLE dbo.[booking] ADD CONSTRAINT FK_Booking_Member
            FOREIGN KEY (member_id) REFERENCES dbo.[user](user_id);

    IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'UQ_Booking_Court_Slot_Confirmed'
          AND object_id = OBJECT_ID('dbo.booking')
    )
        CREATE UNIQUE NONCLUSTERED INDEX UQ_Booking_Court_Slot_Confirmed
            ON dbo.[booking] (court_id, play_date, start_time)
            WHERE status = 'confirmed';
END;

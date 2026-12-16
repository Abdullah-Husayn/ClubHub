-- Remove the court-booking referee relationship. Referee assignments remain
-- available for tournament matches. Safe to run repeatedly.
IF OBJECT_ID('dbo.[booking]', 'U') IS NOT NULL
BEGIN
    IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE parent_object_id = OBJECT_ID('dbo.[booking]')
          AND name = 'FK_Booking_Referee'
    )
        ALTER TABLE dbo.[booking] DROP CONSTRAINT FK_Booking_Referee;

    IF COL_LENGTH('dbo.[booking]', 'referee_id') IS NOT NULL
        ALTER TABLE dbo.[booking] DROP COLUMN referee_id;
END;

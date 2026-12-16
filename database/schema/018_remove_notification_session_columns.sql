IF OBJECT_ID('dbo.notification', 'U') IS NOT NULL
BEGIN
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    BEGIN TRY
        IF EXISTS (
            SELECT 1
            FROM sys.foreign_keys
            WHERE parent_object_id = OBJECT_ID('dbo.notification')
              AND name = 'FK_Notification_TrainingSession'
        )
        BEGIN
            ALTER TABLE dbo.notification
                DROP CONSTRAINT FK_Notification_TrainingSession;
        END;

        IF COL_LENGTH('dbo.notification', 'session_program_id') IS NOT NULL
            ALTER TABLE dbo.notification DROP COLUMN session_program_id;

        IF COL_LENGTH('dbo.notification', 'session_number') IS NOT NULL
            ALTER TABLE dbo.notification DROP COLUMN session_number;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

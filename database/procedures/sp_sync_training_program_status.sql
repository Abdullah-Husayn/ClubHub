CREATE OR ALTER PROCEDURE dbo.sp_sync_training_program_status
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @today DATE = CONVERT(DATE, SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time');

    UPDATE dbo.training_program
    SET status = CASE
        WHEN @today < start_date THEN 'upcoming'
        WHEN @today > end_date THEN 'completed'
        ELSE 'in_progress'
    END
    WHERE status NOT IN ('cancelled', 'pending')
      AND status <> CASE
        WHEN @today < start_date THEN 'upcoming'
        WHEN @today > end_date THEN 'completed'
        ELSE 'in_progress'
      END;
END;
GO

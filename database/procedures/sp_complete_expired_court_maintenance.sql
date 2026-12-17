-- Purpose: Mark scheduled or active court maintenance complete after its end time.
-- Parameters: None.
-- Tables touched: court_maintenance.
-- Caller: Backend maintenance scheduler and maintenance read operations.
CREATE OR ALTER PROCEDURE dbo.sp_complete_expired_court_maintenance
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @now DATETIME2(0) = CONVERT(DATETIME2(0), SYSUTCDATETIME() AT TIME ZONE 'UTC' AT TIME ZONE 'Egypt Standard Time');

    UPDATE dbo.court_maintenance
    SET status = 'completed'
    WHERE status IN ('scheduled', 'in_progress')
      AND end_date <= @now;

    SELECT @@ROWCOUNT AS completed_count;
END;
GO

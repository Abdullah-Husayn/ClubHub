-- Purpose: Mark scheduled or active court maintenance complete after its end time.
-- Parameters: None.
-- Tables touched: court_maintenance.
-- Caller: Backend maintenance scheduler and maintenance read operations.
CREATE OR ALTER PROCEDURE dbo.sp_complete_expired_court_maintenance
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE dbo.court_maintenance
    SET status = 'completed'
    WHERE status IN ('scheduled', 'in_progress')
      AND end_date <= SYSUTCDATETIME();

    SELECT @@ROWCOUNT AS completed_count;
END;
GO

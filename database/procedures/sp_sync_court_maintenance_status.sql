-- Purpose: Keep stored maintenance status aligned with its scheduled time window.
-- Parameters: None.
-- Tables touched: court_maintenance.
-- Caller: Backend maintenance scheduler and maintenance read operations.
CREATE OR ALTER PROCEDURE dbo.sp_sync_court_maintenance_status
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @started_count INT = 0;

    UPDATE dbo.court_maintenance
    SET status = 'in_progress'
    WHERE status = 'scheduled'
      AND start_date <= SYSUTCDATETIME()
      AND end_date > SYSUTCDATETIME();
    SET @started_count = @@ROWCOUNT;

    UPDATE dbo.court_maintenance
    SET status = 'completed'
    WHERE status IN ('scheduled', 'in_progress')
      AND end_date <= SYSUTCDATETIME();

    SELECT @started_count + @@ROWCOUNT AS updated_count;
END;
GO

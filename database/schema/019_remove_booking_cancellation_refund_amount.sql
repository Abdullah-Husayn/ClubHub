-- Remove refund amount from booking cancellations; refunds are always the booking's final_price.
IF COL_LENGTH('dbo.booking_cancellation', 'refund_amount') IS NOT NULL
BEGIN
    DECLARE @constraint_name SYSNAME;
    SELECT @constraint_name = cc.name
    FROM sys.check_constraints cc
    JOIN sys.columns c
      ON c.object_id = cc.parent_object_id
     AND c.column_id = cc.parent_column_id
    WHERE cc.parent_object_id = OBJECT_ID('dbo.booking_cancellation')
      AND c.name = 'refund_amount';

    IF @constraint_name IS NOT NULL
        EXEC(N'ALTER TABLE dbo.booking_cancellation DROP CONSTRAINT [' + @constraint_name + N']');

    ALTER TABLE dbo.booking_cancellation DROP COLUMN refund_amount;
END
GO

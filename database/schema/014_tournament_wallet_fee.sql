-- Keep tournament entry fees visible in a member's wallet transaction history.
IF OBJECT_ID('dbo.wallet_transaction', 'U') IS NOT NULL
BEGIN
    DECLARE @type_constraint SYSNAME;
    SELECT TOP (1) @type_constraint = cc.name
    FROM sys.check_constraints cc
    WHERE cc.parent_object_id = OBJECT_ID('dbo.wallet_transaction')
      AND cc.definition LIKE '%membership_fee%';

    IF @type_constraint IS NOT NULL
    BEGIN
        DECLARE @drop_sql NVARCHAR(500);
        SET @drop_sql = N'ALTER TABLE dbo.wallet_transaction DROP CONSTRAINT ' + QUOTENAME(@type_constraint);
        EXEC sys.sp_executesql @drop_sql;
    END;

    IF NOT EXISTS (
        SELECT 1 FROM sys.check_constraints
        WHERE parent_object_id = OBJECT_ID('dbo.wallet_transaction')
          AND name = 'CK_wallet_transaction_type'
    )
    BEGIN
        ALTER TABLE dbo.wallet_transaction WITH CHECK
        ADD CONSTRAINT CK_wallet_transaction_type CHECK
            (type IN ('earning', 'withdrawal', 'topup', 'booking_fee', 'booking_refund', 'membership_fee', 'tournament_fee'));
    END;
END;
GO

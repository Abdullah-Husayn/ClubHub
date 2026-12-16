-- Add the optional Arabic wallet transaction description to existing databases.
IF OBJECT_ID('dbo.wallet_transaction', 'U') IS NOT NULL
   AND COL_LENGTH('dbo.wallet_transaction', 'description_ar') IS NULL
BEGIN
    ALTER TABLE dbo.wallet_transaction ADD description_ar NVARCHAR(255) NULL;
END;
GO

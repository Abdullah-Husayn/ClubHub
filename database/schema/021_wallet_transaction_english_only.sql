-- Wallet descriptions are stored in English and translated by the application.
IF OBJECT_ID('dbo.wallet_transaction', 'U') IS NOT NULL
   AND COL_LENGTH('dbo.wallet_transaction', 'description_ar') IS NOT NULL
BEGIN
    ALTER TABLE dbo.wallet_transaction DROP COLUMN description_ar;
END;
GO

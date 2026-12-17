IF OBJECT_ID('dbo.tournament', 'U') IS NOT NULL
   AND COL_LENGTH('dbo.tournament', 'format') IS NOT NULL
BEGIN
    ALTER TABLE dbo.tournament DROP COLUMN format;
END;
GO

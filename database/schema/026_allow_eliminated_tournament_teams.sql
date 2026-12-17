/* Teams keep their rows after elimination; NULL means they are no longer active in a tournament. */
ALTER TABLE dbo.team ALTER COLUMN tournament_id INT NULL;
GO

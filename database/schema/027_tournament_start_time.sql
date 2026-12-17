IF COL_LENGTH('dbo.tournament', 'start_time') IS NULL
BEGIN
    ALTER TABLE dbo.tournament
    ADD start_time TIME(0) NOT NULL
        CONSTRAINT DF_Tournament_StartTime DEFAULT ('18:00') WITH VALUES;
END;
GO

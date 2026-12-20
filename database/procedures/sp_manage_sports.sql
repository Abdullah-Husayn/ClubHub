CREATE OR ALTER PROCEDURE dbo.sp_create_sport
    @name NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.sport (name) VALUES (LTRIM(RTRIM(@name)));
    SELECT sport_id, name FROM dbo.sport WHERE sport_id = SCOPE_IDENTITY();
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_delete_sport
    @sport_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.sport WHERE sport_id = @sport_id)
    BEGIN
        SELECT CAST(0 AS BIT) AS removed;
        RETURN;
    END;

    BEGIN TRANSACTION;
    BEGIN TRY

        DELETE FROM dbo.[training_program]
        WHERE coach_id IN (SELECT user_id FROM dbo.coach WHERE sport_id = @sport_id);


        UPDATE dbo.[coach]
        SET sport_id = NULL
        WHERE sport_id = @sport_id;


        DELETE m
        FROM dbo.[match] m
        JOIN dbo.[tournament] t ON m.tournament_id = t.tournament_id
        WHERE t.sport_id = @sport_id;




        UPDATE dbo.[tournament] SET winner_team_id = NULL WHERE sport_id = @sport_id;
        DELETE FROM dbo.[tournament] WHERE sport_id = @sport_id;


        DELETE ts
        FROM dbo.[training_session] ts
        JOIN dbo.[court] c ON ts.court_id = c.court_id
        WHERE c.sport_id = @sport_id;


        DELETE b
        FROM dbo.[booking] b
        JOIN dbo.[court] c ON b.court_id = c.court_id
        WHERE c.sport_id = @sport_id;


        DELETE FROM dbo.[court] WHERE sport_id = @sport_id;
        DELETE FROM dbo.[referee] WHERE sport_id = @sport_id;


        DELETE FROM dbo.sport WHERE sport_id = @sport_id;

        COMMIT TRANSACTION;
        SELECT CAST(1 AS BIT) AS removed;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

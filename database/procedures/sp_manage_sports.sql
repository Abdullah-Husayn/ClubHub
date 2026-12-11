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
        -- 1. Detach coaches from this sport
        UPDATE dbo.[coach]
        SET sport_id = NULL
        WHERE sport_id = @sport_id;

        -- 2. Delete matches tied to tournaments, courts, or teams of this sport
        DELETE m
        FROM dbo.[match] m
        JOIN dbo.[tournament] t ON m.tournament_id = t.tournament_id
        WHERE t.sport_id = @sport_id;

        DELETE m
        FROM dbo.[match] m
        JOIN dbo.[court] c ON m.court_id = c.court_id
        WHERE c.sport_id = @sport_id;

        DELETE FROM dbo.[match]
        WHERE team1_id IN (SELECT team_id FROM dbo.[team] WHERE sport_id = @sport_id)
           OR team2_id IN (SELECT team_id FROM dbo.[team] WHERE sport_id = @sport_id)
           OR winner_team_id IN (SELECT team_id FROM dbo.[team] WHERE sport_id = @sport_id);

        -- 3. Delete tournaments and teams of this sport
        DELETE FROM dbo.[tournament] WHERE sport_id = @sport_id;
        DELETE FROM dbo.[team] WHERE sport_id = @sport_id;

        -- 4. Delete training sessions on courts of this sport, then training programs of this sport
        DELETE ts
        FROM dbo.[training_session] ts
        JOIN dbo.[court] c ON ts.court_id = c.court_id
        WHERE c.sport_id = @sport_id;

        DELETE FROM dbo.[training_program] WHERE sport_id = @sport_id;

        -- 5. Delete slot holds and bookings on courts of this sport
        DELETE sh
        FROM dbo.[slot_hold] sh
        JOIN dbo.[court] c ON sh.court_id = c.court_id
        WHERE c.sport_id = @sport_id;

        DELETE b
        FROM dbo.[booking] b
        JOIN dbo.[court] c ON b.court_id = c.court_id
        WHERE c.sport_id = @sport_id;

        -- 6. Delete courts (maintenance cascades) and referees of this sport
        DELETE FROM dbo.[court] WHERE sport_id = @sport_id;
        DELETE FROM dbo.[referee] WHERE sport_id = @sport_id;

        -- 7. Delete the sport itself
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

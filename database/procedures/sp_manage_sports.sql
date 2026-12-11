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
    IF NOT EXISTS (SELECT 1 FROM dbo.sport WHERE sport_id = @sport_id)
    BEGIN
        SELECT CAST(0 AS BIT) AS removed;
        RETURN;
    END;
    IF EXISTS (SELECT 1 FROM dbo.court WHERE sport_id = @sport_id)
       OR EXISTS (SELECT 1 FROM dbo.coach WHERE sport_id = @sport_id)
        THROW 51002, 'Sport is currently assigned.', 1;
    DELETE FROM dbo.sport WHERE sport_id = @sport_id;
    SELECT CAST(1 AS BIT) AS removed;
END;
GO

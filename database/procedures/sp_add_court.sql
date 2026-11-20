-- ============================================================================
-- Procedure: sp_add_court (SIMPLE STORED PROCEDURE)
-- Purpose: Adds a new sports court to the club system.
-- Parameters:
--   @name           NVARCHAR(100)
--   @sport_id       INT
--   @price_per_hour DECIMAL(10,2)
-- Output: Newly created court record.
-- Tables Touched: [court], [sport]
-- ============================================================================

CREATE OR ALTER PROCEDURE dbo.sp_add_court
    @name           NVARCHAR(100),
    @sport_id       INT,
    @price_per_hour DECIMAL(10,2)
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.sport WHERE sport_id = @sport_id)
    BEGIN
        THROW 56001, 'SPORT_NOT_FOUND', 1;
    END

    IF @price_per_hour < 0
    BEGIN
        THROW 56002, 'INVALID_PRICE', 1;
    END

    INSERT INTO dbo.[court] (
        name,
        sport_id,
        price_per_hour,
        status
    )
    VALUES (
        TRIM(@name),
        @sport_id,
        @price_per_hour,
        'available'
    );

    DECLARE @new_court_id INT = SCOPE_IDENTITY();

    SELECT 
        c.court_id,
        c.name,
        s.name AS sport_name,
        c.price_per_hour,
        c.status
    FROM dbo.[court] c
    JOIN dbo.sport s ON c.sport_id = s.sport_id
    WHERE c.court_id = @new_court_id;
END;
GO

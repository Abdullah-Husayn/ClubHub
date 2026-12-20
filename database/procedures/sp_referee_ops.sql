-- ============================================================================
-- Procedures: dbo.sp_referee_list, dbo.sp_referee_create, dbo.sp_referee_update
-- Purpose: List referees (with sport and assignment counts) and allow Admin
--          to add, edit, and toggle availability of referees.
-- Tables Touched: [referee], [sport], [match], [admin]
-- Caller: Backend referee API
-- ============================================================================

CREATE OR ALTER PROCEDURE dbo.sp_referee_list
    @sport_id       INT = NULL,
    @available_only BIT = 0
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        r.referee_id,
        r.first_name,
        r.last_name,
        LTRIM(RTRIM(CONCAT(r.first_name, N' ', r.last_name))) AS full_name,
        r.phone,
        r.salary,
        r.is_available,
        r.sport_id,
        s.name AS sport_name,
        0 AS scheduled_match_count
    FROM dbo.[referee] r
    JOIN dbo.sport s ON s.sport_id = r.sport_id
    WHERE (@sport_id IS NULL OR r.sport_id = @sport_id)
      AND (@available_only = 0 OR r.is_available = 1)
    ORDER BY s.name ASC, r.first_name ASC, r.last_name ASC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_referee_create
    @admin_user_id INT,
    @first_name    NVARCHAR(50),
    @last_name     NVARCHAR(50),
    @phone         VARCHAR(25),
    @salary        DECIMAL(10,2),
    @sport_id      INT,
    @is_available  BIT = 1
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_user_id)
        THROW 51400, 'UNAUTHORIZED_ADMIN', 1;

    SET @first_name = LTRIM(RTRIM(@first_name));
    SET @last_name = LTRIM(RTRIM(@last_name));
    SET @phone = LTRIM(RTRIM(@phone));

    IF NULLIF(@first_name, N'') IS NULL OR NULLIF(@last_name, N'') IS NULL OR NULLIF(@phone, '') IS NULL
        THROW 51401, 'VALIDATION_ERROR', 1;

    IF @salary < 0
        THROW 51402, 'INVALID_SALARY', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.sport WHERE sport_id = @sport_id)
        THROW 51403, 'SPORT_NOT_FOUND', 1;

    INSERT INTO dbo.[referee] (first_name, last_name, phone, salary, is_available, sport_id)
    VALUES (@first_name, @last_name, @phone, @salary, @is_available, @sport_id);

    DECLARE @referee_id INT = CONVERT(INT, SCOPE_IDENTITY());

    SELECT
        r.referee_id,
        r.first_name,
        r.last_name,
        LTRIM(RTRIM(CONCAT(r.first_name, N' ', r.last_name))) AS full_name,
        r.phone,
        r.salary,
        r.is_available,
        r.sport_id,
        s.name AS sport_name,
        0 AS scheduled_match_count
    FROM dbo.[referee] r
    JOIN dbo.sport s ON s.sport_id = r.sport_id
    WHERE r.referee_id = @referee_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_referee_update
    @admin_user_id INT,
    @referee_id    INT,
    @first_name    NVARCHAR(50) = NULL,
    @last_name     NVARCHAR(50) = NULL,
    @phone         VARCHAR(25) = NULL,
    @salary        DECIMAL(10,2) = NULL,
    @sport_id      INT = NULL,
    @is_available  BIT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_user_id)
        THROW 51400, 'UNAUTHORIZED_ADMIN', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.[referee] WHERE referee_id = @referee_id)
        THROW 51404, 'REFEREE_NOT_FOUND', 1;

    IF @sport_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.sport WHERE sport_id = @sport_id)
        THROW 51403, 'SPORT_NOT_FOUND', 1;

    IF @salary IS NOT NULL AND @salary < 0
        THROW 51402, 'INVALID_SALARY', 1;

    UPDATE dbo.[referee]
    SET
        first_name = COALESCE(NULLIF(LTRIM(RTRIM(@first_name)), N''), first_name),
        last_name = COALESCE(NULLIF(LTRIM(RTRIM(@last_name)), N''), last_name),
        phone = COALESCE(NULLIF(LTRIM(RTRIM(@phone)), ''), phone),
        salary = COALESCE(@salary, salary),
        sport_id = COALESCE(@sport_id, sport_id),
        is_available = COALESCE(@is_available, is_available)
    WHERE referee_id = @referee_id;

    SELECT
        r.referee_id,
        r.first_name,
        r.last_name,
        LTRIM(RTRIM(CONCAT(r.first_name, N' ', r.last_name))) AS full_name,
        r.phone,
        r.salary,
        r.is_available,
        r.sport_id,
        s.name AS sport_name,
        0 AS scheduled_match_count
    FROM dbo.[referee] r
    JOIN dbo.sport s ON s.sport_id = r.sport_id
    WHERE r.referee_id = @referee_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_referee_delete
    @admin_user_id INT,
    @referee_id INT
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_user_id)
        THROW 51400, 'UNAUTHORIZED_ADMIN', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.[referee] WHERE referee_id = @referee_id)
        THROW 51404, 'REFEREE_NOT_FOUND', 1;
    -- Match history remains intact; the optional referee assignment is cleared.
    UPDATE dbo.[match] SET referee_id = NULL WHERE referee_id = @referee_id;
    DELETE FROM dbo.[referee] WHERE referee_id = @referee_id;
    SELECT @referee_id AS deleted_referee_id;
END;
GO

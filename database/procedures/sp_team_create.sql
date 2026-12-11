-- ============================================================================
-- Procedure: dbo.sp_team_create
-- Purpose: Create a team and make its creator the leader and first member.
-- Parameters: @name NVARCHAR(100), @sport_id INT, @member_id INT
-- Tables Touched: [member], [team], [team_member], [user]
-- Caller: Backend team API (member)
-- ============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_team_create
    @name      NVARCHAR(100),
    @sport_id  INT,
    @member_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    SET @name = LTRIM(RTRIM(@name));
    IF NULLIF(@name, N'') IS NULL
        THROW 51201, 'TEAM_NAME_REQUIRED', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.[member] WHERE user_id = @member_id)
        THROW 51203, 'MEMBER_NOT_FOUND', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.sport WHERE sport_id = @sport_id)
        THROW 51204, 'SPORT_NOT_FOUND', 1;

    IF EXISTS (SELECT 1 FROM dbo.[team] WHERE LOWER(LTRIM(RTRIM(name))) = LOWER(@name))
        THROW 51202, 'TEAM_NAME_TAKEN', 1;

    BEGIN TRANSACTION;
    BEGIN TRY
        IF EXISTS (
            SELECT 1 FROM dbo.team_member tm WITH (UPDLOCK, HOLDLOCK)
            JOIN dbo.[team] t ON t.team_id = tm.team_id
            WHERE tm.member_id = @member_id AND t.sport_id = @sport_id
        )
            THROW 51220, 'SPORT_TEAM_MEMBERSHIP_EXISTS', 1;

        INSERT INTO dbo.[team] (name, created_by_member_id, head_member_id, sport_id, status)
        VALUES (@name, @member_id, @member_id, @sport_id, 'active');

        DECLARE @team_id INT = CONVERT(INT, SCOPE_IDENTITY());

        INSERT INTO dbo.[team_member] (team_id, member_id)
        VALUES (@team_id, @member_id);

        COMMIT TRANSACTION;

        SELECT
            t.team_id,
            t.name,
            t.created_by_member_id,
            t.sport_id,
            s.name AS sport_name,
            t.created_at,
            LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))) AS leader_name,
            CONVERT(BIT, 1) AS is_leader,
            CONVERT(BIT, 1) AS is_member,
            1 AS member_count
        FROM dbo.[team] t
        LEFT JOIN dbo.sport s ON s.sport_id = t.sport_id
        LEFT JOIN dbo.[user] u ON u.user_id = t.created_by_member_id
        WHERE t.team_id = @team_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

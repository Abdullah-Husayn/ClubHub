-- ============================================================================
-- Procedures: dbo.sp_team_join, dbo.sp_team_leave
-- Purpose: Add or remove a member from an existing team.
-- Parameters: @team_id INT, @member_id INT
-- Tables Touched: [member], [team], [team_member]
-- Caller: Backend team API (member)
-- ============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_team_join
    @team_id   INT,
    @member_id INT
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[member] WHERE user_id = @member_id)
        THROW 51210, 'MEMBER_NOT_FOUND', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.[team] WHERE team_id = @team_id)
        THROW 51211, 'TEAM_NOT_FOUND', 1;

    IF EXISTS (SELECT 1 FROM dbo.[team_member] WHERE team_id = @team_id AND member_id = @member_id)
        THROW 51212, 'ALREADY_TEAM_MEMBER', 1;

    INSERT INTO dbo.[team_member] (team_id, member_id)
    VALUES (@team_id, @member_id);

    SELECT
        tm.team_id,
        t.name AS team_name,
        tm.member_id,
        tm.joined_at
    FROM dbo.[team_member] tm
    JOIN dbo.[team] t ON t.team_id = tm.team_id
    WHERE tm.team_id = @team_id AND tm.member_id = @member_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_team_leave
    @team_id   INT,
    @member_id INT
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[team] WHERE team_id = @team_id)
        THROW 51211, 'TEAM_NOT_FOUND', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.[team_member] WHERE team_id = @team_id AND member_id = @member_id)
        THROW 51213, 'NOT_TEAM_MEMBER', 1;

    DECLARE @creator_id INT;
    SELECT @creator_id = created_by_member_id FROM dbo.[team] WHERE team_id = @team_id;

    IF @creator_id = @member_id AND EXISTS (
        SELECT 1 FROM dbo.[team_member] WHERE team_id = @team_id AND member_id <> @member_id
    )
        THROW 51214, 'LEADER_CANNOT_LEAVE_WITH_MEMBERS', 1;

    DELETE FROM dbo.[team_member]
    WHERE team_id = @team_id AND member_id = @member_id;

    SELECT @team_id AS team_id, @member_id AS member_id, 'left' AS status;
END;
GO

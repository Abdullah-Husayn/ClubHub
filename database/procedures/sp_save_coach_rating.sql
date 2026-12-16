-- ============================================================================
-- Procedure: sp_save_coach_rating
-- Purpose: Create or update the authenticated member's rating for a coach.
-- Parameters: @member_id, @coach_id, @score, @comment
-- Tables Touched: coach_rating, coach
-- Caller: Member data layer (POST /api/member/ratings)
-- ============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_save_coach_rating
    @member_id INT,
    @coach_id INT,
    @score INT,
    @comment NVARCHAR(500)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @score < 1 OR @score > 5
        THROW 50001, 'INVALID_SCORE', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM dbo.coach
        WHERE user_id = @coach_id AND is_accepted = 1
    )
        THROW 50002, 'COACH_NOT_FOUND', 1;

    BEGIN TRANSACTION;

    IF EXISTS (
        SELECT 1
        FROM dbo.coach_rating WITH (UPDLOCK, HOLDLOCK)
        WHERE member_id = @member_id AND coach_id = @coach_id
    )
    BEGIN
        UPDATE dbo.coach_rating
        SET score = @score,
            comment = @comment,
            created_at = SYSUTCDATETIME()
        WHERE member_id = @member_id AND coach_id = @coach_id;
    END
    ELSE
    BEGIN
        INSERT INTO dbo.coach_rating (member_id, coach_id, score, comment)
        VALUES (@member_id, @coach_id, @score, @comment);
    END

    COMMIT TRANSACTION;

    SELECT rating_id, member_id, coach_id, score, comment, created_at
    FROM dbo.coach_rating
    WHERE member_id = @member_id AND coach_id = @coach_id;
END;
GO

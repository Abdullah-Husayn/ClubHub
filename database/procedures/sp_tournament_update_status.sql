-- Legacy public status route currently supports cancellation only.
-- Keep all cancellation/refund behavior centralized in the tournament workflow.
CREATE OR ALTER PROCEDURE dbo.sp_tournament_update_status
    @admin_user_id INT,
    @tournament_id INT,
    @status VARCHAR(30),
    @winner_team_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @status <> 'cancelled' OR @winner_team_id IS NOT NULL
        THROW 51344, 'USE_ADMIN_TOURNAMENT_WORKSPACE', 1;
    EXEC dbo.sp_tournament_cancel @admin_user_id=@admin_user_id, @tournament_id=@tournament_id;
END;
GO

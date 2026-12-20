-- ============================================================================
-- Procedure: sp_delete_admin
-- Purpose: Allows only the Head Admin (hired_by_admin_id IS NULL) to remove
--          an existing non-head administrator account cleanly.
-- Parameters:
--   @requesting_admin_id  INT (Must be the Head Admin)
--   @target_admin_id      INT (The admin account to delete)
-- Tables Touched: [admin], [user], [coach], [court_maintenance], [team],
--                 [slot_hold], [booking]
-- Caller: Admin Module (DELETE /api/admin/admins/:adminId)
-- ============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_delete_admin
    @requesting_admin_id INT,
    @target_admin_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (
        SELECT 1
        FROM dbo.[admin]
        WHERE user_id = @requesting_admin_id
          AND hired_by_admin_id IS NULL
    )
        THROW 51021, 'UNAUTHORIZED_HEAD_ADMIN', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @target_admin_id)
        THROW 51023, 'ADMIN_NOT_FOUND', 1;

    IF @target_admin_id = @requesting_admin_id
       OR EXISTS (
           SELECT 1
           FROM dbo.[admin]
           WHERE user_id = @target_admin_id
             AND hired_by_admin_id IS NULL
       )
        THROW 51022, 'CANNOT_DELETE_HEAD_ADMIN', 1;

    DECLARE @deleted_email VARCHAR(100);
    SELECT @deleted_email = email
    FROM dbo.[user]
    WHERE user_id = @target_admin_id;

    BEGIN TRANSACTION;
    BEGIN TRY
        -- Reassign any admins hired by the removed admin to the Head Admin
        -- so hired_by_admin_id IS NULL stays unique to the Head Admin.
        UPDATE dbo.[admin]
        SET hired_by_admin_id = @requesting_admin_id
        WHERE hired_by_admin_id = @target_admin_id;

        UPDATE dbo.[coach]
        SET accepted_by_admin_id = NULL
        WHERE accepted_by_admin_id = @target_admin_id;

        UPDATE dbo.[court_maintenance]
        SET admin_id = @requesting_admin_id
        WHERE admin_id = @target_admin_id;

        -- Keep tournament ownership, cancellation history, and collected team
        -- fees valid when an administrator account is removed.
        UPDATE dbo.tournament_cancellation
        SET cancelled_by_admin_id = @requesting_admin_id
        WHERE cancelled_by_admin_id = @target_admin_id;

        UPDATE dbo.team
        SET fee_paid_to_admin_id = @requesting_admin_id
        WHERE fee_paid_to_admin_id = @target_admin_id;

        IF COL_LENGTH('dbo.team', 'reviewed_by_admin_id') IS NOT NULL
        BEGIN
            DECLARE @team_update_sql NVARCHAR(MAX) = N'
                UPDATE dbo.[team]
                SET reviewed_by_admin_id = NULL
                WHERE reviewed_by_admin_id = @target_admin_id;
            ';
            EXEC sys.sp_executesql
                @team_update_sql,
                N'@target_admin_id INT',
                @target_admin_id = @target_admin_id;
        END;

        IF OBJECT_ID('dbo.slot_hold', 'U') IS NOT NULL
        BEGIN
            DECLARE @slot_hold_delete_sql NVARCHAR(MAX) = N'
                DELETE FROM dbo.[slot_hold]
                WHERE user_id = @target_admin_id;
            ';
            EXEC sys.sp_executesql
                @slot_hold_delete_sql,
                N'@target_admin_id INT',
                @target_admin_id = @target_admin_id;
        END;

        DELETE FROM dbo.[booking]
        WHERE member_id = @target_admin_id;

        DELETE FROM dbo.[admin]
        WHERE user_id = @target_admin_id;

        DELETE FROM dbo.[user]
        WHERE user_id = @target_admin_id;

        COMMIT TRANSACTION;

        SELECT @target_admin_id AS deleted_user_id, @deleted_email AS email;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

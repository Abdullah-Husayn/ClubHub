-- Purpose: List notifications already addressed to an administrator.
-- Parameters: admin user_id.
-- Tables touched: admin, user_notification, notification.
-- Caller: GET /api/admin/notifications.
CREATE OR ALTER PROCEDURE dbo.sp_get_admin_notifications @admin_id INT AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_id)
        THROW 55301, 'UNAUTHORIZED_ADMIN', 1;
    SELECT TOP (100) n.notification_id, n.message, n.type, n.sent_at, un.is_read
    FROM dbo.user_notification un
    JOIN dbo.notification n ON n.notification_id = un.notification_id
    WHERE un.user_id = @admin_id
    ORDER BY n.sent_at DESC;
END;
GO

-- Purpose: Mark one or all of an administrator's notifications as read.
-- Parameters: admin user_id, optional notification_id.
-- Tables touched: admin, user_notification.
-- Caller: PATCH /api/admin/notifications/read.
CREATE OR ALTER PROCEDURE dbo.sp_mark_admin_notifications_read
    @admin_id INT, @notification_id INT = NULL AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_id)
        THROW 55301, 'UNAUTHORIZED_ADMIN', 1;
    UPDATE dbo.user_notification SET is_read = 1
    WHERE user_id = @admin_id AND (@notification_id IS NULL OR notification_id = @notification_id);
    SELECT @@ROWCOUNT AS updated_count;
END;
GO

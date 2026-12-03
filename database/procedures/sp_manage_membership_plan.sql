-- Purpose: Add or remove a membership plan from the catalog.
-- Parameters: action, plan_id, name, price, duration_months, discount_percentage.
-- Tables touched: membership_plan, member_membership.
-- Caller: Admin membership plan endpoints.
CREATE OR ALTER PROCEDURE dbo.sp_manage_membership_plan
    @action VARCHAR(10),
    @plan_id INT = NULL,
    @name NVARCHAR(100) = NULL,
    @price DECIMAL(10,2) = NULL,
    @duration_months INT = NULL,
    @discount_percentage DECIMAL(5,2) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @action = 'add'
    BEGIN
        IF NULLIF(LTRIM(RTRIM(@name)), N'') IS NULL OR @price < 0 OR @duration_months < 1 OR @discount_percentage < 0 OR @discount_percentage > 100
            THROW 55201, 'INVALID_PLAN', 1;
        INSERT dbo.membership_plan(name, price, duration_months, discount_percentage)
        VALUES(LTRIM(RTRIM(@name)), @price, @duration_months, @discount_percentage);
        SELECT plan_id, name, price, duration_months, discount_percentage
        FROM dbo.membership_plan WHERE plan_id = SCOPE_IDENTITY();
        RETURN;
    END;
    IF @action = 'remove'
    BEGIN
        IF EXISTS (SELECT 1 FROM dbo.member_membership WHERE plan_id = @plan_id)
            THROW 55202, 'PLAN_IN_USE', 1;
        DELETE dbo.membership_plan WHERE plan_id = @plan_id;
        SELECT @@ROWCOUNT AS removed;
        RETURN;
    END;
    THROW 55203, 'INVALID_ACTION', 1;
END;
GO

-- ============================================================================
-- Procedure: sp_subscribe_membership
-- Purpose: Subscribes a member to a membership plan.
-- Rules:
--   - A member has at most ONE active membership plan at a time.
--   - End Date is derived: start_date + duration_months.
--   - Deducts membership price from user's internal wallet.
-- Parameters:
--   @member_id INT
--   @plan_id   INT
-- Output: Returns subscription details.
-- Tables Touched: [member_membership], [membership_plan], [user]
-- ============================================================================

CREATE OR ALTER PROCEDURE dbo.sp_subscribe_membership
    @member_id INT,
    @plan_id   INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    -- 1. Validate Member
    IF NOT EXISTS (SELECT 1 FROM dbo.[member] WHERE user_id = @member_id)
    BEGIN
        THROW 53001, 'MEMBER_NOT_FOUND', 1;
    END

    -- 2. Validate Membership Plan
    DECLARE @plan_price DECIMAL(10,2);
    DECLARE @duration_months INT;
    DECLARE @plan_name NVARCHAR(100);

    SELECT 
        @plan_price = price,
        @duration_months = duration_months,
        @plan_name = name
    FROM dbo.[membership_plan]
    WHERE plan_id = @plan_id;

    IF @plan_price IS NULL
    BEGIN
        THROW 53002, 'PLAN_NOT_FOUND', 1;
    END

    -- 3. Rule: Member can have at most ONE active membership plan
    IF EXISTS (
        SELECT 1 FROM dbo.[member_membership]
        WHERE member_id = @member_id
          AND status = 'active'
          AND end_date >= CAST(GETUTCDATE() AS DATE)
    )
    BEGIN
        THROW 53003, 'ACTIVE_MEMBERSHIP_ALREADY_EXISTS', 1;
    END

    -- 4. Check Wallet Balance
    DECLARE @wallet_balance DECIMAL(10,2);
    SELECT @wallet_balance = wallet_balance FROM dbo.[user] WHERE user_id = @member_id;

    IF @wallet_balance < @plan_price
    BEGIN
        THROW 53004, 'INSUFFICIENT_WALLET_BALANCE', 1;
    END

    -- 5. Calculate Derived End Date
    DECLARE @start_date DATE = CAST(GETUTCDATE() AS DATE);
    DECLARE @end_date DATE = DATEADD(month, @duration_months, @start_date);

    -- 6. Atomic Transaction
    BEGIN TRANSACTION;
    BEGIN TRY
        -- Deduct plan price from wallet
        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance - @plan_price
        WHERE user_id = @member_id;

        -- Insert subscription
        INSERT INTO dbo.[member_membership] (
            member_id,
            plan_id,
            start_date,
            end_date,
            status
        )
        VALUES (
            @member_id,
            @plan_id,
            @start_date,
            @end_date,
            'active'
        );

        DECLARE @new_sub_id INT = SCOPE_IDENTITY();

        COMMIT TRANSACTION;

        SELECT 
            mm.subscription_id,
            p.name AS plan_name,
            p.discount_percentage,
            mm.start_date,
            mm.end_date,
            mm.status,
            u.wallet_balance AS updated_wallet_balance
        FROM dbo.[member_membership] mm
        JOIN dbo.[membership_plan] p ON mm.plan_id = p.plan_id
        JOIN dbo.[user] u ON mm.member_id = u.user_id
        WHERE mm.subscription_id = @new_sub_id;

    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

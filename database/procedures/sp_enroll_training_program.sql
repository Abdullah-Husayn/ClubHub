-- ============================================================================
-- Procedure: sp_enroll_training_program (COMPLEX STORED PROCEDURE)
-- Purpose: Enrolls a member in a training program.
-- Rules:
--   - Capacity limit: Rejects enrollment when program is full.
--   - Deducts program price from member's wallet.
--   - Credits coach's wallet with the earnings.
--   - Prevents duplicate enrollment in the same program.
-- Parameters:
--   @program_id INT
--   @member_id  INT
-- Output: Returns enrollment details and updated balances.
-- Tables Touched: [training_program], [program_enrollment], [user]
-- ============================================================================

CREATE OR ALTER PROCEDURE dbo.sp_enroll_training_program
    @program_id INT,
    @member_id  INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRANSACTION;
    BEGIN TRY
    -- 1. Validate Member
    IF NOT EXISTS (SELECT 1 FROM dbo.[member] WITH (UPDLOCK, HOLDLOCK) WHERE user_id = @member_id)
    BEGIN
        THROW 54001, 'MEMBER_NOT_FOUND', 1;
    END

    -- 2. Validate Program
    DECLARE @program_price DECIMAL(10,2);
    DECLARE @capacity INT;
    DECLARE @status VARCHAR(20);
    DECLARE @coach_id INT;
    DECLARE @discount_percentage DECIMAL(5,2) = 0.00;
    DECLARE @discount_applied DECIMAL(10,2) = 0.00;
    DECLARE @amount_paid DECIMAL(10,2);
    DECLARE @enrollment_date DATE = CAST(SYSUTCDATETIME() AS DATE);

    SELECT 
        @program_price = price,
        @capacity = capacity,
        @status = status,
        @coach_id = coach_id
    FROM dbo.[training_program] WITH (UPDLOCK, HOLDLOCK)
    WHERE program_id = @program_id;

    IF @program_price IS NULL
    BEGIN
        THROW 54002, 'PROGRAM_NOT_FOUND', 1;
    END

    IF @status NOT IN ('active', 'upcoming')
    BEGIN
        THROW 54003, 'PROGRAM_NOT_ACTIVE', 1;
    END

    -- 3. Check for Duplicate Enrollment
    IF EXISTS (
        SELECT 1 FROM dbo.[program_enrollment] WITH (UPDLOCK, HOLDLOCK)
        WHERE program_id = @program_id AND member_id = @member_id
    )
    BEGIN
        THROW 54004, 'ALREADY_ENROLLED', 1;
    END

    -- 4. Check Program Capacity
    DECLARE @current_enrolled INT;
    SELECT @current_enrolled = COUNT(*) 
    FROM dbo.[program_enrollment] WITH (UPDLOCK, HOLDLOCK)
    WHERE program_id = @program_id;

    IF @current_enrolled >= @capacity
    BEGIN
        THROW 54005, 'PROGRAM_CAPACITY_FULL', 1;
    END

    -- Apply the same active membership discount used for court bookings.
    SELECT TOP 1 @discount_percentage = p.discount_percentage
    FROM dbo.[member_membership] mm
    JOIN dbo.[membership_plan] p ON mm.plan_id = p.plan_id
    WHERE mm.member_id = @member_id
      AND mm.status = 'active'
      AND @enrollment_date BETWEEN mm.start_date AND mm.end_date
    ORDER BY p.discount_percentage DESC;

    SET @discount_applied = ROUND(@program_price * (@discount_percentage / 100.0), 2);
    SET @amount_paid = @program_price - @discount_applied;

    -- 5. Check Member Wallet Balance
    DECLARE @member_wallet DECIMAL(10,2);
    SELECT @member_wallet = wallet_balance FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK) WHERE user_id = @member_id;

    IF @member_wallet < @amount_paid
    BEGIN
        THROW 54006, 'INSUFFICIENT_WALLET_BALANCE', 1;
    END

    -- 6. Atomic enrollment, wallet update, and coach credit
        -- Deduct fee from member wallet
        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance - @amount_paid
        WHERE user_id = @member_id;

        -- Credit fee to coach wallet (Coach earnings)
        UPDATE dbo.[user]
        SET wallet_balance = wallet_balance + @amount_paid
        WHERE user_id = @coach_id;

        -- Record enrollment
        INSERT INTO dbo.[program_enrollment] (
            program_id,
            member_id,
            enrollment_date,
            amount_paid
        )
        VALUES (
            @program_id,
            @member_id,
            SYSUTCDATETIME(),
            @amount_paid
        );

        DECLARE @new_enrollment_id INT = SCOPE_IDENTITY();

        COMMIT TRANSACTION;

        SELECT 
            pe.enrollment_id,
            tp.title AS program_title,
            pe.amount_paid,
            pe.enrollment_date,
            u.wallet_balance AS member_new_wallet_balance
        FROM dbo.[program_enrollment] pe
        JOIN dbo.[training_program] tp ON pe.program_id = tp.program_id
        JOIN dbo.[user] u ON pe.member_id = u.user_id
        WHERE pe.enrollment_id = @new_enrollment_id;

    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

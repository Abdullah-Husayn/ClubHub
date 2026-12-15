-- ============================================================================
-- Procedure: dbo.sp_tournament_register_team (COMPLEX STORED PROCEDURE)
-- Purpose: Atomically registers a team in an upcoming tournament, enforcing
--          capacity, duplicate prevention, team leadership/membership check,
--          and deducting entry_fee from the member's internal wallet.
-- Tables Touched: [tournament], [team], [team_member], [tournament_team], [user]
-- Caller: Backend tournament API (member)
-- ============================================================================
CREATE OR ALTER PROCEDURE dbo.sp_tournament_register_team
    @tournament_id INT,
    @team_id       INT,
    @member_id     INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[member] WHERE user_id = @member_id)
        THROW 51100, 'MEMBER_NOT_FOUND', 1;

    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @entry_fee DECIMAL(10,2);
        DECLARE @max_teams INT;
        DECLARE @status VARCHAR(20);
        DECLARE @end_date DATE;
        DECLARE @prize_awarded BIT;
        DECLARE @winner_team_id INT;
        DECLARE @registered_count INT;

        SELECT
            @entry_fee = entry_fee,
            @max_teams = max_teams,
            @status = status,
            @end_date = end_date,
            @prize_awarded = prize_awarded,
            @winner_team_id = winner_team_id
        FROM dbo.[tournament] WITH (UPDLOCK, HOLDLOCK)
        WHERE tournament_id = @tournament_id;

        IF @entry_fee IS NULL
            THROW 51101, 'TOURNAMENT_NOT_FOUND', 1;

        IF @status NOT IN ('upcoming', 'in_progress') OR @prize_awarded = 1
           OR @winner_team_id IS NOT NULL OR @end_date < CAST(SYSDATETIME() AS DATE)
            THROW 51102, 'TOURNAMENT_CLOSED', 1;

        DECLARE @team_creator INT;
        DECLARE @team_tournament_id INT;
        DECLARE @team_name NVARCHAR(100);
        DECLARE @team_capacity INT;
        DECLARE @team_status VARCHAR(20);
        SELECT @team_creator = created_by_member_id, @team_name = name,
               @team_tournament_id = tournament_id, @team_capacity = max_members,
               @team_status = status
        FROM dbo.[team]
        WHERE team_id = @team_id;

        IF @team_name IS NULL
            THROW 51106, 'TEAM_NOT_FOUND', 1;

        IF NOT EXISTS (
            SELECT 1
            FROM dbo.[team] tm
            JOIN dbo.[tournament] tr ON tr.sport_id = tm.sport_id
            WHERE tm.team_id = @team_id AND tr.tournament_id = @tournament_id
        )
            THROW 51108, 'TEAM_SPORT_MISMATCH', 1;

        IF @team_tournament_id IS NOT NULL AND @team_tournament_id <> @tournament_id
            THROW 51108, 'TEAM_SPORT_MISMATCH', 1;

        IF @team_tournament_id = @tournament_id AND @team_status <> 'active'
            THROW 51110, 'TEAM_NOT_ACCEPTING_MEMBERS', 1;

        IF @team_tournament_id = @tournament_id AND
           (SELECT COUNT(*) FROM dbo.[team_member] WHERE team_id = @team_id) < ISNULL(@team_capacity, 2)
            THROW 51109, 'TEAM_NOT_FULL', 1;

        -- Team leader registers their team; for pre-seeded teams (creator NULL), any member of the team may register it
        IF (@team_creator IS NOT NULL AND @team_creator <> @member_id)
           OR (@team_creator IS NULL AND NOT EXISTS (
               SELECT 1 FROM dbo.[team_member] WHERE team_id = @team_id AND member_id = @member_id
           ))
            THROW 51103, 'TEAM_ACCESS_DENIED', 1;

        IF EXISTS (
            SELECT 1 FROM dbo.[tournament_team]
            WHERE tournament_id = @tournament_id AND team_id = @team_id
        )
            THROW 51104, 'ALREADY_REGISTERED', 1;

        SELECT @registered_count = COUNT(*)
        FROM dbo.[tournament_team]
        WHERE tournament_id = @tournament_id;

        IF @registered_count >= @max_teams
            THROW 51105, 'TOURNAMENT_FULL', 1;

        -- Check & deduct entry_fee from member's internal wallet
        DECLARE @wallet_balance DECIMAL(10,2);
        SELECT @wallet_balance = wallet_balance
        FROM dbo.[user] WITH (UPDLOCK)
        WHERE user_id = @member_id;

        IF @wallet_balance < @entry_fee
            THROW 51107, 'INSUFFICIENT_WALLET_BALANCE', 1;

        IF @entry_fee > 0
        BEGIN
            UPDATE dbo.[user]
            SET wallet_balance = wallet_balance - @entry_fee
            WHERE user_id = @member_id;
        END

        INSERT INTO dbo.[tournament_team] (tournament_id, team_id, amount_paid)
        VALUES (@tournament_id, @team_id, @entry_fee);

        IF @entry_fee > 0
        BEGIN
            INSERT INTO dbo.wallet_transaction
                (user_id, amount, type, status, description, description_ar)
            VALUES
                (@member_id, @entry_fee, 'tournament_fee', 'completed',
                 CONCAT(N'Tournament entry fee for ', @team_name),
                 CONCAT(N'رسوم اشتراك البطولة للفريق ', @team_name));
        END;

        DECLARE @tournament_name NVARCHAR(150), @notification_id INT;
        SELECT @tournament_name = name FROM dbo.[tournament] WHERE tournament_id = @tournament_id;
        INSERT INTO dbo.notification (message, type)
        VALUES (
            CONCAT(N'Team "', @team_name, N'" registered for ', @tournament_name,
                   N'. Entry fee: ', CONVERT(NVARCHAR(30), @entry_fee),
                   N' EGP, charged once to the team leader.'),
            'tournament_registration'
        );
        SET @notification_id = CONVERT(INT, SCOPE_IDENTITY());
        INSERT INTO dbo.user_notification (notification_id, user_id, is_read)
        SELECT @notification_id, tm.member_id, 0
        FROM dbo.team_member tm
        WHERE tm.team_id = @team_id;

        COMMIT TRANSACTION;

        SELECT
            tt.tournament_id,
            tt.team_id,
            @team_name AS team_name,
            tt.registered_at,
            tt.amount_paid,
            (@wallet_balance - @entry_fee) AS new_wallet_balance
        FROM dbo.[tournament_team] tt
        WHERE tt.tournament_id = @tournament_id AND tt.team_id = @team_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

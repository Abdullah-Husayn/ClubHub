CREATE OR ALTER PROCEDURE dbo.sp_member_create_tournament_team
    @tournament_id INT,
    @member_id INT,
    @name NVARCHAR(100)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NULLIF(LTRIM(RTRIM(@name)), N'') IS NULL
        THROW 51402, 'TEAM_NAME_REQUIRED', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.[member] WHERE user_id = @member_id)
        THROW 51403, 'MEMBER_NOT_FOUND', 1;

    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @sport_id INT, @max_teams INT, @team_size INT,
                @tournament_status VARCHAR(20), @end_date DATE,
                @prize_awarded BIT, @winner_team_id INT,
                @entry_fee DECIMAL(10,2), @wallet_balance DECIMAL(10,2);
        SELECT @sport_id = sport_id, @max_teams = max_teams, @team_size = team_size,
               @tournament_status = status, @end_date = end_date, @entry_fee = entry_fee,
               @prize_awarded = prize_awarded, @winner_team_id = winner_team_id
        FROM dbo.tournament WITH (UPDLOCK, HOLDLOCK)
        WHERE tournament_id = @tournament_id;

        IF @sport_id IS NULL
            THROW 51404, 'TOURNAMENT_NOT_FOUND', 1;
        IF @tournament_status NOT IN ('upcoming', 'in_progress') OR @prize_awarded = 1
           OR @winner_team_id IS NOT NULL OR @end_date < CAST(SYSDATETIME() AS DATE)
            THROW 51405, 'TOURNAMENT_CLOSED', 1;

        IF EXISTS (
            SELECT 1 FROM dbo.team_member tm
            JOIN dbo.team t ON t.team_id = tm.team_id
            WHERE tm.member_id = @member_id AND t.tournament_id = @tournament_id
        )
            THROW 51406, 'MEMBER_ALREADY_ON_TOURNAMENT_TEAM', 1;
        IF EXISTS (
            SELECT 1 FROM dbo.team_join_request jr
            JOIN dbo.team pending_team ON pending_team.team_id = jr.team_id
            WHERE jr.member_id = @member_id AND jr.status = 'pending'
              AND pending_team.tournament_id = @tournament_id
        )
            THROW 51414, 'TOURNAMENT_JOIN_REQUEST_PENDING', 1;
        IF (
            SELECT COUNT(*) FROM (
                SELECT team_id FROM dbo.tournament_team WHERE tournament_id = @tournament_id
                UNION
                SELECT team_id FROM dbo.team WHERE tournament_id = @tournament_id AND status <> 'archived'
            ) AS tournament_teams
        ) >= @max_teams
            THROW 51407, 'TOURNAMENT_TEAM_LIMIT_REACHED', 1;

        SELECT @wallet_balance = wallet_balance
        FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
        WHERE user_id = @member_id;
        IF @wallet_balance < @entry_fee
            THROW 51107, 'INSUFFICIENT_WALLET_BALANCE', 1;

        INSERT INTO dbo.team (name, created_by_member_id, sport_id, head_member_id,
                              max_members, status, tournament_id)
        VALUES (LTRIM(RTRIM(@name)), @member_id, @sport_id, @member_id,
                @team_size, 'active', @tournament_id);

        DECLARE @team_id INT = CONVERT(INT, SCOPE_IDENTITY());
        INSERT INTO dbo.team_member (team_id, member_id) VALUES (@team_id, @member_id);

        IF @entry_fee > 0
        BEGIN
            UPDATE dbo.[user]
            SET wallet_balance = wallet_balance - @entry_fee
            WHERE user_id = @member_id;

            INSERT INTO dbo.wallet_transaction
                (user_id, amount, type, status, description, description_ar)
            VALUES
                (@member_id, @entry_fee, 'tournament_fee', 'completed',
                 CONCAT(N'Tournament entry fee for ', @name),
                 CONCAT(N'رسوم اشتراك البطولة للفريق ', @name));
        END;

        INSERT INTO dbo.tournament_team (tournament_id, team_id, amount_paid)
        VALUES (@tournament_id, @team_id, @entry_fee);

        DECLARE @notification_id INT;
        INSERT INTO dbo.notification (message, type)
        SELECT CONCAT(N'You created team "', LTRIM(RTRIM(@name)), N'" for ', name,
                      N'. ', CONVERT(NVARCHAR(30), @entry_fee), N' EGP was taken from your wallet.'),
               'tournament_team'
        FROM dbo.tournament WHERE tournament_id = @tournament_id;
        SET @notification_id = CONVERT(INT, SCOPE_IDENTITY());
        INSERT INTO dbo.user_notification (notification_id, user_id, is_read)
        VALUES (@notification_id, @member_id, 0);

        COMMIT TRANSACTION;

        SELECT t.team_id, t.name, t.tournament_id, t.sport_id, t.head_member_id,
               t.created_by_member_id, t.max_members, t.status, 1 AS member_count,
               @entry_fee AS amount_paid, (@wallet_balance - @entry_fee) AS new_wallet_balance
        FROM dbo.team t WHERE t.team_id = @team_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_member_request_tournament_team_join
    @tournament_id INT,
    @team_id INT,
    @member_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @tournament_status VARCHAR(20), @tournament_end_date DATE,
                @prize_awarded BIT, @winner_team_id INT, @team_status VARCHAR(20),
                @team_tournament_id INT, @max_members INT,
                @team_name NVARCHAR(100), @leader_id INT, @requester_name NVARCHAR(200),
                @tournament_name NVARCHAR(150), @notification_id INT;

        SELECT @tournament_status = status, @tournament_end_date = end_date,
               @prize_awarded = prize_awarded, @winner_team_id = winner_team_id
        FROM dbo.tournament WITH (UPDLOCK, HOLDLOCK)
        WHERE tournament_id = @tournament_id;
        IF @tournament_status IS NULL
            THROW 51404, 'TOURNAMENT_NOT_FOUND', 1;
        IF @tournament_status NOT IN ('upcoming', 'in_progress') OR @prize_awarded = 1
           OR @winner_team_id IS NOT NULL OR @tournament_end_date < CAST(SYSDATETIME() AS DATE)
            THROW 51405, 'TOURNAMENT_CLOSED', 1;

        SELECT @team_status = t.status, @team_tournament_id = t.tournament_id,
               @max_members = t.max_members, @team_name = t.name,
               @leader_id = COALESCE(t.head_member_id, t.created_by_member_id)
        FROM dbo.team t WITH (UPDLOCK, HOLDLOCK)
        WHERE t.team_id = @team_id;
        IF @team_status IS NULL OR @team_tournament_id IS NULL OR @team_tournament_id <> @tournament_id
            THROW 51408, 'TOURNAMENT_TEAM_NOT_FOUND', 1;
        IF @team_status <> 'active'
            THROW 51409, 'TEAM_NOT_ACCEPTING_MEMBERS', 1;

        IF EXISTS (SELECT 1 FROM dbo.team_member WHERE team_id = @team_id AND member_id = @member_id)
            THROW 51411, 'ALREADY_TEAM_MEMBER', 1;
        IF EXISTS (
            SELECT 1 FROM dbo.team_member tm
            JOIN dbo.team t ON t.team_id = tm.team_id
            WHERE tm.member_id = @member_id AND t.tournament_id = @tournament_id
        )
            THROW 51406, 'MEMBER_ALREADY_ON_TOURNAMENT_TEAM', 1;
        IF EXISTS (
            SELECT 1
            FROM dbo.team_join_request jr
            JOIN dbo.team pending_team ON pending_team.team_id = jr.team_id
            WHERE jr.member_id = @member_id AND jr.status = 'pending'
              AND pending_team.tournament_id = @tournament_id
        )
            THROW 51414, 'TOURNAMENT_JOIN_REQUEST_PENDING', 1;
        IF (SELECT COUNT(*) FROM dbo.team_member WHERE team_id = @team_id) >= @max_members
            THROW 51412, 'TOURNAMENT_TEAM_FULL', 1;
        IF NOT EXISTS (SELECT 1 FROM dbo.member WHERE user_id = @member_id)
            THROW 51403, 'MEMBER_NOT_FOUND', 1;

        SELECT @requester_name = LTRIM(RTRIM(CONCAT(first_name, N' ', last_name)))
        FROM dbo.[user] WHERE user_id = @member_id;
        SELECT @tournament_name = name FROM dbo.tournament WHERE tournament_id = @tournament_id;

        DECLARE @request_id INT;
        SELECT @request_id = team_join_request_id
        FROM dbo.team_join_request WITH (UPDLOCK, HOLDLOCK)
        WHERE team_id = @team_id AND member_id = @member_id;

        IF @request_id IS NOT NULL
        BEGIN
            IF EXISTS (SELECT 1 FROM dbo.team_join_request WHERE team_join_request_id = @request_id AND status = 'pending')
                THROW 51413, 'JOIN_REQUEST_PENDING', 1;
            UPDATE dbo.team_join_request
            SET status = 'pending', created_at = SYSUTCDATETIME(), decided_at = NULL, reviewed_by_member_id = NULL
            WHERE team_join_request_id = @request_id;
        END
        ELSE
        BEGIN
            INSERT INTO dbo.team_join_request (team_id, member_id) VALUES (@team_id, @member_id);
            SET @request_id = CONVERT(INT, SCOPE_IDENTITY());
        END;

        INSERT INTO dbo.notification (message, type)
        VALUES (CONCAT(@requester_name, N' requested to join ', @team_name, N' in ', @tournament_name, N'.'),
               'team_join_request');
        SET @notification_id = CONVERT(INT, SCOPE_IDENTITY());
        INSERT INTO dbo.user_notification (notification_id, user_id, is_read)
        VALUES (@notification_id, @leader_id, 0);

        INSERT INTO dbo.notification (message, type)
        VALUES (CONCAT(N'Your request to join ', @team_name, N' in ', @tournament_name, N' was sent.'),
               'team_join_request');
        SET @notification_id = CONVERT(INT, SCOPE_IDENTITY());
        INSERT INTO dbo.user_notification (notification_id, user_id, is_read)
        VALUES (@notification_id, @member_id, 0);

        COMMIT TRANSACTION;
        SELECT @request_id AS join_request_id, @team_id AS team_id, 'pending' AS status;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

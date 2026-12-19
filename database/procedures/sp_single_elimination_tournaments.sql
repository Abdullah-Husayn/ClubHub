-- ============================================================================
-- Single-Elimination Tournament Stored Procedures (no date/time scheduling)
-- Procedures:
--   - dbo.sp_tournament_generate_bracket
--   - dbo.sp_admin_save_tournament
--   - dbo.sp_tournament_create
--   - dbo.sp_tournament_publish
--   - dbo.sp_tournament_cancel
--   - dbo.sp_admin_delete_tournament
--   - dbo.sp_member_create_tournament_team
--   - dbo.sp_tournament_add_roster_member
--   - dbo.sp_member_lookup_for_team
--   - dbo.sp_match_start
--   - dbo.sp_match_record_result
--   - dbo.sp_tournament_list
--   - dbo.sp_tournament_get
--   - dbo.sp_admin_get_tournament_data
-- ============================================================================

CREATE OR ALTER PROCEDURE dbo.sp_tournament_generate_bracket
    @tournament_id INT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @max_teams INT, @locked_at DATETIME2, @status VARCHAR(30);
    SELECT
        @max_teams = max_teams,
        @locked_at = bracket_locked_at,
        @status = status
    FROM dbo.tournament WITH (UPDLOCK, HOLDLOCK)
    WHERE tournament_id = @tournament_id;

    IF @max_teams IS NULL THROW 51404, 'TOURNAMENT_NOT_FOUND', 1;
    IF @max_teams NOT IN (2, 4, 8, 16) THROW 51307, 'INVALID_TOURNAMENT_CAPACITY', 1;
    IF @locked_at IS NOT NULL OR EXISTS (SELECT 1 FROM dbo.[match] WHERE tournament_id = @tournament_id)
        RETURN;

    DECLARE @team_count INT;
    SELECT @team_count = COUNT(*)
    FROM dbo.team WITH (UPDLOCK, HOLDLOCK)
    WHERE tournament_id = @tournament_id
      AND registration_status = 'registered';

    IF @team_count <> @max_teams
        THROW 51350, 'TOURNAMENT_NOT_FULL', 1;

    DECLARE @total_rounds INT = CASE @max_teams
        WHEN 2 THEN 1
        WHEN 4 THEN 2
        WHEN 8 THEN 3
        WHEN 16 THEN 4
    END;

    -- Randomized saved draw
    DECLARE @seeds TABLE (
        seed_num INT IDENTITY(1,1) PRIMARY KEY,
        team_id INT NOT NULL
    );
    INSERT INTO @seeds (team_id)
    SELECT team_id
    FROM dbo.team
    WHERE tournament_id = @tournament_id
      AND registration_status = 'registered'
    ORDER BY NEWID();

    DECLARE @slot_map TABLE (
        round_number INT NOT NULL,
        slot_number INT NOT NULL,
        match_id INT NOT NULL,
        PRIMARY KEY (round_number, slot_number)
    );

    -- Create rounds from Final backwards so next_match_id is known immediately
    DECLARE @r INT = @total_rounds;
    WHILE @r >= 1
    BEGIN
        DECLARE @matches_in_round INT = CASE @total_rounds - @r
            WHEN 0 THEN 1
            WHEN 1 THEN 2
            WHEN 2 THEN 4
            WHEN 3 THEN 8
        END;

        DECLARE @round_name NVARCHAR(50) = CASE @total_rounds - @r
            WHEN 0 THEN N'Final'
            WHEN 1 THEN N'Semifinals'
            WHEN 2 THEN N'Quarterfinals'
            WHEN 3 THEN N'Round of 16'
        END;

        DECLARE @s INT = 1;
        WHILE @s <= @matches_in_round
        BEGIN
            DECLARE @next_match_id INT = NULL;
            DECLARE @next_match_slot TINYINT = NULL;
            IF @r < @total_rounds
            BEGIN
                SELECT @next_match_id = match_id
                FROM @slot_map
                WHERE round_number = @r + 1
                  AND slot_number = ((@s + 1) / 2);
                SET @next_match_slot = CASE WHEN (@s % 2) = 1 THEN 1 ELSE 2 END;
            END;

            DECLARE @t1 INT = NULL, @t2 INT = NULL;
            IF @r = 1
            BEGIN
                SELECT @t1 = team_id FROM @seeds WHERE seed_num = (@s * 2) - 1;
                SELECT @t2 = team_id FROM @seeds WHERE seed_num = (@s * 2);
            END;

            INSERT INTO dbo.[match] (
                tournament_id, round, round_number, slot_number,
                team1_id, team2_id, next_match_id, next_match_slot,
                match_status
            )
            VALUES (
                @tournament_id, @round_name, @r, @s,
                @t1, @t2, @next_match_id, @next_match_slot,
                'pending'
            );

            INSERT INTO @slot_map (round_number, slot_number, match_id)
            VALUES (@r, @s, CONVERT(INT, SCOPE_IDENTITY()));

            SET @s += 1;
        END;
        SET @r -= 1;
    END;

    -- Populate source_match1_id / source_match2_id for "Winner of ..." display
    UPDATE m
    SET source_match1_id = s1.match_id,
        source_match2_id = s2.match_id
    FROM dbo.[match] m
    LEFT JOIN dbo.[match] s1
        ON s1.next_match_id = m.match_id AND s1.next_match_slot = 1
    LEFT JOIN dbo.[match] s2
        ON s2.next_match_id = m.match_id AND s2.next_match_slot = 2
    WHERE m.tournament_id = @tournament_id;

    UPDATE dbo.tournament
    SET status = 'full',
        bracket_locked_at = SYSUTCDATETIME()
    WHERE tournament_id = @tournament_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_admin_save_tournament
    @tournament_id INT = NULL,
    @name NVARCHAR(150) = NULL,
    @sport_id INT = NULL,
    @entry_fee DECIMAL(10,2) = NULL,
    @max_teams INT = NULL,
    @team_size INT = NULL,
    @tie_break_rule NVARCHAR(120) = NULL,
    @prize DECIMAL(10,2) = NULL,
    @admin_user_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @admin_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_user_id)
        THROW 51300, 'UNAUTHORIZED_ADMIN', 1;

    SET @name = NULLIF(LTRIM(RTRIM(@name)), N'');
    SET @tie_break_rule = NULLIF(LTRIM(RTRIM(@tie_break_rule)), N'');

    IF @tournament_id IS NULL
    BEGIN
        IF @name IS NULL THROW 51301, 'TOURNAMENT_NAME_REQUIRED', 1;
        IF @sport_id IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.sport WHERE sport_id = @sport_id)
            THROW 51302, 'SPORT_NOT_FOUND', 1;
        IF EXISTS (SELECT 1 FROM dbo.tournament WHERE LOWER(name) = LOWER(@name))
            THROW 51303, 'TOURNAMENT_NAME_TAKEN', 1;
        IF @entry_fee IS NULL OR @entry_fee < 0 OR @entry_fee > 99999999.99
            THROW 51305, 'INVALID_ENTRY_FEE', 1;
        IF @prize IS NULL OR @prize < 0 OR @prize > 99999999.99
            THROW 51306, 'INVALID_PRIZE', 1;
        IF @max_teams IS NULL OR @max_teams NOT IN (2, 4, 8, 16)
            THROW 51307, 'INVALID_TOURNAMENT_CAPACITY', 1;
        IF @team_size IS NULL OR @team_size < 1 OR @team_size > 11
            THROW 51308, 'INVALID_TEAM_SIZE', 1;

        INSERT INTO dbo.tournament (
            sport_id, name,
            entry_fee, max_teams, team_size,
            tie_break_rule, prize, status, reserved_prize_amount
        )
        VALUES (
            @sport_id, @name,
            @entry_fee, @max_teams, @team_size,
            @tie_break_rule, @prize, 'draft', 0.00
        );

        SET @tournament_id = CONVERT(INT, SCOPE_IDENTITY());
        SELECT * FROM dbo.tournament WHERE tournament_id = @tournament_id;
        RETURN;
    END;

    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @cur_status VARCHAR(30),
                @cur_sport INT, @cur_max INT, @cur_size INT,
                @cur_fee DECIMAL(10,2), @cur_prize DECIMAL(10,2),
                @team_count INT;

        SELECT
            @cur_status = status,
            @cur_sport = sport_id,
            @cur_max = max_teams,
            @cur_size = team_size,
            @cur_fee = entry_fee,
            @cur_prize = prize
        FROM dbo.tournament WITH (UPDLOCK, HOLDLOCK)
        WHERE tournament_id = @tournament_id;

        IF @cur_status IS NULL THROW 51404, 'TOURNAMENT_NOT_FOUND', 1;
        IF @cur_status IN ('completed', 'cancelled')
            THROW 51351, 'TOURNAMENT_NOT_EDITABLE', 1;

        SELECT @team_count = COUNT(*)
        FROM dbo.team
        WHERE tournament_id = @tournament_id AND registration_status = 'registered';

        DECLARE @next_sport INT = COALESCE(@sport_id, @cur_sport);
        DECLARE @next_max INT = COALESCE(@max_teams, @cur_max);
        DECLARE @next_size INT = COALESCE(@team_size, @cur_size);
        DECLARE @next_fee DECIMAL(10,2) = COALESCE(@entry_fee, @cur_fee);
        DECLARE @next_prize DECIMAL(10,2) = COALESCE(@prize, @cur_prize);

        IF @name IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.tournament WHERE tournament_id <> @tournament_id AND LOWER(name) = LOWER(@name)
        )
            THROW 51303, 'TOURNAMENT_NAME_TAKEN', 1;

        IF NOT EXISTS (SELECT 1 FROM dbo.sport WHERE sport_id = @next_sport)
            THROW 51302, 'SPORT_NOT_FOUND', 1;
        IF @next_max NOT IN (2, 4, 8, 16)
            THROW 51307, 'INVALID_TOURNAMENT_CAPACITY', 1;
        IF @next_size < 1 OR @next_size > 11
            THROW 51308, 'INVALID_TEAM_SIZE', 1;
        IF @next_fee < 0 OR @next_fee > 99999999.99 OR @next_prize < 0 OR @next_prize > 99999999.99
            THROW 51305, 'INVALID_AMOUNT', 1;

        -- Lock financial & structural settings once published or teams exist
        IF (@cur_status <> 'draft' OR @team_count > 0) AND (
            @next_sport <> @cur_sport
            OR @next_max <> @cur_max
            OR @next_size <> @cur_size
            OR @next_fee <> @cur_fee
            OR @next_prize <> @cur_prize
        )
            THROW 51351, 'CANNOT_EDIT_LOCKED_TOURNAMENT_FIELDS', 1;

        UPDATE dbo.tournament
        SET name = COALESCE(@name, name),
            sport_id = @next_sport,
            entry_fee = @next_fee,
            max_teams = @next_max,
            team_size = @next_size,
            tie_break_rule = COALESCE(@tie_break_rule, tie_break_rule),
            prize = @next_prize
        WHERE tournament_id = @tournament_id;

        COMMIT TRANSACTION;
        SELECT * FROM dbo.tournament WHERE tournament_id = @tournament_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_tournament_create
    @admin_user_id INT,
    @sport_id INT,
    @name NVARCHAR(150),
    @entry_fee DECIMAL(10,2),
    @max_teams INT,
    @prize DECIMAL(10,2) = 0.00,
    @team_size INT = 5,
    @tie_break_rule NVARCHAR(120) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    EXEC dbo.sp_admin_save_tournament
        @tournament_id = NULL,
        @name = @name,
        @sport_id = @sport_id,
        @entry_fee = @entry_fee,
        @max_teams = @max_teams,
        @team_size = @team_size,
        @tie_break_rule = @tie_break_rule,
        @prize = @prize,
        @admin_user_id = @admin_user_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_tournament_publish
    @admin_user_id INT,
    @tournament_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_user_id)
        THROW 51300, 'UNAUTHORIZED_ADMIN', 1;

    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @status VARCHAR(30),
                @prize DECIMAL(10,2),
                @name NVARCHAR(150), @admin_balance DECIMAL(10,2);

        SELECT
            @status = status,
            @prize = prize,
            @name = name
        FROM dbo.tournament WITH (UPDLOCK, HOLDLOCK)
        WHERE tournament_id = @tournament_id;

        IF @status IS NULL THROW 51404, 'TOURNAMENT_NOT_FOUND', 1;
        IF @status <> 'draft' THROW 51352, 'ONLY_DRAFT_CAN_PUBLISH', 1;

        IF @prize > 0
        BEGIN
            SELECT @admin_balance = wallet_balance
            FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
            WHERE user_id = @admin_user_id;

            IF @admin_balance < @prize
                THROW 51107, 'INSUFFICIENT_ADMIN_WALLET_FOR_PRIZE', 1;

            UPDATE dbo.[user]
            SET wallet_balance = wallet_balance - @prize
            WHERE user_id = @admin_user_id;

            INSERT INTO dbo.tournament_wallet_ledger (tournament_id, team_id, user_id, entry_type, amount)
            VALUES (@tournament_id, NULL, @admin_user_id, 'prize_reserve', @prize);

            INSERT INTO dbo.wallet_transaction (user_id, amount, type, description)
            VALUES (@admin_user_id, @prize, 'tournament_prize_reserve',
                CONCAT(N'Reserved prize pool for ', @name));
        END;

        UPDATE dbo.tournament
        SET status = 'open',
            reserved_prize_amount = @prize,
            prize_admin_id = @admin_user_id
        WHERE tournament_id = @tournament_id;

        COMMIT TRANSACTION;
        SELECT * FROM dbo.tournament WHERE tournament_id = @tournament_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_tournament_cancel
    @admin_user_id INT,
    @tournament_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_user_id)
        THROW 51300, 'UNAUTHORIZED_ADMIN', 1;

    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @status VARCHAR(30), @name NVARCHAR(150),
                @reserved_prize DECIMAL(10,2), @prize_admin_id INT,
                @prize_paid_at DATETIME2, @prize_refunded_at DATETIME2;

        SELECT
            @status = status,
            @name = name,
            @reserved_prize = reserved_prize_amount,
            @prize_admin_id = prize_admin_id,
            @prize_paid_at = prize_paid_at,
            @prize_refunded_at = prize_refunded_at
        FROM dbo.tournament WITH (UPDLOCK, HOLDLOCK)
        WHERE tournament_id = @tournament_id;

        IF @status IS NULL THROW 51404, 'TOURNAMENT_NOT_FOUND', 1;
        IF @status = 'cancelled' THROW 51354, 'TOURNAMENT_ALREADY_CANCELLED', 1;
        IF @status = 'completed' THROW 51354, 'COMPLETED_TOURNAMENT_CANNOT_BE_CANCELLED', 1;

        -- 1. Release reserved prize back to the admin who reserved it
        IF @reserved_prize > 0 AND @prize_paid_at IS NULL AND @prize_refunded_at IS NULL
           AND @prize_admin_id IS NOT NULL
           AND NOT EXISTS (
               SELECT 1 FROM dbo.tournament_wallet_ledger
               WHERE tournament_id = @tournament_id AND entry_type = 'prize_release'
           )
        BEGIN
            UPDATE dbo.[user]
            SET wallet_balance = wallet_balance + @reserved_prize
            WHERE user_id = @prize_admin_id;

            INSERT INTO dbo.tournament_wallet_ledger (tournament_id, team_id, user_id, entry_type, amount)
            VALUES (@tournament_id, NULL, @prize_admin_id, 'prize_release', @reserved_prize);

            INSERT INTO dbo.wallet_transaction (user_id, amount, type, description)
            VALUES (@prize_admin_id, @reserved_prize, 'tournament_prize_release',
                CONCAT(N'Released reserved prize for cancelled tournament ', @name));
        END;

        -- 2. Refund each paid team leader from the admin wallet that received the fee
        DECLARE @team_id INT, @team_name NVARCHAR(100), @leader_id INT,
                @amount_paid DECIMAL(10,2), @fee_admin_id INT;

        DECLARE team_cur CURSOR LOCAL FAST_FORWARD FOR
            SELECT team_id, name, head_member_id, amount_paid, COALESCE(fee_paid_to_admin_id, @prize_admin_id, @admin_user_id)
            FROM dbo.team WITH (UPDLOCK, HOLDLOCK)
            WHERE tournament_id = @tournament_id
              AND registration_status = 'registered'
              AND fee_refunded_at IS NULL
              AND amount_paid > 0;

        OPEN team_cur;
        FETCH NEXT FROM team_cur INTO @team_id, @team_name, @leader_id, @amount_paid, @fee_admin_id;

        WHILE @@FETCH_STATUS = 0
        BEGIN
            IF NOT EXISTS (
                SELECT 1 FROM dbo.tournament_wallet_ledger
                WHERE tournament_id = @tournament_id AND team_id = @team_id AND entry_type = 'entry_fee_refund'
            )
            BEGIN
                DECLARE @fee_admin_balance DECIMAL(10,2);
                SELECT @fee_admin_balance = wallet_balance
                FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
                WHERE user_id = @fee_admin_id;

                IF @fee_admin_balance < @amount_paid
                    THROW 51107, 'ADMIN_WALLET_INSUFFICIENT_FOR_REFUND', 1;

                UPDATE dbo.[user]
                SET wallet_balance = wallet_balance - @amount_paid
                WHERE user_id = @fee_admin_id;

                UPDATE dbo.[user]
                SET wallet_balance = wallet_balance + @amount_paid
                WHERE user_id = @leader_id;

                INSERT INTO dbo.tournament_wallet_ledger (tournament_id, team_id, user_id, entry_type, amount)
                VALUES (@tournament_id, @team_id, @leader_id, 'entry_fee_refund', @amount_paid);

                INSERT INTO dbo.wallet_transaction (user_id, amount, type, description)
                VALUES (@leader_id, @amount_paid, 'tournament_refund',
                    CONCAT(N'Refund for team "', @team_name, N'" in cancelled tournament ', @name));

                INSERT INTO dbo.wallet_transaction (user_id, amount, type, description)
                VALUES (@fee_admin_id, @amount_paid, 'tournament_refund',
                    CONCAT(N'Refunded entry fee for team "', @team_name, N'" in cancelled tournament ', @name));

                UPDATE dbo.team
                SET fee_refunded_at = SYSUTCDATETIME(),
                    registration_status = 'refunded'
                WHERE team_id = @team_id;
            END;

            FETCH NEXT FROM team_cur INTO @team_id, @team_name, @leader_id, @amount_paid, @fee_admin_id;
        END;

        CLOSE team_cur;
        DEALLOCATE team_cur;

        UPDATE dbo.tournament
        SET status = 'cancelled',
            cancelled_at = SYSUTCDATETIME(),
            cancelled_by_admin_id = @admin_user_id,
            prize_refunded_at = CASE WHEN @reserved_prize > 0 AND @prize_paid_at IS NULL THEN SYSUTCDATETIME() ELSE prize_refunded_at END
        WHERE tournament_id = @tournament_id;

        IF EXISTS (SELECT 1 FROM dbo.team WHERE tournament_id = @tournament_id)
        BEGIN
            DECLARE @notification_id INT;
            INSERT INTO dbo.notification (message, type)
            VALUES (CONCAT(N'Tournament "', @name, N'" has been cancelled. Entry fees have been refunded to team leaders.'), 'tournament_cancelled');
            SET @notification_id = CONVERT(INT, SCOPE_IDENTITY());
            INSERT INTO dbo.user_notification (notification_id, user_id, is_read)
            SELECT DISTINCT @notification_id, tm.member_id, 0
            FROM dbo.team_member tm
            JOIN dbo.team t ON t.team_id = tm.team_id
            WHERE t.tournament_id = @tournament_id;
        END;

        COMMIT TRANSACTION;
        SELECT tournament_id, name, status, cancelled_at FROM dbo.tournament WHERE tournament_id = @tournament_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_admin_delete_tournament
    @tournament_id INT,
    @admin_user_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @admin_user_id IS NULL
        SELECT TOP (1) @admin_user_id = COALESCE(prize_admin_id, (SELECT TOP (1) user_id FROM dbo.[admin] ORDER BY CASE WHEN hired_by_admin_id IS NULL THEN 0 ELSE 1 END, user_id))
        FROM dbo.tournament WHERE tournament_id = @tournament_id;
    EXEC dbo.sp_tournament_cancel @admin_user_id = @admin_user_id, @tournament_id = @tournament_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_member_create_tournament_team
    @tournament_id INT,
    @member_id INT,
    @name NVARCHAR(100),
    @roster_member_ids_csv NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    SET @name = NULLIF(LTRIM(RTRIM(@name)), N'');
    IF @name IS NULL THROW 51402, 'TEAM_NAME_REQUIRED', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.[member] WHERE user_id = @member_id)
        THROW 51403, 'MEMBER_NOT_FOUND', 1;

    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @sport_id INT, @max_teams INT, @team_size INT,
                @tournament_status VARCHAR(30),
                @entry_fee DECIMAL(10,2), @prize_admin_id INT,
                @t_name NVARCHAR(150), @leader_balance DECIMAL(10,2),
                @current_team_count INT;

        SELECT
            @sport_id = sport_id,
            @max_teams = max_teams,
            @team_size = team_size,
            @tournament_status = status,
            @entry_fee = entry_fee,
            @prize_admin_id = prize_admin_id,
            @t_name = name
        FROM dbo.tournament WITH (UPDLOCK, HOLDLOCK)
        WHERE tournament_id = @tournament_id;

        IF @sport_id IS NULL THROW 51404, 'TOURNAMENT_NOT_FOUND', 1;
        IF @tournament_status <> 'open'
            THROW 51405, 'TOURNAMENT_CLOSED', 1;

        SELECT @current_team_count = COUNT(*)
        FROM dbo.team WITH (UPDLOCK, HOLDLOCK)
        WHERE tournament_id = @tournament_id AND registration_status = 'registered';

        IF @current_team_count >= @max_teams
            THROW 51407, 'TOURNAMENT_TEAM_LIMIT_REACHED', 1;

        -- Build roster table including leader
        DECLARE @roster TABLE (member_id INT PRIMARY KEY);
        INSERT INTO @roster (member_id) VALUES (@member_id);

        IF NULLIF(LTRIM(RTRIM(@roster_member_ids_csv)), N'') IS NOT NULL
        BEGIN
            DECLARE @raw_roster TABLE (raw_val NVARCHAR(50));
            INSERT INTO @raw_roster (raw_val)
            SELECT LTRIM(RTRIM(value))
            FROM STRING_SPLIT(@roster_member_ids_csv, ',')
            WHERE LTRIM(RTRIM(value)) <> N'';

            IF EXISTS (SELECT 1 FROM @raw_roster WHERE TRY_CONVERT(INT, raw_val) IS NULL)
                THROW 51415, 'INVALID_ROSTER_MEMBER', 1;

            IF EXISTS (
                SELECT TRY_CONVERT(INT, raw_val) AS mid FROM @raw_roster
                GROUP BY TRY_CONVERT(INT, raw_val) HAVING COUNT(*) > 1
            ) OR EXISTS (
                SELECT 1 FROM @raw_roster WHERE TRY_CONVERT(INT, raw_val) = @member_id
            )
                THROW 51416, 'DUPLICATE_ROSTER_MEMBER', 1;

            INSERT INTO @roster (member_id)
            SELECT DISTINCT TRY_CONVERT(INT, raw_val) FROM @raw_roster;
        END;

        IF (SELECT COUNT(*) FROM @roster) <> @team_size
            THROW 51417, 'ROSTER_SIZE_MISMATCH', 1;

        IF EXISTS (
            SELECT 1 FROM @roster r
            LEFT JOIN dbo.[member] m ON m.user_id = r.member_id
            WHERE m.user_id IS NULL
        )
            THROW 51403, 'ROSTER_MEMBER_NOT_FOUND', 1;

        IF EXISTS (
            SELECT 1
            FROM @roster r
            JOIN dbo.team_member tm ON tm.member_id = r.member_id
            JOIN dbo.team t ON t.team_id = tm.team_id
            WHERE t.tournament_id = @tournament_id
              AND t.registration_status = 'registered'
        )
            THROW 51406, 'MEMBER_ALREADY_ON_TOURNAMENT_TEAM', 1;

        IF @prize_admin_id IS NULL
            SELECT TOP (1) @prize_admin_id = user_id
            FROM dbo.[admin]
            ORDER BY CASE WHEN hired_by_admin_id IS NULL THEN 0 ELSE 1 END, user_id;

        SELECT @leader_balance = wallet_balance
        FROM dbo.[user] WITH (UPDLOCK, HOLDLOCK)
        WHERE user_id = @member_id;

        IF @leader_balance < @entry_fee
            THROW 51107, 'INSUFFICIENT_WALLET_BALANCE', 1;

        DECLARE @next_slot_number INT;
        SELECT @next_slot_number = ISNULL(MAX(slot_number), 0) + 1
        FROM dbo.team WITH (UPDLOCK, HOLDLOCK)
        WHERE tournament_id = @tournament_id;

        INSERT INTO dbo.team (
            name, head_member_id, tournament_id, slot_number, amount_paid,
            fee_paid_to_admin_id, registration_status, is_eliminated
        )
        VALUES (
            @name, @member_id, @tournament_id, @next_slot_number, @entry_fee,
            @prize_admin_id, 'registered', 0
        );

        DECLARE @team_id INT = CONVERT(INT, SCOPE_IDENTITY());

        INSERT INTO dbo.team_member (team_id, member_id)
        SELECT @team_id, member_id FROM @roster;

        IF @entry_fee > 0
        BEGIN
            UPDATE dbo.[user]
            SET wallet_balance = wallet_balance - @entry_fee
            WHERE user_id = @member_id;

            UPDATE dbo.[user]
            SET wallet_balance = wallet_balance + @entry_fee
            WHERE user_id = @prize_admin_id;

            INSERT INTO dbo.tournament_wallet_ledger (tournament_id, team_id, user_id, entry_type, amount)
            VALUES (@tournament_id, @team_id, @member_id, 'entry_fee_debit', @entry_fee);

            INSERT INTO dbo.tournament_wallet_ledger (tournament_id, team_id, user_id, entry_type, amount)
            VALUES (@tournament_id, @team_id, @prize_admin_id, 'entry_fee_credit', @entry_fee);

            INSERT INTO dbo.wallet_transaction (user_id, amount, type, description)
            VALUES (@member_id, @entry_fee, 'tournament_fee',
                CONCAT(N'Entry fee for team "', @name, N'" in ', @t_name));

            INSERT INTO dbo.wallet_transaction (user_id, amount, type, description)
            VALUES (@prize_admin_id, @entry_fee, 'tournament_fee_income',
                CONCAT(N'Entry fee received from team "', @name, N'" in ', @t_name));
        END;

        DECLARE @notification_id INT;
        INSERT INTO dbo.notification (message, type)
        VALUES (
            CONCAT(N'Team "', @name, N'" is registered for ', @t_name,
                CASE WHEN @entry_fee > 0
                    THEN CONCAT(N'. ', CONVERT(NVARCHAR(30), @entry_fee), N' EGP was charged to the team leader wallet.')
                    ELSE N'.'
                END),
            'tournament_entry'
        );
        SET @notification_id = CONVERT(INT, SCOPE_IDENTITY());
        INSERT INTO dbo.user_notification (notification_id, user_id, is_read)
        VALUES (@notification_id, @member_id, 0);

        -- If tournament just reached capacity, lock registration and generate bracket
        IF (@current_team_count + 1) = @max_teams
            EXEC dbo.sp_tournament_generate_bracket @tournament_id = @tournament_id;

        COMMIT TRANSACTION;

        SELECT
            t.team_id,
            t.name,
            t.tournament_id,
            @sport_id AS sport_id,
            t.head_member_id,
            @team_size AS max_members,
            (SELECT COUNT(*) FROM dbo.team_member WHERE team_id = t.team_id) AS member_count,
            @entry_fee AS amount_paid,
            (@leader_balance - @entry_fee) AS new_wallet_balance
        FROM dbo.team t
        WHERE t.team_id = @team_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_tournament_add_roster_member
    @team_id INT,
    @leader_member_id INT,
    @member_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @tournament_id INT, @head_id INT, @team_size INT, @status VARCHAR(30);

        SELECT
            @tournament_id = t.tournament_id,
            @head_id = t.head_member_id,
            @team_size = tr.team_size,
            @status = tr.status
        FROM dbo.team t WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.tournament tr WITH (UPDLOCK, HOLDLOCK) ON tr.tournament_id = t.tournament_id
        WHERE t.team_id = @team_id;

        IF @tournament_id IS NULL THROW 51211, 'TEAM_NOT_FOUND', 1;
        IF @head_id <> @leader_member_id THROW 51216, 'TEAM_LEADER_REQUIRED', 1;
        IF @status <> 'open'
            THROW 51405, 'TOURNAMENT_CLOSED', 1;
        IF NOT EXISTS (SELECT 1 FROM dbo.[member] WHERE user_id = @member_id)
            THROW 51403, 'MEMBER_NOT_FOUND', 1;
        IF EXISTS (SELECT 1 FROM dbo.team_member WHERE team_id = @team_id AND member_id = @member_id)
            THROW 51212, 'ALREADY_TEAM_MEMBER', 1;
        IF (SELECT COUNT(*) FROM dbo.team_member WHERE team_id = @team_id) >= @team_size
            THROW 51221, 'TEAM_CAPACITY_FULL', 1;
        IF EXISTS (
            SELECT 1 FROM dbo.team_member tm
            JOIN dbo.team t ON t.team_id = tm.team_id
            WHERE tm.member_id = @member_id
              AND t.tournament_id = @tournament_id
              AND t.registration_status = 'registered'
        )
            THROW 51406, 'MEMBER_ALREADY_ON_TOURNAMENT_TEAM', 1;

        INSERT INTO dbo.team_member (team_id, member_id)
        VALUES (@team_id, @member_id);

        COMMIT TRANSACTION;
        SELECT tm.team_id, tm.member_id, u.user_name,
               LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))) AS full_name
        FROM dbo.team_member tm
        JOIN dbo.[user] u ON u.user_id = tm.member_id
        WHERE tm.team_id = @team_id AND tm.member_id = @member_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_member_lookup_for_team
    @query NVARCHAR(100),
    @tournament_id INT = NULL,
    @exclude_member_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET @query = LTRIM(RTRIM(COALESCE(@query, N'')));

    SELECT TOP (20)
        u.user_id AS member_id,
        u.user_id,
        LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))) AS full_name,
        u.user_name
    FROM dbo.[member] m
    JOIN dbo.[user] u ON u.user_id = m.user_id
    WHERE (
        @exclude_member_id IS NULL
        OR m.user_id <> @exclude_member_id
    )
    AND (
        @query = N''
        OR LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))) LIKE N'%' + @query + N'%'
        OR u.user_name LIKE N'%' + @query + N'%'
    )
    AND (
        @tournament_id IS NULL
        OR NOT EXISTS (
            SELECT 1 FROM dbo.team_member tm
            JOIN dbo.team t ON t.team_id = tm.team_id
            WHERE tm.member_id = m.user_id
              AND t.tournament_id = @tournament_id
              AND t.registration_status = 'registered'
        )
    )
    ORDER BY u.first_name, u.last_name;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_match_start
    @admin_user_id INT,
    @match_id INT,
    @referee_id INT = NULL,
    @court_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_user_id)
        THROW 51300, 'UNAUTHORIZED_ADMIN', 1;

    IF @referee_id IS NULL
        THROW 51329, 'REFEREE_REQUIRED', 1;
    IF @court_id IS NULL
        THROW 51338, 'COURT_REQUIRED', 1;

    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @tournament_id INT, @m_status VARCHAR(20), @t_status VARCHAR(30),
                @team1_id INT, @team2_id INT, @t_sport_id INT;

        SELECT
            @tournament_id = m.tournament_id,
            @m_status = m.match_status,
            @team1_id = m.team1_id,
            @team2_id = m.team2_id,
            @t_status = tr.status,
            @t_sport_id = tr.sport_id
        FROM dbo.[match] m WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.tournament tr WITH (UPDLOCK, HOLDLOCK) ON tr.tournament_id = m.tournament_id
        WHERE m.match_id = @match_id;

        IF @tournament_id IS NULL THROW 51008, 'MATCH_NOT_FOUND', 1;
        IF @t_status IN ('draft', 'open', 'completed', 'cancelled')
            THROW 51355, 'TOURNAMENT_NOT_READY_FOR_MATCH', 1;
        IF @m_status = 'completed'
            THROW 51365, 'MATCH_RESULT_LOCKED', 1;
        IF @m_status = 'in_progress'
            THROW 51359, 'MATCH_ALREADY_STARTED', 1;
        IF @team1_id IS NULL OR @team2_id IS NULL
            THROW 51357, 'MATCH_PARTICIPANTS_TBD', 1;

        DECLARE @c_sport_id INT, @c_status VARCHAR(20), @c_name NVARCHAR(100);
        SELECT
            @c_sport_id = sport_id,
            @c_status = status,
            @c_name = name
        FROM dbo.court WITH (UPDLOCK, HOLDLOCK)
        WHERE court_id = @court_id;

        IF @c_sport_id IS NULL THROW 51339, 'COURT_NOT_FOUND', 1;
        IF @c_status = 'closed' THROW 51340, 'COURT_UNAVAILABLE', 1;
        IF @c_sport_id <> @t_sport_id THROW 51341, 'COURT_SPORT_MISMATCH', 1;
        IF EXISTS (
            SELECT 1 FROM dbo.[match] WITH (UPDLOCK, HOLDLOCK)
            WHERE match_id <> @match_id
              AND court_id = @court_id
              AND match_status = 'in_progress'
        )
            THROW 51342, 'COURT_CONFLICT', 1;

        DECLARE @r_sport_id INT, @r_available BIT, @r_name NVARCHAR(120);
        SELECT
            @r_sport_id = sport_id,
            @r_available = is_available,
            @r_name = LTRIM(RTRIM(CONCAT(first_name, N' ', last_name)))
        FROM dbo.referee WITH (UPDLOCK, HOLDLOCK)
        WHERE referee_id = @referee_id;

        IF @r_sport_id IS NULL THROW 51334, 'REFEREE_NOT_FOUND', 1;
        IF @r_available = 0 THROW 51335, 'REFEREE_UNAVAILABLE', 1;
        IF @r_sport_id <> @t_sport_id THROW 51336, 'REFEREE_SPORT_MISMATCH', 1;
        IF EXISTS (
            SELECT 1 FROM dbo.[match] WITH (UPDLOCK, HOLDLOCK)
            WHERE match_id <> @match_id
              AND referee_id = @referee_id
              AND match_status = 'in_progress'
        )
            THROW 51337, 'REFEREE_CONFLICT', 1;

        UPDATE dbo.[match]
        SET referee_id = @referee_id,
            court_id = @court_id,
            match_status = 'in_progress',
            started_at = SYSUTCDATETIME()
        WHERE match_id = @match_id;

        IF @t_status = 'full'
            UPDATE dbo.tournament SET status = 'in_progress' WHERE tournament_id = @tournament_id;

        INSERT INTO dbo.tournament_match_audit (match_id, tournament_id, changed_by_admin_id, action, note)
        VALUES (@match_id, @tournament_id, @admin_user_id, 'started', CONCAT(N'Match started on ', @c_name, N' with referee ', @r_name));

        COMMIT TRANSACTION;
        SELECT * FROM dbo.[match] WHERE match_id = @match_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_match_record_result
    @admin_user_id INT,
    @match_id INT,
    @team1_score INT,
    @team2_score INT,
    @tie_break_type NVARCHAR(60) = NULL,
    @tie_break_team1_score INT = NULL,
    @tie_break_team2_score INT = NULL,
    @tie_break_note NVARCHAR(200) = NULL,
    @finalize BIT = 1,
    @correction_note NVARCHAR(300) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.[admin] WHERE user_id = @admin_user_id)
        THROW 51300, 'UNAUTHORIZED_ADMIN', 1;

    IF @team1_score IS NULL OR @team2_score IS NULL OR @team1_score < 0 OR @team2_score < 0
        THROW 51360, 'INVALID_SCORE', 1;

    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @tournament_id INT, @team1_id INT, @team2_id INT, @m_status VARCHAR(20),
                @next_match_id INT, @next_match_slot TINYINT, @old_winner INT,
                @old_result NVARCHAR(150), @t_name NVARCHAR(150),
                @t_prize DECIMAL(10,2), @t_reserved DECIMAL(10,2), @t_prize_admin INT,
                @t_prize_paid_at DATETIME2, @round NVARCHAR(50);

        SELECT
            @tournament_id = m.tournament_id,
            @team1_id = m.team1_id,
            @team2_id = m.team2_id,
            @m_status = m.match_status,
            @next_match_id = m.next_match_id,
            @next_match_slot = m.next_match_slot,
            @old_winner = m.winner_team_id,
            @old_result = m.result,
            @round = m.round,
            @t_name = tr.name,
            @t_prize = tr.prize,
            @t_reserved = tr.reserved_prize_amount,
            @t_prize_admin = tr.prize_admin_id,
            @t_prize_paid_at = tr.prize_paid_at
        FROM dbo.[match] m WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.tournament tr WITH (UPDLOCK, HOLDLOCK) ON tr.tournament_id = m.tournament_id
        WHERE m.match_id = @match_id;

        IF @tournament_id IS NULL THROW 51008, 'MATCH_NOT_FOUND', 1;
        IF @m_status = 'completed'
            THROW 51365, 'MATCH_RESULT_LOCKED', 1;
        IF @m_status <> 'in_progress'
            THROW 51361, 'MATCH_MUST_BE_STARTED_FIRST', 1;

        IF @team1_score = @team2_score
            THROW 51345, 'TIED_SCORE_NOT_ALLOWED', 1;

        DECLARE @winner_id INT = CASE WHEN @team1_score > @team2_score THEN @team1_id ELSE @team2_id END;
        DECLARE @loser_id INT = CASE WHEN @team1_score > @team2_score THEN @team2_id ELSE @team1_id END;
        DECLARE @display_result NVARCHAR(100) = CONCAT(@team1_score, N'–', @team2_score);

        UPDATE dbo.team SET is_eliminated = 1 WHERE team_id = @loser_id;
        UPDATE dbo.team SET is_eliminated = 0 WHERE team_id = @winner_id;

        UPDATE dbo.[match]
        SET team1_score = @team1_score,
            team2_score = @team2_score,
            tie_break_type = NULL,
            tie_break_team1_score = NULL,
            tie_break_team2_score = NULL,
            tie_break_note = NULL,
            result = @display_result,
            winner_team_id = @winner_id,
            match_status = 'completed',
            completed_at = SYSUTCDATETIME()
        WHERE match_id = @match_id;

        -- Advance winner into next bracket slot
        IF @next_match_id IS NOT NULL
        BEGIN
            IF @next_match_slot = 1
                UPDATE dbo.[match] SET team1_id = @winner_id WHERE match_id = @next_match_id;
            ELSE
                UPDATE dbo.[match] SET team2_id = @winner_id WHERE match_id = @next_match_id;
        END;

        INSERT INTO dbo.tournament_match_audit (
            match_id, tournament_id, changed_by_admin_id,
            action, old_result, new_result, old_winner_team_id, new_winner_team_id, note
        )
        VALUES (
            @match_id, @tournament_id, @admin_user_id,
            'finalized',
            @old_result, @display_result, @old_winner, @winner_id, @correction_note
        );

        -- If this was the Final, complete the tournament and pay the prize once
        IF @next_match_id IS NULL
        BEGIN
            DECLARE @winner_name NVARCHAR(100), @winner_leader_id INT;
            SELECT @winner_name = name, @winner_leader_id = head_member_id
            FROM dbo.team WHERE team_id = @winner_id;

            UPDATE dbo.tournament
            SET status = 'completed',
                winner_team_id = @winner_id,
                winner_team_name_snapshot = @winner_name
            WHERE tournament_id = @tournament_id;

            IF @t_prize > 0 AND @t_prize_paid_at IS NULL
               AND NOT EXISTS (
                   SELECT 1 FROM dbo.tournament_wallet_ledger
                   WHERE tournament_id = @tournament_id AND entry_type = 'prize_payout'
               )
            BEGIN
                UPDATE dbo.[user]
                SET wallet_balance = wallet_balance + @t_prize
                WHERE user_id = @winner_leader_id;

                INSERT INTO dbo.tournament_wallet_ledger (tournament_id, team_id, user_id, entry_type, amount)
                VALUES (@tournament_id, @winner_id, @winner_leader_id, 'prize_payout', @t_prize);

                INSERT INTO dbo.wallet_transaction (user_id, amount, type, description)
                VALUES (@winner_leader_id, @t_prize, 'tournament_prize',
                    CONCAT(N'Champion prize for winning ', @t_name, N' (', @winner_name, N')'));

                UPDATE dbo.tournament
                SET prize_paid_at = SYSUTCDATETIME()
                WHERE tournament_id = @tournament_id;
            END;

            DECLARE @champ_notif INT;
            INSERT INTO dbo.notification (message, type)
            VALUES (CONCAT(N'Congratulations! ', @winner_name, N' won ', @t_name, N'.'), 'tournament_champion');
            SET @champ_notif = CONVERT(INT, SCOPE_IDENTITY());
            INSERT INTO dbo.user_notification (notification_id, user_id, is_read)
            SELECT DISTINCT @champ_notif, tm.member_id, 0
            FROM dbo.team_member tm
            WHERE tm.team_id = @winner_id;
        END;

        COMMIT TRANSACTION;
        SELECT * FROM dbo.[match] WHERE match_id = @match_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_tournament_list
    @status VARCHAR(30) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        t.tournament_id,
        t.name,
        t.sport_id,
        s.name AS sport_name,
        t.entry_fee,
        t.max_teams,
        t.team_size,
        t.tie_break_rule,
        t.prize,
        t.reserved_prize_amount,
        t.winner_team_id,
        COALESCE(w.name, t.winner_team_name_snapshot) AS winner_team_name,
        t.status,
        t.status AS display_status,
        t.bracket_locked_at,
        t.cancelled_at,
        (SELECT COUNT(*) FROM dbo.team tm WHERE tm.tournament_id = t.tournament_id AND tm.registration_status = 'registered') AS registered_teams,
        (SELECT COUNT(*) FROM dbo.[match] m WHERE m.tournament_id = t.tournament_id) AS match_count
    FROM dbo.tournament t
    JOIN dbo.sport s ON s.sport_id = t.sport_id
    LEFT JOIN dbo.team w ON w.team_id = t.winner_team_id
    WHERE (@status IS NULL OR t.status = @status)
    ORDER BY t.tournament_id DESC;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_tournament_get
    @tournament_id INT
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. Tournament summary
    SELECT
        t.tournament_id,
        t.name,
        t.sport_id,
        s.name AS sport_name,
        t.entry_fee,
        t.max_teams,
        t.team_size,
        t.tie_break_rule,
        t.prize,
        t.reserved_prize_amount,
        t.prize_paid_at,
        t.prize_refunded_at,
        t.bracket_locked_at,
        t.cancelled_at,
        t.winner_team_id,
        COALESCE(w.name, t.winner_team_name_snapshot) AS winner_team_name,
        t.status,
        t.status AS display_status,
        (SELECT COUNT(*) FROM dbo.team tm WHERE tm.tournament_id = t.tournament_id AND tm.registration_status = 'registered') AS registered_teams
    FROM dbo.tournament t
    JOIN dbo.sport s ON s.sport_id = t.sport_id
    LEFT JOIN dbo.team w ON w.team_id = t.winner_team_id
    WHERE t.tournament_id = @tournament_id;

    -- 2. Teams
    SELECT
        tm.team_id,
        tm.name AS team_name,
        tm.tournament_id,
        tm.head_member_id,
        tr.team_size AS max_members,
        LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))) AS leader_name,
        (SELECT COUNT(*) FROM dbo.team_member mem WHERE mem.team_id = tm.team_id) AS member_count,
        tm.registered_at,
        tm.amount_paid,
        tm.is_eliminated,
        tm.registration_status,
        tm.fee_refunded_at
    FROM dbo.team tm
    JOIN dbo.tournament tr ON tr.tournament_id = tm.tournament_id
    LEFT JOIN dbo.[user] u ON u.user_id = tm.head_member_id
    WHERE tm.tournament_id = @tournament_id
    ORDER BY tm.name ASC;

    -- 3. Bracket matches
    SELECT
        m.match_id,
        m.tournament_id,
        m.round,
        m.round_number,
        m.slot_number,
        m.next_match_id,
        m.next_match_slot,
        m.source_match1_id,
        m.source_match2_id,
        m.match_status AS status,
        m.result,
        m.team1_score,
        m.team2_score,
        m.team1_id,
        t1.name AS team1_name,
        m.team2_id,
        t2.name AS team2_name,
        m.winner_team_id,
        tw.name AS winner_team_name,
        m.court_id,
        c.name AS court_name,
        m.referee_id,
        CASE WHEN rf.referee_id IS NOT NULL THEN LTRIM(RTRIM(CONCAT(rf.first_name, N' ', rf.last_name))) ELSE NULL END AS referee_name,
        m.started_at,
        m.completed_at
    FROM dbo.[match] m
    LEFT JOIN dbo.team t1 ON t1.team_id = m.team1_id
    LEFT JOIN dbo.team t2 ON t2.team_id = m.team2_id
    LEFT JOIN dbo.team tw ON tw.team_id = m.winner_team_id
    LEFT JOIN dbo.court c ON c.court_id = m.court_id
    LEFT JOIN dbo.referee rf ON rf.referee_id = m.referee_id
    WHERE m.tournament_id = @tournament_id
    ORDER BY COALESCE(m.round_number, 99) ASC, COALESCE(m.slot_number, m.match_id) ASC;

    -- 4. Team rosters
    SELECT
        mem.team_id,
        mem.member_id,
        LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))) AS full_name,
        u.user_name,
        CAST(CASE WHEN t.head_member_id = mem.member_id THEN 1 ELSE 0 END AS BIT) AS is_leader
    FROM dbo.team_member mem
    JOIN dbo.team t ON t.team_id = mem.team_id
    JOIN dbo.[user] u ON u.user_id = mem.member_id
    WHERE t.tournament_id = @tournament_id
    ORDER BY is_leader DESC, u.first_name, u.last_name;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_admin_get_tournament_data
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. Tournaments
    SELECT
        t.tournament_id,
        t.name,
        t.sport_id,
        s.name AS sport_name,
        t.entry_fee,
        t.max_teams,
        t.team_size,
        t.tie_break_rule,
        t.prize,
        t.reserved_prize_amount,
        t.prize_paid_at,
        t.prize_refunded_at,
        t.bracket_locked_at,
        t.cancelled_at,
        t.winner_team_id,
        COALESCE(w.name, t.winner_team_name_snapshot) AS winner_team_name,
        t.status,
        t.status AS display_status,
        (SELECT COUNT(*) FROM dbo.team tm WHERE tm.tournament_id = t.tournament_id AND tm.registration_status = 'registered') AS registered_teams,
        COALESCE((SELECT STRING_AGG(CONVERT(VARCHAR(20), tm.team_id), ',') FROM dbo.team tm WHERE tm.tournament_id = t.tournament_id AND tm.registration_status = 'registered'), '') AS registered_team_ids_csv
    FROM dbo.tournament t
    JOIN dbo.sport s ON s.sport_id = t.sport_id
    LEFT JOIN dbo.team w ON w.team_id = t.winner_team_id
    ORDER BY
        CASE t.status
            WHEN 'in_progress' THEN 1
            WHEN 'full' THEN 2
            WHEN 'open' THEN 3
            WHEN 'draft' THEN 4
            WHEN 'completed' THEN 5
            ELSE 6
        END,
        t.tournament_id DESC;

    -- 2. Teams
    SELECT
        tm.team_id,
        tm.name,
        tr.tournament_id,
        tr.name AS tournament_name,
        tr.sport_id,
        s.name AS sport_name,
        tm.head_member_id,
        LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))) AS head_name,
        tr.team_size AS max_members,
        tm.amount_paid,
        tm.is_eliminated,
        tm.registration_status,
        tm.fee_refunded_at,
        COUNT(DISTINCT ttm.member_id) AS member_count
    FROM dbo.team tm
    JOIN dbo.tournament tr ON tr.tournament_id = tm.tournament_id
    JOIN dbo.sport s ON s.sport_id = tr.sport_id
    LEFT JOIN dbo.[user] u ON u.user_id = tm.head_member_id
    LEFT JOIN dbo.team_member ttm ON ttm.team_id = tm.team_id
    GROUP BY
        tm.team_id, tm.name, tr.tournament_id, tr.name, tr.sport_id, s.name,
        tm.head_member_id, u.first_name, u.last_name, tr.team_size,
        tm.amount_paid, tm.is_eliminated, tm.registration_status, tm.fee_refunded_at
    ORDER BY tr.name, tm.name;

    -- 3. Matches & bracket slots
    SELECT
        m.match_id,
        m.tournament_id,
        m.round,
        m.round_number,
        m.slot_number,
        m.next_match_id,
        m.next_match_slot,
        m.source_match1_id,
        m.source_match2_id,
        m.team1_id,
        t1.name AS team1_name,
        m.team2_id,
        t2.name AS team2_name,
        m.winner_team_id,
        tw.name AS winner_team_name,
        m.court_id,
        c.name AS court_name,
        m.referee_id,
        CASE WHEN r.referee_id IS NOT NULL THEN LTRIM(RTRIM(CONCAT(r.first_name, N' ', r.last_name))) ELSE NULL END AS referee_name,
        m.result,
        m.team1_score,
        m.team2_score,
        m.match_status AS status,
        m.started_at,
        m.completed_at
    FROM dbo.[match] m
    LEFT JOIN dbo.team t1 ON t1.team_id = m.team1_id
    LEFT JOIN dbo.team t2 ON t2.team_id = m.team2_id
    LEFT JOIN dbo.team tw ON tw.team_id = m.winner_team_id
    LEFT JOIN dbo.court c ON c.court_id = m.court_id
    LEFT JOIN dbo.referee r ON r.referee_id = m.referee_id
    ORDER BY m.tournament_id DESC, COALESCE(m.round_number, 99) ASC, COALESCE(m.slot_number, m.match_id) ASC;

    -- 4. Referees (unavailable automatically while assigned to an in_progress match)
    SELECT
        r.referee_id,
        r.first_name,
        r.last_name,
        r.phone,
        r.salary,
        r.sport_id,
        s.name AS sport_name,
        CAST(CASE
            WHEN r.is_available = 0 THEN 0
            WHEN EXISTS (
                SELECT 1 FROM dbo.[match] m
                WHERE m.referee_id = r.referee_id AND m.match_status = 'in_progress'
            ) THEN 0
            ELSE 1
        END AS BIT) AS is_available,
        CAST(CASE
            WHEN EXISTS (
                SELECT 1 FROM dbo.[match] m
                WHERE m.referee_id = r.referee_id AND m.match_status = 'in_progress'
            ) THEN 1
            ELSE 0
        END AS BIT) AS in_match_now
    FROM dbo.referee r
    JOIN dbo.sport s ON s.sport_id = r.sport_id
    ORDER BY r.last_name, r.first_name;

    -- 5. Match Audit Trail (latest 100 entries)
    SELECT TOP (100)
        a.audit_id,
        a.match_id,
        a.tournament_id,
        a.action,
        a.old_result,
        a.new_result,
        a.note,
        a.created_at,
        LTRIM(RTRIM(CONCAT(u.first_name, N' ', u.last_name))) AS admin_name
    FROM dbo.tournament_match_audit a
    LEFT JOIN dbo.[user] u ON u.user_id = a.changed_by_admin_id
    ORDER BY a.created_at DESC, a.audit_id DESC;
END;
GO

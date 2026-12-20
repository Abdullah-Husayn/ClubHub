IF OBJECT_ID('dbo.tournament_wallet_operation', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.tournament_wallet_operation (
        transaction_id INT NOT NULL PRIMARY KEY,
        tournament_id INT NOT NULL,
        team_id INT NULL,
        operation_code VARCHAR(30) NOT NULL,
        created_at DATETIME2(0) NOT NULL CONSTRAINT DF_TournamentWalletOperation_CreatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT CK_TournamentWalletOperation_Code CHECK (operation_code IN (
            'prize_reserve', 'prize_release', 'prize_payout',
            'team_fee_debit', 'team_fee_income', 'team_member_refund', 'team_admin_refund'
        )),
        CONSTRAINT FK_TournamentWalletOperation_Transaction FOREIGN KEY (transaction_id)
            REFERENCES dbo.wallet_transaction(transaction_id) ON DELETE CASCADE,
        CONSTRAINT FK_TournamentWalletOperation_Tournament FOREIGN KEY (tournament_id)
            REFERENCES dbo.tournament(tournament_id),
        CONSTRAINT FK_TournamentWalletOperation_Team FOREIGN KEY (team_id)
            REFERENCES dbo.team(team_id)
    );
END;
GO

CREATE TABLE #prior_prize_reserves (
    tournament_id INT NOT NULL,
    admin_user_id INT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    tournament_name NVARCHAR(150) NOT NULL
);

IF COL_LENGTH('dbo.tournament', 'prize_admin_id') IS NOT NULL
BEGIN
    EXEC sys.sp_executesql N'
        INSERT #prior_prize_reserves(tournament_id, admin_user_id, amount, tournament_name)
        SELECT operation.tournament_id, transaction_row.user_id, transaction_row.amount, tournament_row.name
        FROM dbo.tournament_wallet_operation operation
        JOIN dbo.wallet_transaction transaction_row ON transaction_row.transaction_id = operation.transaction_id
        JOIN dbo.tournament tournament_row ON tournament_row.tournament_id = operation.tournament_id
        WHERE operation.operation_code = ''prize_reserve''
          AND operation.team_id IS NULL
          AND NOT EXISTS (
              SELECT 1 FROM dbo.tournament_wallet_operation released
              WHERE released.tournament_id = operation.tournament_id
                AND released.team_id IS NULL
                AND released.operation_code = ''prize_release''
          );';

    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @tournament_id INT, @admin_user_id INT,
                @amount DECIMAL(10,2), @tournament_name NVARCHAR(150),
                @release_transaction_id INT;
        DECLARE reserve_cursor CURSOR LOCAL FAST_FORWARD FOR
            SELECT tournament_id, admin_user_id, amount, tournament_name
            FROM #prior_prize_reserves;

        OPEN reserve_cursor;
        FETCH NEXT FROM reserve_cursor INTO @tournament_id, @admin_user_id, @amount, @tournament_name;
        WHILE @@FETCH_STATUS = 0
        BEGIN
            UPDATE dbo.[user]
            SET wallet_balance = wallet_balance + @amount
            WHERE user_id = @admin_user_id;

            INSERT dbo.wallet_transaction(user_id, amount, type, description)
            VALUES (@admin_user_id, @amount, 'tournament_prize_release',
                    CONCAT(N'Returned previous prize reserve for ', @tournament_name));
            SET @release_transaction_id = CONVERT(INT, SCOPE_IDENTITY());

            INSERT dbo.tournament_wallet_operation(transaction_id, tournament_id, operation_code)
            VALUES (@release_transaction_id, @tournament_id, 'prize_release');

            FETCH NEXT FROM reserve_cursor INTO @tournament_id, @admin_user_id, @amount, @tournament_name;
        END;
        CLOSE reserve_cursor;
        DEALLOCATE reserve_cursor;

        IF EXISTS (
            SELECT 1 FROM sys.foreign_keys
            WHERE parent_object_id = OBJECT_ID('dbo.tournament')
              AND name = 'FK_Tournament_PrizeAdmin'
        )
            EXEC(N'ALTER TABLE dbo.tournament DROP CONSTRAINT FK_Tournament_PrizeAdmin');

        EXEC(N'ALTER TABLE dbo.tournament DROP COLUMN prize_admin_id');

        IF COL_LENGTH('dbo.tournament', 'winner_team_name_snapshot') IS NOT NULL
            EXEC(N'ALTER TABLE dbo.tournament DROP COLUMN winner_team_name_snapshot');

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
ELSE IF COL_LENGTH('dbo.tournament', 'winner_team_name_snapshot') IS NOT NULL
    EXEC(N'ALTER TABLE dbo.tournament DROP COLUMN winner_team_name_snapshot');
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE object_id = OBJECT_ID('dbo.tournament_wallet_operation')
      AND name = 'UX_TournamentWalletOperation_Once'
)
    CREATE UNIQUE INDEX UX_TournamentWalletOperation_Once
        ON dbo.tournament_wallet_operation(tournament_id, team_id, operation_code);
GO

IF COL_LENGTH('dbo.wallet_transaction', 'source_type') IS NOT NULL
   AND COL_LENGTH('dbo.wallet_transaction', 'source_id') IS NOT NULL
   AND COL_LENGTH('dbo.wallet_transaction', 'source_item_id') IS NOT NULL
BEGIN
    BEGIN TRY
        BEGIN TRANSACTION;

        EXEC sys.sp_executesql N'
            INSERT dbo.tournament_wallet_operation(transaction_id, tournament_id, team_id, operation_code)
            SELECT wt.transaction_id,
                   wt.source_id,
                   NULLIF(wt.source_item_id, 0),
                   CASE wt.type
                       WHEN ''tournament_prize_reserve'' THEN ''prize_reserve''
                       WHEN ''tournament_prize_release'' THEN ''prize_release''
                       WHEN ''tournament_prize'' THEN ''prize_payout''
                       WHEN ''tournament_fee'' THEN ''team_fee_debit''
                       WHEN ''tournament_fee_income'' THEN ''team_fee_income''
                       WHEN ''tournament_refund'' THEN
                           CASE WHEN t.head_member_id = wt.user_id THEN ''team_member_refund'' ELSE ''team_admin_refund'' END
                   END
            FROM dbo.wallet_transaction wt
            LEFT JOIN dbo.team t ON t.team_id = NULLIF(wt.source_item_id, 0)
            WHERE wt.source_type = ''tournament''
              AND wt.source_id IS NOT NULL
              AND wt.type IN (
                  ''tournament_prize_reserve'', ''tournament_prize_release'', ''tournament_prize'',
                  ''tournament_fee'', ''tournament_fee_income'', ''tournament_refund''
              )
              AND NOT EXISTS (
                  SELECT 1 FROM dbo.tournament_wallet_operation existing
                  WHERE existing.transaction_id = wt.transaction_id
              );';

        IF EXISTS (
            SELECT 1 FROM sys.indexes
            WHERE object_id = OBJECT_ID('dbo.wallet_transaction')
              AND name = 'UX_WalletTransaction_TournamentOperation'
        )
            EXEC(N'DROP INDEX UX_WalletTransaction_TournamentOperation ON dbo.wallet_transaction');

        EXEC(N'ALTER TABLE dbo.wallet_transaction DROP COLUMN source_type, source_id, source_item_id');
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

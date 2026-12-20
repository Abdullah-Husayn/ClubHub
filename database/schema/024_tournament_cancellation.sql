IF OBJECT_ID('dbo.tournament_cancellation', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.tournament_cancellation (
        tournament_id INT NOT NULL PRIMARY KEY,
        cancelled_at DATETIME2(0) NOT NULL CONSTRAINT DF_TournamentCancellation_CancelledAt DEFAULT SYSUTCDATETIME(),
        cancelled_by_admin_id INT NOT NULL,
        CONSTRAINT FK_TournamentCancellation_Tournament FOREIGN KEY (tournament_id)
            REFERENCES dbo.tournament(tournament_id) ON DELETE CASCADE,
        CONSTRAINT FK_TournamentCancellation_Admin FOREIGN KEY (cancelled_by_admin_id)
            REFERENCES dbo.[admin](user_id)
    );
END;
GO

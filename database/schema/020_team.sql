IF OBJECT_ID('dbo.team', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.team (
        team_id INT IDENTITY(1,1) PRIMARY KEY,
        tournament_id INT NULL,
        name NVARCHAR(100) NOT NULL,
        head_member_id INT NOT NULL,
        amount_paid DECIMAL(10,2) NOT NULL CONSTRAINT DF_Team_AmountPaid DEFAULT (0.00),
        fee_paid_to_admin_id INT NULL,
        fee_refunded_at DATETIME2(0) NULL,
        registration_status VARCHAR(20) NOT NULL CONSTRAINT DF_Team_RegistrationStatus DEFAULT ('registered'),
        is_eliminated BIT NOT NULL CONSTRAINT DF_Team_IsEliminated DEFAULT (0),
        created_at DATETIME2(0) NOT NULL CONSTRAINT DF_Team_CreatedAt DEFAULT SYSUTCDATETIME(),
        registered_at DATETIME2(0) NOT NULL CONSTRAINT DF_Team_RegisteredAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT CK_Team_AmountPaid CHECK (amount_paid >= 0),
        CONSTRAINT CK_Team_RegistrationStatus CHECK (registration_status IN ('registered', 'refunded')),
        CONSTRAINT FK_Team_HeadMember FOREIGN KEY (head_member_id) REFERENCES dbo.[member](user_id),
        CONSTRAINT FK_Team_FeePaidToAdmin FOREIGN KEY (fee_paid_to_admin_id) REFERENCES dbo.[admin](user_id)
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_Team_Tournament_Name' AND object_id = OBJECT_ID('dbo.team'))
    CREATE UNIQUE INDEX UX_Team_Tournament_Name ON dbo.team(tournament_id, name);
GO

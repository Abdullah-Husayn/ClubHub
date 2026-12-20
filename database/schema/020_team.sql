IF OBJECT_ID('dbo.team', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.team (
        team_id INT IDENTITY(1,1) PRIMARY KEY,
        tournament_id INT NULL,
        name NVARCHAR(100) NOT NULL,
        head_member_id INT NOT NULL,
        amount_paid DECIMAL(10,2) NOT NULL CONSTRAINT DF_Team_AmountPaid DEFAULT (0.00),
        registration_status VARCHAR(20) NOT NULL CONSTRAINT DF_Team_RegistrationStatus DEFAULT ('registered'),
        is_eliminated BIT NOT NULL CONSTRAINT DF_Team_IsEliminated DEFAULT (0),
        created_at DATETIME2(0) NOT NULL CONSTRAINT DF_Team_CreatedAt DEFAULT SYSUTCDATETIME(),
        registered_at DATETIME2(0) NOT NULL CONSTRAINT DF_Team_RegisteredAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT CK_Team_AmountPaid CHECK (amount_paid >= 0),
        CONSTRAINT CK_Team_RegistrationStatus CHECK (registration_status IN ('registered', 'refunded')),
        CONSTRAINT FK_Team_HeadMember FOREIGN KEY (head_member_id) REFERENCES dbo.[member](user_id)
    );
END;
GO

IF EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE parent_object_id = OBJECT_ID('dbo.team') AND name = 'FK_Team_FeePaidToAdmin'
)
    ALTER TABLE dbo.team DROP CONSTRAINT FK_Team_FeePaidToAdmin;
GO

IF COL_LENGTH('dbo.team', 'fee_paid_to_admin_id') IS NOT NULL
    ALTER TABLE dbo.team DROP COLUMN fee_paid_to_admin_id;
GO

IF COL_LENGTH('dbo.team', 'fee_refunded_at') IS NOT NULL
    ALTER TABLE dbo.team DROP COLUMN fee_refunded_at;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_Team_Tournament_Name' AND object_id = OBJECT_ID('dbo.team'))
    CREATE UNIQUE INDEX UX_Team_Tournament_Name ON dbo.team(tournament_id, name);
GO

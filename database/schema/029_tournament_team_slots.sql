/* Tournament teams use unique slots so capacity and bracket placement remain stable. */
IF COL_LENGTH('dbo.team', 'slot_number') IS NULL
    ALTER TABLE dbo.team ADD slot_number INT NULL;
GO

;WITH UnassignedTeams AS (
    SELECT team_id,
           ROW_NUMBER() OVER (PARTITION BY tournament_id ORDER BY team_id) AS slot_number
    FROM dbo.team
    WHERE tournament_id IS NOT NULL AND slot_number IS NULL
)
UPDATE team
SET slot_number = UnassignedTeams.slot_number
FROM dbo.team AS team
JOIN UnassignedTeams ON UnassignedTeams.team_id = team.team_id;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = 'CK_team_tournament_slot_pair'
      AND parent_object_id = OBJECT_ID('dbo.team')
)
    ALTER TABLE dbo.team ADD CONSTRAINT CK_team_tournament_slot_pair CHECK (
        (tournament_id IS NULL AND slot_number IS NULL)
        OR (tournament_id IS NOT NULL AND slot_number IS NOT NULL AND slot_number BETWEEN 1 AND 64)
    );
GO

IF EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'UX_team_tournament_slot'
      AND object_id = OBJECT_ID('dbo.team')
      AND filter_definition IS NULL
)
    DROP INDEX UX_team_tournament_slot ON dbo.team;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'UX_team_tournament_slot'
      AND object_id = OBJECT_ID('dbo.team')
)
    CREATE UNIQUE INDEX UX_team_tournament_slot
        ON dbo.team(tournament_id, slot_number)
        WHERE tournament_id IS NOT NULL AND slot_number IS NOT NULL;
GO

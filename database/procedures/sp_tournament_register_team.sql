-- Team creation now inserts the team with its tournament_id and charges the
-- entry fee atomically; the separate registration procedure is retired.
DROP PROCEDURE IF EXISTS dbo.sp_tournament_register_team;
GO

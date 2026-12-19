-- ============================================================================
-- Migration 030: Remove date, time, court, and referee scheduling from
-- tournaments and tournament matches ONLY.
-- Preserves scheduling for court bookings, training sessions, maintenance,
-- and non-tournament referee features.
-- Idempotent and safe to re-run.
-- ============================================================================

-- 1. Drop obsolete tournament scheduling procedures
IF OBJECT_ID('dbo.sp_match_schedule', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_match_schedule;
GO

IF OBJECT_ID('dbo.sp_admin_create_tournament_match', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_admin_create_tournament_match;
GO

-- 2. Drop check constraints / default constraints / indexes on dbo.tournament
--    referencing start_date, start_time, end_date, or match_duration_hours
DECLARE @sql NVARCHAR(MAX) = N'';

SELECT @sql += N'ALTER TABLE dbo.[tournament] DROP CONSTRAINT ' + QUOTENAME(cc.name) + N';' + CHAR(10)
FROM sys.check_constraints cc
WHERE cc.parent_object_id = OBJECT_ID('dbo.[tournament]')
  AND (
      cc.definition LIKE '%start_date%'
      OR cc.definition LIKE '%end_date%'
      OR cc.definition LIKE '%start_time%'
      OR cc.definition LIKE '%match_duration_hours%'
  );

SELECT @sql += N'ALTER TABLE dbo.[tournament] DROP CONSTRAINT ' + QUOTENAME(dc.name) + N';' + CHAR(10)
FROM sys.default_constraints dc
JOIN sys.columns c ON c.object_id = dc.parent_object_id AND c.column_id = dc.parent_column_id
WHERE dc.parent_object_id = OBJECT_ID('dbo.[tournament]')
  AND c.name IN ('start_date', 'start_time', 'end_date', 'match_duration_hours');

SELECT @sql += N'DROP INDEX ' + QUOTENAME(i.name) + N' ON dbo.[tournament];' + CHAR(10)
FROM sys.indexes i
WHERE i.object_id = OBJECT_ID('dbo.[tournament]')
  AND i.is_primary_key = 0
  AND i.is_unique_constraint = 0
  AND EXISTS (
      SELECT 1
      FROM sys.index_columns ic
      JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
      WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND c.name IN ('start_date', 'start_time', 'end_date', 'match_duration_hours')
  );

IF LEN(@sql) > 0 EXEC sp_executesql @sql;
GO

IF COL_LENGTH('dbo.[tournament]', 'start_date') IS NOT NULL
    ALTER TABLE dbo.[tournament] DROP COLUMN start_date;
IF COL_LENGTH('dbo.[tournament]', 'start_time') IS NOT NULL
    ALTER TABLE dbo.[tournament] DROP COLUMN start_time;
IF COL_LENGTH('dbo.[tournament]', 'end_date') IS NOT NULL
    ALTER TABLE dbo.[tournament] DROP COLUMN end_date;
IF COL_LENGTH('dbo.[tournament]', 'match_duration_hours') IS NOT NULL
    ALTER TABLE dbo.[tournament] DROP COLUMN match_duration_hours;
GO

-- 3. Drop foreign keys, check constraints, default constraints, and indexes
--    on dbo.[match] referencing court_id, referee_id, match_date, start_time, end_time
DECLARE @msql NVARCHAR(MAX) = N'';

SELECT @msql += N'ALTER TABLE dbo.[match] DROP CONSTRAINT ' + QUOTENAME(fk.name) + N';' + CHAR(10)
FROM sys.foreign_keys fk
JOIN sys.foreign_key_columns fkc ON fkc.constraint_object_id = fk.object_id
JOIN sys.columns c ON c.object_id = fkc.parent_object_id AND c.column_id = fkc.parent_column_id
WHERE fk.parent_object_id = OBJECT_ID('dbo.[match]')
  AND c.name IN ('court_id', 'referee_id');

SELECT @msql += N'ALTER TABLE dbo.[match] DROP CONSTRAINT ' + QUOTENAME(cc.name) + N';' + CHAR(10)
FROM sys.check_constraints cc
WHERE cc.parent_object_id = OBJECT_ID('dbo.[match]')
  AND (
      cc.definition LIKE '%match_date%'
      OR cc.definition LIKE '%start_time%'
      OR cc.definition LIKE '%end_time%'
      OR cc.definition LIKE '%court_id%'
      OR cc.definition LIKE '%referee_id%'
  );

SELECT @msql += N'ALTER TABLE dbo.[match] DROP CONSTRAINT ' + QUOTENAME(dc.name) + N';' + CHAR(10)
FROM sys.default_constraints dc
JOIN sys.columns c ON c.object_id = dc.parent_object_id AND c.column_id = dc.parent_column_id
WHERE dc.parent_object_id = OBJECT_ID('dbo.[match]')
  AND c.name IN ('court_id', 'referee_id', 'match_date', 'start_time', 'end_time');

SELECT @msql += N'DROP INDEX ' + QUOTENAME(i.name) + N' ON dbo.[match];' + CHAR(10)
FROM sys.indexes i
WHERE i.object_id = OBJECT_ID('dbo.[match]')
  AND i.is_primary_key = 0
  AND i.is_unique_constraint = 0
  AND EXISTS (
      SELECT 1
      FROM sys.index_columns ic
      JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
      WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND c.name IN ('court_id', 'referee_id', 'match_date', 'start_time', 'end_time')
  );

IF LEN(@msql) > 0 EXEC sp_executesql @msql;
GO

IF COL_LENGTH('dbo.[match]', 'court_id') IS NOT NULL
    ALTER TABLE dbo.[match] DROP COLUMN court_id;
IF COL_LENGTH('dbo.[match]', 'referee_id') IS NOT NULL
    ALTER TABLE dbo.[match] DROP COLUMN referee_id;
IF COL_LENGTH('dbo.[match]', 'match_date') IS NOT NULL
    ALTER TABLE dbo.[match] DROP COLUMN match_date;
IF COL_LENGTH('dbo.[match]', 'start_time') IS NOT NULL
    ALTER TABLE dbo.[match] DROP COLUMN start_time;
IF COL_LENGTH('dbo.[match]', 'end_time') IS NOT NULL
    ALTER TABLE dbo.[match] DROP COLUMN end_time;
GO

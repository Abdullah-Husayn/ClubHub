/*
  Remove the obsolete team creator column. The owning team member is already
  represented by head_member_id, and the column is not part of the current
  team model. Drop any FK attached to the legacy column before dropping it.
*/
DECLARE @constraint SYSNAME, @drop_sql NVARCHAR(MAX);
DECLARE creator_fk CURSOR LOCAL FAST_FORWARD FOR
  SELECT DISTINCT fk.name
  FROM sys.foreign_keys fk
  JOIN sys.foreign_key_columns fkc ON fkc.constraint_object_id=fk.object_id
  JOIN sys.columns c ON c.object_id=fkc.parent_object_id AND c.column_id=fkc.parent_column_id
  WHERE fkc.parent_object_id=OBJECT_ID('dbo.team') AND c.name='created_by_member_id';

OPEN creator_fk;
FETCH NEXT FROM creator_fk INTO @constraint;
WHILE @@FETCH_STATUS=0
BEGIN
  SET @drop_sql=N'ALTER TABLE dbo.team DROP CONSTRAINT '+QUOTENAME(@constraint);
  EXEC sys.sp_executesql @drop_sql;
  FETCH NEXT FROM creator_fk INTO @constraint;
END;
CLOSE creator_fk;
DEALLOCATE creator_fk;

IF COL_LENGTH('dbo.team','created_by_member_id') IS NOT NULL
  ALTER TABLE dbo.team DROP COLUMN created_by_member_id;
GO

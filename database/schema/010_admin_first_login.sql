-- Existing databases need nullable profile fields for newly hired admins.
DECLARE @username_constraint sysname;
SELECT @username_constraint = kc.name
FROM sys.key_constraints kc
JOIN sys.index_columns ic ON ic.object_id = kc.parent_object_id AND ic.index_id = kc.unique_index_id
JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
WHERE kc.parent_object_id = OBJECT_ID('dbo.[user]') AND kc.type = 'UQ' AND c.name = 'user_name';
IF @username_constraint IS NOT NULL
    EXEC(N'ALTER TABLE dbo.[user] DROP CONSTRAINT ' + QUOTENAME(@username_constraint));

ALTER TABLE dbo.[user] ALTER COLUMN user_name VARCHAR(50) NULL;
ALTER TABLE dbo.[user] ALTER COLUMN first_name NVARCHAR(50) NULL;
ALTER TABLE dbo.[user] ALTER COLUMN last_name NVARCHAR(50) NULL;
ALTER TABLE dbo.[user] ALTER COLUMN phone VARCHAR(25) NULL;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.[user]') AND name = 'UX_user_user_name')
    CREATE UNIQUE INDEX UX_user_user_name ON dbo.[user](user_name) WHERE user_name IS NOT NULL;
GO

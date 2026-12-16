-- Replace the surrogate coach_rating key with the member/coach natural key.
-- Existing data is preserved; the previous unique constraint already ensures
-- that each member/coach pair has at most one row.
IF OBJECT_ID('dbo.coach_rating', 'U') IS NOT NULL
BEGIN
    IF COL_LENGTH('dbo.coach_rating', 'rating_id') IS NOT NULL
    BEGIN
        DECLARE @coach_rating_pk SYSNAME;
        SELECT @coach_rating_pk = kc.name
        FROM sys.key_constraints AS kc
        WHERE kc.parent_object_id = OBJECT_ID('dbo.coach_rating')
          AND kc.type = 'PK';

        IF @coach_rating_pk IS NOT NULL
        BEGIN
            DECLARE @drop_coach_rating_pk NVARCHAR(4000) =
                N'ALTER TABLE dbo.coach_rating DROP CONSTRAINT ' + QUOTENAME(@coach_rating_pk) + N';';
            EXEC sys.sp_executesql @drop_coach_rating_pk;
        END;

        IF EXISTS (
            SELECT 1
            FROM sys.key_constraints
            WHERE parent_object_id = OBJECT_ID('dbo.coach_rating')
              AND name = 'UQ_Member_Coach_Rating'
        )
        BEGIN
            ALTER TABLE dbo.coach_rating DROP CONSTRAINT UQ_Member_Coach_Rating;
        END;

        ALTER TABLE dbo.coach_rating DROP COLUMN rating_id;
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.key_constraints
        WHERE parent_object_id = OBJECT_ID('dbo.coach_rating')
          AND name = 'PK_coach_rating'
          AND type = 'PK'
    )
    BEGIN
        ALTER TABLE dbo.coach_rating
            ADD CONSTRAINT PK_coach_rating PRIMARY KEY (member_id, coach_id);
    END;
END;
GO

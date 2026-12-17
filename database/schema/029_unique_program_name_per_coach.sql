-- A coach can reuse a program name with another coach, but not their own.
IF OBJECT_ID(N'dbo.training_program', N'U') IS NOT NULL
   AND NOT EXISTS (
       SELECT 1 FROM sys.indexes
       WHERE object_id = OBJECT_ID(N'dbo.training_program')
         AND name = N'UQ_TrainingProgram_Coach_Title'
   )
BEGIN
    IF EXISTS (
        SELECT 1
        FROM dbo.training_program
        GROUP BY coach_id, title
        HAVING COUNT(*) > 1
    )
        THROW 56001, 'DUPLICATE_PROGRAM_NAMES_EXIST_FOR_COACH', 1;

    CREATE UNIQUE NONCLUSTERED INDEX UQ_TrainingProgram_Coach_Title
        ON dbo.training_program (coach_id, title);
END;

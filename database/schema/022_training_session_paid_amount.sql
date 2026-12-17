IF COL_LENGTH('dbo.training_session', 'amount_paid') IS NULL
BEGIN
    ALTER TABLE dbo.training_session
        ADD amount_paid DECIMAL(10,2) NULL;

    -- Existing sessions predate per-session charge tracking. Estimate their
    -- original charge from the court rate available during this migration.
    UPDATE ts
    SET amount_paid = ROUND(c.price_per_hour *
        CASE
            WHEN DATEDIFF(MINUTE, CAST(ts.start_time AS DATETIME), CAST(ts.end_time AS DATETIME)) <= 0
                THEN 1
            ELSE (DATEDIFF(MINUTE, CAST(ts.start_time AS DATETIME), CAST(ts.end_time AS DATETIME))
                  + CASE WHEN CONVERT(VARCHAR(8), ts.end_time, 108) = '23:59:59' THEN 1 ELSE 0 END) / 60.0
        END, 2)
    FROM dbo.training_session ts
    JOIN dbo.court c ON c.court_id = ts.court_id;

    ALTER TABLE dbo.training_session ALTER COLUMN amount_paid DECIMAL(10,2) NOT NULL;
    ALTER TABLE dbo.training_session ADD CONSTRAINT DF_TrainingSession_AmountPaid DEFAULT (0) FOR amount_paid;
END;
GO

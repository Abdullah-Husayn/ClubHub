IF OBJECT_ID('dbo.[member_membership]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[member_membership] (
        subscription_id INT IDENTITY(1,1) PRIMARY KEY,
        member_id INT NOT NULL,
        plan_id INT NOT NULL,
        start_date DATE NOT NULL DEFAULT CAST(GETUTCDATE() AS DATE),
        end_date DATE NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'active'
            CHECK (status IN ('active', 'expired', 'cancelled')),
        CONSTRAINT FK_Sub_Member FOREIGN KEY (member_id) 
            REFERENCES dbo.[member](user_id) ON DELETE CASCADE,
        CONSTRAINT FK_Sub_Plan FOREIGN KEY (plan_id) 
            REFERENCES dbo.[membership_plan](plan_id),
        CONSTRAINT CK_Subscription_Dates CHECK (end_date >= start_date)
    );
END
GO

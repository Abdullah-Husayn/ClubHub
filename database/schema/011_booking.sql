IF OBJECT_ID('dbo.[booking]', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.[booking] (
        booking_id INT IDENTITY(1,1) PRIMARY KEY,
        member_id INT NOT NULL,
        court_id INT NOT NULL,
        play_date DATE NOT NULL,
        start_time TIME(0) NOT NULL,
        end_time TIME(0) NOT NULL,
        base_price DECIMAL(10,2) NOT NULL CHECK (base_price >= 0),
        discount_applied DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (discount_applied >= 0),
        final_price DECIMAL(10,2) NOT NULL CHECK (final_price >= 0),
        status VARCHAR(20) NOT NULL DEFAULT 'confirmed'
            CHECK (status IN ('confirmed', 'cancelled', 'completed')),
        CONSTRAINT CK_Booking_Times CHECK (end_time > start_time),
        booked_at DATETIME2(0) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_Booking_Member FOREIGN KEY (member_id)
            REFERENCES dbo.[user](user_id),
        CONSTRAINT FK_Booking_Court FOREIGN KEY (court_id) 
            REFERENCES dbo.[court](court_id)
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_Booking_Court_Slot_Confirmed' AND object_id = OBJECT_ID('dbo.booking'))
    CREATE UNIQUE NONCLUSTERED INDEX UQ_Booking_Court_Slot_Confirmed
        ON dbo.[booking] (court_id, play_date, start_time)
        WHERE status = 'confirmed';
GO

/*
  ClubHub clean database initialization data.

  WARNING: npm run seed-db deletes every row in every user table in the
  configured ClubHub database, then inserts this demo dataset in one transaction.

  Demo login password hashes are copied from the current demo seed:
    Admin@2026 / Coach2026 / ClubHub2026 respectively.
  All timestamps/dates generated below are relative to the run date.
*/
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;

    -- Empty every project table regardless of foreign-key order. This makes
    -- the seed repeatable and guarantees a clean, predictable demo database.
    DECLARE @reset_sql NVARCHAR(MAX) = N'';
    SELECT @reset_sql += N'ALTER TABLE ' + QUOTENAME(SCHEMA_NAME(schema_id)) + N'.' + QUOTENAME(name)
        + N' NOCHECK CONSTRAINT ALL;' + CHAR(10)
    FROM sys.tables WHERE is_ms_shipped = 0;
    EXEC sys.sp_executesql @reset_sql;

    SET @reset_sql = N'';
    SELECT @reset_sql += N'DELETE FROM ' + QUOTENAME(SCHEMA_NAME(schema_id)) + N'.' + QUOTENAME(name) + N';' + CHAR(10)
    FROM sys.tables WHERE is_ms_shipped = 0;
    EXEC sys.sp_executesql @reset_sql;

    SET @reset_sql = N'';
    SELECT @reset_sql += N'ALTER TABLE ' + QUOTENAME(SCHEMA_NAME(schema_id)) + N'.' + QUOTENAME(name)
        + N' WITH CHECK CHECK CONSTRAINT ALL;' + CHAR(10)
    FROM sys.tables WHERE is_ms_shipped = 0;
    EXEC sys.sp_executesql @reset_sql;

    SET @reset_sql = N'';
    SELECT @reset_sql += N'DBCC CHECKIDENT (N''' + QUOTENAME(SCHEMA_NAME(t.schema_id)) + N'.' + QUOTENAME(t.name)
        + N''', RESEED, ' + CASE WHEN i.last_value IS NULL THEN N'1' ELSE N'0' END + N') WITH NO_INFOMSGS;' + CHAR(10)
    FROM sys.tables t
    JOIN sys.identity_columns i ON i.object_id = t.object_id
    WHERE t.is_ms_shipped = 0;
    EXEC sys.sp_executesql @reset_sql;

    DECLARE @users TABLE (user_name VARCHAR(50) PRIMARY KEY, user_id INT NOT NULL);
    DECLARE @courts TABLE (court_name NVARCHAR(100) PRIMARY KEY, court_id INT NOT NULL);
    DECLARE @programs TABLE (program_title NVARCHAR(150) PRIMARY KEY, program_id INT NOT NULL);
    DECLARE @tournaments TABLE (tournament_name NVARCHAR(150) PRIMARY KEY, tournament_id INT NOT NULL);
    DECLARE @teams TABLE (team_name NVARCHAR(100) PRIMARY KEY, team_id INT NOT NULL);

    -- Sports: 8 meaningful catalog rows.
    INSERT dbo.sport(name)
    VALUES (N'Football'), (N'Basketball'), (N'Tennis'), (N'Padel'),
           (N'Volleyball'), (N'Badminton'), (N'Squash'), (N'Futsal');

    -- Users: 5 admins, 5 coaches, and 25 members (35 users total).
    DECLARE @account_seed TABLE (
        user_name VARCHAR(50), user_type VARCHAR(10), first_name NVARCHAR(50),
        last_name NVARCHAR(50), email VARCHAR(100), phone VARCHAR(25), wallet_balance DECIMAL(10,2)
    );
    INSERT @account_seed VALUES
    ('admin1','admin',N'Club',N'Admin','admin1@clubhub.test','+201000000001',5000),
    ('admin2','admin',N'Sara',N'Adel','admin2@clubhub.test','+201000000002',5000),
    ('admin3','admin',N'Karim',N'Nabil','admin3@clubhub.test','+201000000003',5000),
    ('admin4','admin',N'Mona',N'Hassan','admin4@clubhub.test','+201000000004',5000),
    ('admin5','admin',N'Ali',N'Fawzy','admin5@clubhub.test','+201000000005',5000),
    ('coach1','coach',N'Ahmed',N'Khaled','coach1@clubhub.test','+201100000001',1000),
    ('coach2','coach',N'Mariam',N'Fawzy','coach2@clubhub.test','+201100000002',1000),
    ('coach3','coach',N'Youssef',N'Adel','coach3@clubhub.test','+201100000003',1000),
    ('coach4','coach',N'Salma',N'Hani','coach4@clubhub.test','+201100000004',1000),
    ('coach5','coach',N'Omar',N'Nabil','coach5@clubhub.test','+201100000005',1000),
    ('member01','member',N'Alex',N'Johnson','member01@clubhub.test','+201200000001',1500),
    ('member02','member',N'Omar',N'Khalil','member02@clubhub.test','+201200000002',1500),
    ('member03','member',N'Nour',N'Hassan','member03@clubhub.test','+201200000003',1500),
    ('member04','member',N'Youssef',N'Ali','member04@clubhub.test','+201200000004',1500),
    ('member05','member',N'Menna',N'Samir','member05@clubhub.test','+201200000005',1500),
    ('member06','member',N'Karim',N'Farouk','member06@clubhub.test','+201200000006',1500),
    ('member07','member',N'Layla',N'Ibrahim','member07@clubhub.test','+201200000007',1500),
    ('member08','member',N'Hana',N'Mostafa','member08@clubhub.test','+201200000008',1500),
    ('member09','member',N'Ziad',N'Fathy','member09@clubhub.test','+201200000009',1500),
    ('member10','member',N'Salma',N'Adel','member10@clubhub.test','+201200000010',1500),
    ('member11','member',N'Adam',N'Nabil','member11@clubhub.test','+201200000011',1500),
    ('member12','member',N'Farida',N'Hossam','member12@clubhub.test','+201200000012',1500),
    ('member13','member',N'Mariam',N'Ezz','member13@clubhub.test','+201200000013',1500),
    ('member14','member',N'Omar',N'Tarek','member14@clubhub.test','+201200000014',1500),
    ('member15','member',N'Lina',N'Sameh','member15@clubhub.test','+201200000015',1500),
    ('member16','member',N'Yara',N'Emad','member16@clubhub.test','+201200000016',1500),
    ('member17','member',N'Seif',N'Rami','member17@clubhub.test','+201200000017',1500),
    ('member18','member',N'Jana',N'Wael','member18@clubhub.test','+201200000018',1500),
    ('member19','member',N'Malik',N'Sherif','member19@clubhub.test','+201200000019',1500),
    ('member20','member',N'Dina',N'Mahmoud','member20@clubhub.test','+201200000020',1500),
    ('member21','member',N'Rana',N'Younis','member21@clubhub.test','+201200000021',1500),
    ('member22','member',N'Mazen',N'Kamal','member22@clubhub.test','+201200000022',1500),
    ('member23','member',N'Noha',N'Saeed','member23@clubhub.test','+201200000023',1500),
    ('member24','member',N'Tarek',N'Fouad','member24@clubhub.test','+201200000024',1500),
    ('member25','member',N'Farah',N'Emad','member25@clubhub.test','+201200000025',1500);

    INSERT dbo.[user](user_name,password_hash,first_name,last_name,email,phone,wallet_balance,user_type)
    OUTPUT inserted.user_name, inserted.user_id INTO @users(user_name,user_id)
    SELECT a.user_name,
           CASE a.user_type
             WHEN 'admin' THEN '$2b$10$oUlZL.dXFhWfFEXlBRyi5ewAcNZINltfDofK/S/Vb6q03eZBGyWde'
             WHEN 'coach' THEN '$2b$10$JG2N0UuxLBJGPk8SYlEJDucT1yIcd782W2ZIgmQ131rgRRe.5s83G'
             ELSE '$2b$10$HzJUqeGpu4tg8kOay251qugcGUPoe8.o2nt0JSGae1LjRFqbZdfjm'
           END,
           a.first_name,a.last_name,a.email,a.phone,a.wallet_balance,a.user_type
    FROM @account_seed a;

    -- Role tables: 5 admins, 5 accepted coaches, and 25 members.
    INSERT dbo.[admin](user_id,hire_date,salary,hired_by_admin_id)
    SELECT u.user_id, CAST(SYSUTCDATETIME() AS DATE),
           CASE a.user_name WHEN 'admin1' THEN 15000 ELSE 11000 END,
           CASE WHEN a.user_name='admin1' THEN NULL ELSE head.user_id END
    FROM @account_seed a JOIN @users u ON u.user_name=a.user_name
    CROSS JOIN (SELECT user_id FROM @users WHERE user_name='admin1') head
    WHERE a.user_type='admin';

    INSERT dbo.coach(user_id,bio,sport_id,is_accepted,accepted_by_admin_id,accepted_at)
    SELECT u.user_id, CONCAT(N'ClubHub demo coach specializing in ', s.name, N'.'), s.sport_id,
           1, admin_user.user_id, SYSUTCDATETIME()
    FROM (VALUES ('coach1',N'Tennis'),('coach2',N'Padel'),('coach3',N'Football'),
                 ('coach4',N'Basketball'),('coach5',N'Volleyball')) x(user_name,sport_name)
    JOIN @users u ON u.user_name=x.user_name
    JOIN dbo.sport s ON s.name=x.sport_name
    CROSS JOIN (SELECT user_id FROM @users WHERE user_name='admin1') admin_user;

    INSERT dbo.[member](user_id)
    SELECT u.user_id FROM @account_seed a JOIN @users u ON u.user_name=a.user_name
    WHERE a.user_type='member';

    -- Five referees, each assigned to a supported sport.
    INSERT dbo.referee(first_name,last_name,phone,salary,sport_id)
    SELECT x.first_name,x.last_name,x.phone,3000,s.sport_id
    FROM (VALUES (N'Mahmoud',N'Ashour','+201300000001',N'Football'),
                 (N'Amin',N'Omar','+201300000002',N'Tennis'),
                 (N'Tarek',N'Magdi','+201300000003',N'Padel'),
                 (N'Youssef',N'Hassan','+201300000004',N'Basketball'),
                 (N'Mona',N'Sayed','+201300000005',N'Volleyball')) x(first_name,last_name,phone,sport_name)
    JOIN dbo.sport s ON s.name=x.sport_name;

    -- Ten named courts across five sports.
    INSERT dbo.court(name,sport_id,price_per_hour,status)
    SELECT x.court_name,s.sport_id,100,'available'
    FROM (VALUES (N'Football Pitch 1',N'Football'),(N'Football Pitch 2',N'Football'),
                 (N'Tennis Court 1',N'Tennis'),(N'Tennis Court 2',N'Tennis'),
                 (N'Padel Court 1',N'Padel'),(N'Padel Court 2',N'Padel'),
                 (N'Basketball Court 1',N'Basketball'),(N'Basketball Court 2',N'Basketball'),
                 (N'Volleyball Court 1',N'Volleyball'),(N'Volleyball Court 2',N'Volleyball')) x(court_name,sport_name)
    JOIN dbo.sport s ON s.name=x.sport_name;
    INSERT @courts SELECT name,court_id FROM dbo.court;

    -- Five future maintenance windows on courts not used by the demo bookings.
    INSERT dbo.court_maintenance(court_id,admin_id,start_date,end_date,reason,status)
    SELECT c.court_id,a.user_id,DATEADD(day,100+v.n,SYSUTCDATETIME()),
           DATEADD(hour,3,DATEADD(day,100+v.n,SYSUTCDATETIME())),N'Routine inspection','scheduled'
    FROM (VALUES (6,'admin1'),(7,'admin2'),(8,'admin3'),(9,'admin4'),(10,'admin5')) v(n,admin_name)
    JOIN @courts c ON c.court_name=CASE v.n
        WHEN 6 THEN N'Padel Court 2' WHEN 7 THEN N'Basketball Court 1'
        WHEN 8 THEN N'Basketball Court 2' WHEN 9 THEN N'Volleyball Court 1'
        ELSE N'Volleyball Court 2' END
    JOIN @users a ON a.user_name=v.admin_name;

    -- Five simple membership plans and five active subscriptions.
    INSERT dbo.membership_plan(name,price,duration_months,discount_percentage)
    VALUES (N'Monthly Basic',300,1,5),(N'Monthly Plus',500,1,10),
           (N'Quarterly',1200,3,15),(N'Half Year',2000,6,20),(N'Annual',3500,12,25);
    INSERT dbo.member_membership(member_id,plan_id,start_date,end_date,status)
    SELECT u.user_id,p.plan_id,CAST(GETUTCDATE() AS DATE),
           DATEADD(month,p.duration_months,CAST(GETUTCDATE() AS DATE)),'active'
    FROM (VALUES ('member01',N'Monthly Basic'),('member02',N'Monthly Plus'),
                 ('member03',N'Quarterly'),('member04',N'Half Year'),('member05',N'Annual')) x(user_name,plan_name)
    JOIN @users u ON u.user_name=x.user_name JOIN dbo.membership_plan p ON p.name=x.plan_name;

    -- Ten bookings: five cancelled and five confirmed, each on a different court.
    INSERT dbo.booking(member_id,court_id,play_date,start_time,end_time,base_price,discount_applied,final_price,status)
    SELECT u.user_id,c.court_id,DATEADD(day,v.day_offset,CAST(GETUTCDATE() AS DATE)),
           CAST('10:00' AS TIME),CAST('11:00' AS TIME),100,0,100,v.status
    FROM (VALUES
        ('member06',N'Football Pitch 1',1,'cancelled'),('member07',N'Football Pitch 2',2,'cancelled'),
        ('member08',N'Tennis Court 1',3,'cancelled'),('member09',N'Tennis Court 2',4,'cancelled'),
        ('member10',N'Padel Court 1',5,'cancelled'),('member11',N'Padel Court 2',6,'confirmed'),
        ('member12',N'Basketball Court 1',7,'confirmed'),('member13',N'Basketball Court 2',8,'confirmed'),
        ('member14',N'Volleyball Court 1',9,'confirmed'),('member15',N'Volleyball Court 2',10,'confirmed')
    ) v(user_name,court_name,day_offset,status)
    JOIN @users u ON u.user_name=v.user_name JOIN @courts c ON c.court_name=v.court_name;
    INSERT dbo.booking_cancellation(booking_id,cancelled_at)
    SELECT b.booking_id,DATEADD(hour,1,SYSUTCDATETIME())
    FROM dbo.booking b JOIN @users u ON u.user_id=b.member_id
    WHERE u.user_name IN ('member06','member07','member08','member09','member10');

    -- Ten tournaments: five active examples with teams and five cancelled
    -- examples with normalized cancellation history.
    INSERT dbo.tournament(sport_id,name,entry_fee,max_teams,team_size,prize,status)
    SELECT s.sport_id,v.name,50,2,2,CASE WHEN v.status='open' THEN 500 ELSE 0 END,v.status
    FROM (VALUES (N'Football Cup',N'Football','open','admin1'),
                 (N'Tennis Open',N'Tennis','open','admin1'),
                 (N'Padel Masters',N'Padel','open','admin1'),
                 (N'Basketball Challenge',N'Basketball','open','admin1'),
                 (N'Volleyball League',N'Volleyball','open','admin1'),
                 (N'Cancelled Football Cup',N'Football','cancelled','admin1'),
                 (N'Cancelled Tennis Open',N'Tennis','cancelled','admin2'),
                 (N'Cancelled Padel Masters',N'Padel','cancelled','admin3'),
                 (N'Cancelled Basketball Challenge',N'Basketball','cancelled','admin4'),
                 (N'Cancelled Volleyball League',N'Volleyball','cancelled','admin5')) v(name,sport_name,status,admin_name)
    JOIN dbo.sport s ON s.name=v.sport_name;
    INSERT @tournaments SELECT name,tournament_id FROM dbo.tournament;

    INSERT dbo.tournament_cancellation(tournament_id,cancelled_at,cancelled_by_admin_id)
    SELECT t.tournament_id,SYSUTCDATETIME(),a.user_id
    FROM (VALUES (N'Cancelled Football Cup','admin1'),(N'Cancelled Tennis Open','admin2'),
                 (N'Cancelled Padel Masters','admin3'),(N'Cancelled Basketball Challenge','admin4'),
                 (N'Cancelled Volleyball League','admin5')) v(tournament_name,admin_name)
    JOIN @tournaments t ON t.tournament_name=v.tournament_name
    JOIN @users a ON a.user_name=v.admin_name;

    -- Ten teams: two per tournament, with two members each and the leader included.
    INSERT dbo.team(tournament_id,name,head_member_id,amount_paid)
    SELECT t.tournament_id,v.team_name,leader.user_id,50
    FROM (VALUES
      (N'Football Cup',N'Football Falcons', 'member01'),(N'Football Cup',N'Football Tigers','member02'),
      (N'Tennis Open',N'Tennis Aces','member05'),(N'Tennis Open',N'Tennis Rockets','member06'),
      (N'Padel Masters',N'Padel Stars','member09'),(N'Padel Masters',N'Padel Eagles','member10'),
      (N'Basketball Challenge',N'Basketball Bears','member13'),(N'Basketball Challenge',N'Basketball Wolves','member14'),
      (N'Volleyball League',N'Volleyball Waves','member17'),(N'Volleyball League',N'Volleyball Spikers','member18')
    ) v(tournament_name,team_name,leader_name)
    JOIN @tournaments t ON t.tournament_name=v.tournament_name
    JOIN @users leader ON leader.user_name=v.leader_name
    ;
    INSERT @teams SELECT name,team_id FROM dbo.team;

    INSERT dbo.team_member(team_id,member_id)
    SELECT tm.team_id,u.user_id
    FROM (VALUES
      (N'Football Falcons','member01'),(N'Football Falcons','member02'),
      (N'Football Tigers','member03'),(N'Football Tigers','member04'),
      (N'Tennis Aces','member05'),(N'Tennis Aces','member06'),
      (N'Tennis Rockets','member07'),(N'Tennis Rockets','member08'),
      (N'Padel Stars','member09'),(N'Padel Stars','member10'),
      (N'Padel Eagles','member11'),(N'Padel Eagles','member12'),
      (N'Basketball Bears','member13'),(N'Basketball Bears','member14'),
      (N'Basketball Wolves','member15'),(N'Basketball Wolves','member16'),
      (N'Volleyball Waves','member17'),(N'Volleyball Waves','member18'),
      (N'Volleyball Spikers','member19'),(N'Volleyball Spikers','member20')
    ) v(team_name,user_name)
    JOIN @teams tm ON tm.team_name=v.team_name JOIN @users u ON u.user_name=v.user_name;

    INSERT dbo.team_join_request(team_id,member_id,status)
    SELECT t.team_id,u.user_id,'pending'
    FROM (VALUES (N'Football Falcons','member21'),(N'Tennis Aces','member22'),
                 (N'Padel Stars','member23'),(N'Basketball Bears','member24'),
                 (N'Volleyball Waves','member25')) v(team_name,user_name)
    JOIN @teams t ON t.team_name=v.team_name JOIN @users u ON u.user_name=v.user_name;

    -- Five scheduled finals; no result or winner is set before play.
    INSERT dbo.[match](tournament_id,court_id,referee_id,team1_id,team2_id,winner_team_id,
                       round,round_number,slot_number,result,match_status)
    SELECT tr.tournament_id,c.court_id,r.referee_id,t1.team_id,t2.team_id,NULL,
           N'Final',1,1,NULL,'pending'
    FROM (VALUES (1,N'Football Cup',N'Football Pitch 1',N'Football Falcons',N'Football Tigers',N'Football'),
                 (2,N'Tennis Open',N'Tennis Court 1',N'Tennis Aces',N'Tennis Rockets',N'Tennis'),
                 (3,N'Padel Masters',N'Padel Court 1',N'Padel Stars',N'Padel Eagles',N'Padel'),
                 (4,N'Basketball Challenge',N'Basketball Court 1',N'Basketball Bears',N'Basketball Wolves',N'Basketball'),
                 (5,N'Volleyball League',N'Volleyball Court 1',N'Volleyball Waves',N'Volleyball Spikers',N'Volleyball'))
        v(n,tournament_name,court_name,team1_name,team2_name,sport_name)
    JOIN @tournaments tr ON tr.tournament_name=v.tournament_name
    JOIN @courts c ON c.court_name=v.court_name
    JOIN @teams t1 ON t1.team_name=v.team1_name JOIN @teams t2 ON t2.team_name=v.team2_name
    JOIN dbo.sport s ON s.name=v.sport_name
    JOIN dbo.referee r ON r.sport_id=s.sport_id;

    -- Ten programs: five upcoming and five cancelled; cancellation history is normalized.
    INSERT dbo.training_program(coach_id,title,price,capacity,start_date,end_date,status)
    SELECT c.user_id,v.title,200,10,
           CASE WHEN v.is_cancelled=1 THEN DATEADD(day,-60,CAST(GETUTCDATE() AS DATE)) ELSE DATEADD(day,30,CAST(GETUTCDATE() AS DATE)) END,
           CASE WHEN v.is_cancelled=1 THEN DATEADD(day,-30,CAST(GETUTCDATE() AS DATE)) ELSE DATEADD(day,60,CAST(GETUTCDATE() AS DATE)) END,
           CASE WHEN v.is_cancelled=1 THEN 'cancelled' ELSE 'upcoming' END
    FROM (VALUES
      ('coach1',N'Tennis Basics',0),('coach1',N'Tennis Skills',1),
      ('coach2',N'Padel Basics',0),('coach2',N'Padel Skills',1),
      ('coach3',N'Football Basics',0),('coach3',N'Football Skills',1),
      ('coach4',N'Basketball Basics',0),('coach4',N'Basketball Skills',1),
      ('coach5',N'Volleyball Basics',0),('coach5',N'Volleyball Skills',1)
    ) v(coach_name,title,is_cancelled) JOIN @users c ON c.user_name=v.coach_name;
    INSERT @programs SELECT title,program_id FROM dbo.training_program;
    INSERT dbo.program_cancellation(program_id,cancelled_at)
    SELECT p.program_id,SYSUTCDATETIME() FROM dbo.training_program p WHERE p.status='cancelled';

    -- Five upcoming sessions, five enrollments, and five attendance records.
    INSERT dbo.training_session(program_id,session_number,court_id,session_date,start_time,end_time,amount_paid,status)
    SELECT p.program_id,1,c.court_id,DATEADD(day,35+v.n,CAST(GETUTCDATE() AS DATE)),
           CAST('09:00' AS TIME),CAST('10:00' AS TIME),100,'scheduled'
    FROM (VALUES (1,N'Tennis Basics',N'Tennis Court 2'),(2,N'Padel Basics',N'Padel Court 2'),
                 (3,N'Football Basics',N'Football Pitch 2'),(4,N'Basketball Basics',N'Basketball Court 2'),
                 (5,N'Volleyball Basics',N'Volleyball Court 2')) v(n,title,court_name)
    JOIN @programs p ON p.program_title=v.title JOIN @courts c ON c.court_name=v.court_name;
    INSERT dbo.program_enrollment(program_id,member_id,amount_paid)
    SELECT p.program_id,u.user_id,200
    FROM (VALUES (N'Tennis Basics','member16'),(N'Padel Basics','member17'),
                 (N'Football Basics','member18'),(N'Basketball Basics','member19'),
                 (N'Volleyball Basics','member20')) v(title,user_name)
    JOIN @programs p ON p.program_title=v.title JOIN @users u ON u.user_name=v.user_name;
    INSERT dbo.session_attendance(program_id,session_number,member_id,present)
    SELECT p.program_id,1,u.user_id,CASE WHEN v.n IN (1,2,4) THEN 1 ELSE 0 END
    FROM (VALUES (1,N'Tennis Basics','member16'),(2,N'Padel Basics','member17'),
                 (3,N'Football Basics','member18'),(4,N'Basketball Basics','member19'),
                 (5,N'Volleyball Basics','member20')) v(n,title,user_name)
    JOIN @programs p ON p.program_title=v.title JOIN @users u ON u.user_name=v.user_name;

    INSERT dbo.coach_rating(member_id,coach_id,score,comment)
    SELECT m.user_id,c.user_id,v.score,v.comment
    FROM (VALUES ('member21','coach1',4,N'Clear instruction.'),('member22','coach2',5,N'Great session.'),
                 ('member23','coach3',4,N'Helpful feedback.'),('member24','coach4',3,N'Good practice.'),
                 ('member25','coach5',5,N'Excellent coach.')) v(member_name,coach_name,score,comment)
    JOIN @users m ON m.user_name=v.member_name JOIN @users c ON c.user_name=v.coach_name;

    -- Seven wallet transaction types and five notification records with recipients.
    INSERT dbo.wallet_transaction(user_id,amount,type,description)
    SELECT u.user_id,v.amount,v.type,v.description
    FROM (VALUES ('member01',300.00,'topup',N'Demo wallet top-up'),
                 ('member06',100.00,'booking_fee',N'Court booking fee'),
                 ('member07',100.00,'booking_refund',N'Court booking refund'),
                 ('member02',500.00,'membership_fee',N'Monthly Plus membership'),
                 ('member03',50.00,'tournament_fee',N'Football Cup entry fee'),
                 ('coach1',200.00,'earning',N'Tennis Basics enrollment'),
                 ('coach2',50.00,'withdrawal',N'Demo coach withdrawal')) v(user_name,amount,type,description)
    JOIN @users u ON u.user_name=v.user_name;

    -- Keep demo balances consistent with registered team fees; tournament prizes are credited to the winning team leader.
    UPDATE member_user
    SET wallet_balance = wallet_balance - team.amount_paid
    FROM dbo.[user] member_user
    JOIN dbo.team team ON team.head_member_id=member_user.user_id
    WHERE team.tournament_id IS NOT NULL;

    UPDATE admin_user
    SET wallet_balance = wallet_balance + fee_totals.total_fee
    FROM dbo.[user] admin_user
    JOIN dbo.[admin] a ON a.user_id=admin_user.user_id
    CROSS APPLY (
        SELECT COALESCE(SUM(team.amount_paid),0) AS total_fee
        FROM dbo.team team WHERE team.tournament_id IS NOT NULL
    ) fee_totals
    WHERE a.hired_by_admin_id IS NULL;

    INSERT dbo.wallet_transaction(user_id,amount,type,description)
    SELECT team.head_member_id,team.amount_paid,'tournament_fee',
           CONCAT(N'Entry fee for team ',team.name)
    FROM dbo.team team WHERE team.tournament_id IS NOT NULL;

    INSERT dbo.wallet_transaction(user_id,amount,type,description)
    SELECT head.user_id,team.amount_paid,'tournament_fee_income',
           CONCAT(N'Entry fee received for team ',team.name)
    FROM dbo.team team
    CROSS JOIN (SELECT TOP (1) user_id FROM dbo.[admin] WHERE hired_by_admin_id IS NULL ORDER BY user_id) head
    WHERE team.tournament_id IS NOT NULL;

    INSERT dbo.tournament_wallet_operation(transaction_id,tournament_id,team_id,operation_code)
    SELECT wt.transaction_id,team.tournament_id,team.team_id,'team_fee_debit'
    FROM dbo.team team
    JOIN dbo.wallet_transaction wt ON wt.user_id=team.head_member_id
      AND wt.type='tournament_fee'
      AND wt.description=CONCAT(N'Entry fee for team ',team.name)
    WHERE team.tournament_id IS NOT NULL;

    INSERT dbo.tournament_wallet_operation(transaction_id,tournament_id,team_id,operation_code)
    SELECT wt.transaction_id,team.tournament_id,team.team_id,'team_fee_income'
    FROM dbo.team team
    CROSS JOIN (SELECT TOP (1) user_id FROM dbo.[admin] WHERE hired_by_admin_id IS NULL ORDER BY user_id) head
    JOIN dbo.wallet_transaction wt ON wt.user_id=head.user_id
      AND wt.type='tournament_fee_income'
      AND wt.description=CONCAT(N'Entry fee received for team ',team.name)
    WHERE team.tournament_id IS NOT NULL;

    INSERT dbo.notification(message,type,sent_at)
    VALUES (N'Booking confirmed at Football Pitch 1.','booking',SYSUTCDATETIME()),
           (N'Your Monthly Basic membership is active.','membership',SYSUTCDATETIME()),
           (N'Your Tennis Basics program starts soon.','training',SYSUTCDATETIME()),
           (N'A member requested to join Football Falcons.','team_join_request',SYSUTCDATETIME()),
           (N'Tennis Open starts soon.','tournament',SYSUTCDATETIME());
    INSERT dbo.user_notification(notification_id,user_id,is_read)
    SELECT n.notification_id,u.user_id,CASE WHEN n.notification_id%2=0 THEN 1 ELSE 0 END
    FROM dbo.notification n
    CROSS JOIN (VALUES ('member01'),('member02'),('coach1'),('admin1'),('member21')) recipients(user_name)
    JOIN @users u ON u.user_name=recipients.user_name
    WHERE n.message IN (N'Booking confirmed at Football Pitch 1.',N'Your Monthly Basic membership is active.',
                        N'Your Tennis Basics program starts soon.',N'A member requested to join Football Falcons.',
                        N'Tennis Open starts soon.');

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;

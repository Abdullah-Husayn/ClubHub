/*
  Purpose: Admin tournament workspace reads and writes.
  Tables: tournament, sport, team, team_member, [match], court, referee.
  Caller: backend tournamentDao only.
*/
CREATE OR ALTER PROCEDURE dbo.sp_admin_get_tournament_data AS
BEGIN
  SET NOCOUNT ON;
  SELECT t.tournament_id,t.name,t.sport_id,s.name AS sport_name,t.start_date,t.end_date,t.format,
    t.entry_fee,t.max_teams,t.team_size,t.prize,t.winner_team_id,
    COALESCE(w.name,t.winner_team_name_snapshot) AS winner_team_name,t.prize_awarded,
    CASE WHEN t.status='cancelled' THEN 'cancelled'
      WHEN t.prize_awarded=1 OR t.winner_team_id IS NOT NULL OR t.winner_team_name_snapshot IS NOT NULL THEN 'completed'
      WHEN CONVERT(date,SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time')<t.start_date THEN 'upcoming'
      WHEN CONVERT(date,SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time')>t.end_date THEN 'completed'
      ELSE 'in_progress' END AS status,
    COALESCE(STRING_AGG(CONVERT(varchar(20),tm.team_id), ','), '') AS registered_team_ids_csv
  FROM dbo.tournament t JOIN dbo.sport s ON s.sport_id=t.sport_id
  LEFT JOIN dbo.team w ON w.team_id=t.winner_team_id
  LEFT JOIN dbo.team tm ON tm.tournament_id=t.tournament_id
  GROUP BY t.tournament_id,t.name,t.sport_id,s.name,t.start_date,t.end_date,t.format,t.entry_fee,t.max_teams,t.team_size,t.prize,t.winner_team_id,w.name,t.winner_team_name_snapshot,t.prize_awarded,t.status
  ORDER BY t.start_date DESC;
  SELECT tm.team_id,tm.name,tr.tournament_id,tr.name AS tournament_name,
    tr.sport_id,s.name AS sport_name,tm.head_member_id,
    CONCAT(u.first_name,' ',u.last_name) AS head_name,tr.team_size AS max_members,
    CONVERT(bit,1) AS is_registered,
    COUNT(DISTINCT ttm.member_id) AS member_count
  FROM dbo.team tm
  JOIN dbo.tournament tr ON tr.tournament_id=tm.tournament_id
  JOIN dbo.sport s ON s.sport_id=tr.sport_id
  LEFT JOIN dbo.member hm ON hm.user_id=tm.head_member_id LEFT JOIN dbo.[user] u ON u.user_id=hm.user_id
  LEFT JOIN dbo.team_member ttm ON ttm.team_id=tm.team_id
  GROUP BY tm.team_id,tm.name,tr.tournament_id,tr.name,tr.sport_id,s.name,
    tm.head_member_id,u.first_name,u.last_name,tr.team_size
  ORDER BY tr.name,tm.name;
  SELECT m.match_id,m.tournament_id,m.court_id,c.name AS court_name,m.referee_id,
    CONCAT(r.first_name,' ',r.last_name) AS referee_name,m.team1_id,t1.name AS team1_name,
    m.team2_id,t2.name AS team2_name,m.winner_team_id,m.is_tie,tw.name AS winner_team_name,
    m.round,m.match_date,m.start_time,m.end_time,m.result,m.status
  FROM dbo.[match] m JOIN dbo.court c ON c.court_id=m.court_id
  JOIN dbo.team t1 ON t1.team_id=m.team1_id JOIN dbo.team t2 ON t2.team_id=m.team2_id
  LEFT JOIN dbo.referee r ON r.referee_id=m.referee_id LEFT JOIN dbo.team tw ON tw.team_id=m.winner_team_id
  ORDER BY m.match_date,m.start_time;
  SELECT r.referee_id,r.first_name,r.last_name,r.phone,r.salary,r.is_available,r.sport_id,s.name AS sport_name
  FROM dbo.referee r JOIN dbo.sport s ON s.sport_id=r.sport_id ORDER BY r.last_name,r.first_name;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_admin_save_tournament
  @tournament_id int=NULL,@name nvarchar(150)=NULL,@sport_id int=NULL,@start_date date=NULL,@end_date date=NULL,@format varchar(50)=NULL,
  @entry_fee decimal(10,2)=NULL,@max_teams int=NULL,@team_size int=NULL,@prize decimal(10,2)=NULL,@status varchar(20)=NULL,
  @winner_team_id int=NULL,@set_winner bit=0
AS BEGIN SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @status IS NOT NULL AND @status<>'cancelled'
    THROW 51001,'Tournament status is automatic; only cancellation can be set manually.',1;
  IF @team_size IS NOT NULL AND @team_size NOT BETWEEN 2 AND 50
    THROW 51001,'Team size must be between 2 and 50 members.',1;
  IF @tournament_id IS NULL
  BEGIN
    IF @name IS NULL OR @sport_id IS NULL OR @start_date IS NULL OR @end_date IS NULL OR @format IS NULL OR @entry_fee IS NULL OR @max_teams IS NULL OR @prize IS NULL
      THROW 51001,'Complete all required tournament values.',1;
    IF @end_date<@start_date OR @max_teams<2 OR @entry_fee<0 OR @prize<0 THROW 51001,'Invalid tournament values.',1;
    DECLARE @today DATE = CONVERT(date,SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time');
    DECLARE @initial_status VARCHAR(20) = COALESCE(@status, CASE
      WHEN @today < @start_date THEN 'upcoming'
      WHEN @today <= @end_date THEN 'in_progress'
      ELSE 'completed'
    END);
    INSERT dbo.tournament(sport_id,name,start_date,end_date,format,entry_fee,max_teams,team_size,prize,status,winner_team_id)
      VALUES(@sport_id,@name,@start_date,@end_date,@format,@entry_fee,@max_teams,COALESCE(@team_size,5),@prize,@initial_status,@winner_team_id);
  END
  ELSE
  BEGIN
    BEGIN TRANSACTION;
    BEGIN TRY
    DECLARE @existing_winner_team_id INT, @existing_prize_awarded BIT,
            @tournament_name NVARCHAR(150),
            @tournament_prize DECIMAL(10,2), @tournament_start_date DATE, @tournament_end_date DATE,
            @tournament_status VARCHAR(20), @winner_leader_id INT,
            @winner_team_name NVARCHAR(100), @notification_id INT;
    SELECT @existing_winner_team_id=winner_team_id,@existing_prize_awarded=prize_awarded,
           @tournament_name=name,@tournament_prize=prize,
           @tournament_start_date=start_date,@tournament_end_date=end_date,
           @tournament_status=status
    FROM dbo.tournament WITH (UPDLOCK,HOLDLOCK) WHERE tournament_id=@tournament_id;
    IF @tournament_name IS NULL THROW 51014,'Tournament not found.',1;
    IF @set_winner=1 AND @existing_prize_awarded=1
       AND ISNULL(@winner_team_id,-1)<>@existing_winner_team_id
      THROW 51023,'Tournament winner has already been awarded.',1;
    IF @set_winner=1 AND @winner_team_id IS NOT NULL
    BEGIN
      IF @tournament_status='cancelled'
        THROW 51026,'Cannot select a winner for a cancelled tournament.',1;
      IF COALESCE(@start_date,@tournament_start_date)>CONVERT(date,SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time')
        THROW 51026,'Tournament winner cannot be selected before the tournament start date.',1;
    END;
    IF @team_size IS NOT NULL AND EXISTS (
      SELECT 1 FROM dbo.team tm JOIN dbo.tournament tr ON tr.tournament_id=tm.tournament_id
      WHERE tm.tournament_id=@tournament_id AND tr.team_size<>@team_size
    )
      THROW 51022,'Team size cannot change after teams have been created for this tournament.',1;
    UPDATE dbo.tournament SET sport_id=COALESCE(@sport_id,sport_id),name=COALESCE(@name,name),
      start_date=COALESCE(@start_date,start_date),end_date=COALESCE(@end_date,end_date),format=COALESCE(@format,format),
      entry_fee=COALESCE(@entry_fee,entry_fee),max_teams=COALESCE(@max_teams,max_teams),team_size=COALESCE(@team_size,team_size),prize=COALESCE(@prize,prize),
      status=CASE
        WHEN @status IS NOT NULL THEN @status
        WHEN status='cancelled' THEN 'cancelled'
        WHEN prize_awarded=1 OR (CASE WHEN @set_winner=1 THEN @winner_team_id ELSE winner_team_id END) IS NOT NULL THEN 'completed'
        WHEN CONVERT(date,SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time') < COALESCE(@start_date,start_date) THEN 'upcoming'
        WHEN CONVERT(date,SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time') <= COALESCE(@end_date,end_date) THEN 'in_progress'
        ELSE 'completed'
      END,
      winner_team_id=CASE WHEN @set_winner=1 THEN @winner_team_id ELSE winner_team_id END
      WHERE tournament_id=@tournament_id;
    IF @@ROWCOUNT=0 THROW 51014,'Tournament not found.',1;
    IF @set_winner=1 AND @winner_team_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM dbo.team WHERE tournament_id=@tournament_id AND team_id=@winner_team_id)
      THROW 51015,'The tournament winner must be a registered team.',1;
    IF EXISTS(SELECT 1 FROM dbo.tournament WHERE tournament_id=@tournament_id AND (end_date<start_date OR max_teams<2 OR entry_fee<0 OR prize<0))
      THROW 51001,'Invalid tournament values.',1;
    IF EXISTS(SELECT 1 FROM dbo.tournament tr WHERE tr.tournament_id=@tournament_id AND tr.max_teams<(SELECT COUNT(*) FROM dbo.team tm WHERE tm.tournament_id=@tournament_id))
      THROW 51001,'Team limit cannot be lower than teams already registered.',1;
    IF @set_winner=1 AND @winner_team_id IS NOT NULL AND @existing_prize_awarded=0
    BEGIN
      SELECT @winner_team_name=t.name,@winner_leader_id=t.head_member_id
      FROM dbo.team t WITH (UPDLOCK,HOLDLOCK)
      WHERE t.team_id=@winner_team_id AND t.tournament_id=@tournament_id;
      IF @winner_leader_id IS NULL THROW 51024,'Winning team has no leader account.',1;

      IF @tournament_prize>0
      BEGIN
        UPDATE dbo.[user] SET wallet_balance=wallet_balance+@tournament_prize WHERE user_id=@winner_leader_id;
        INSERT dbo.wallet_transaction(user_id,amount,type,status,description,description_ar)
        VALUES(@winner_leader_id,@tournament_prize,'earning','completed',
          CONCAT(N'Tournament prize for ',@tournament_name),
          CONCAT(N'جائزة بطولة ',@tournament_name));

        INSERT dbo.notification(message,type)
        VALUES(CONCAT(N'Congratulations! Your team "',@winner_team_name,N'" won ',@tournament_name,
                      N'. The prize of ',CONVERT(NVARCHAR(30),@tournament_prize),N' EGP has been added to your account.'),
               'tournament_prize');
        SET @notification_id=CONVERT(INT,SCOPE_IDENTITY());
        INSERT dbo.user_notification(notification_id,user_id,is_read)
        VALUES(@notification_id,@winner_leader_id,0);

        IF EXISTS(SELECT 1 FROM dbo.team_member WHERE team_id=@winner_team_id AND member_id<>@winner_leader_id)
        BEGIN
          INSERT dbo.notification(message,type)
          VALUES(CONCAT(N'Congratulations! Your team "',@winner_team_name,N'" won ',@tournament_name,N'.'),
                 'tournament_win');
          SET @notification_id=CONVERT(INT,SCOPE_IDENTITY());
          INSERT dbo.user_notification(notification_id,user_id,is_read)
          SELECT @notification_id,member_id,0 FROM dbo.team_member
          WHERE team_id=@winner_team_id AND member_id<>@winner_leader_id;
        END;
      END
      ELSE
      BEGIN
        INSERT dbo.notification(message,type)
        VALUES(CONCAT(N'Congratulations! Your team "',@winner_team_name,N'" won ',@tournament_name,N'.'),
               'tournament_win');
        SET @notification_id=CONVERT(INT,SCOPE_IDENTITY());
        INSERT dbo.user_notification(notification_id,user_id,is_read)
        SELECT @notification_id,recipients.user_id,0
        FROM (
          SELECT member_id AS user_id FROM dbo.team_member WHERE team_id=@winner_team_id
          UNION
          SELECT @winner_leader_id AS user_id
        ) recipients;
      END;

      UPDATE dbo.tournament
      SET winner_team_name_snapshot=@winner_team_name,prize_awarded=1,status='completed'
      WHERE tournament_id=@tournament_id;
    END;
    COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
      IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
      THROW;
    END CATCH
  END;
  SELECT * FROM dbo.tournament WHERE tournament_id=COALESCE(@tournament_id,SCOPE_IDENTITY());
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_admin_delete_tournament @tournament_id int AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  IF NOT EXISTS (SELECT 1 FROM dbo.tournament WHERE tournament_id=@tournament_id)
    THROW 51014,'Tournament not found.',1;

  BEGIN TRANSACTION;
  BEGIN TRY
    DECLARE @tournament_name NVARCHAR(150), @notification_id INT;
    DECLARE @team_ids TABLE(team_id INT PRIMARY KEY);
    DECLARE @refunds TABLE(team_id INT PRIMARY KEY,leader_id INT NULL,team_name NVARCHAR(100),amount DECIMAL(10,2));
    SELECT @tournament_name=name FROM dbo.tournament WITH(UPDLOCK,HOLDLOCK) WHERE tournament_id=@tournament_id;

    INSERT @team_ids(team_id)
    SELECT team_id FROM dbo.team WHERE tournament_id=@tournament_id;

    INSERT @refunds(team_id,leader_id,team_name,amount)
    SELECT t.team_id,t.head_member_id,t.name,t.amount_paid
    FROM dbo.team t
    WHERE t.tournament_id=@tournament_id AND t.amount_paid>0;

    IF EXISTS(SELECT 1 FROM @refunds WHERE leader_id IS NULL)
      THROW 51025,'A registered team has no leader account to refund.',1;

    UPDATE u SET wallet_balance=u.wallet_balance+refund_totals.total_amount
    FROM dbo.[user] u
    JOIN (SELECT leader_id,SUM(amount) AS total_amount FROM @refunds GROUP BY leader_id) refund_totals
      ON refund_totals.leader_id=u.user_id;

    INSERT dbo.wallet_transaction(user_id,amount,type,status,description,description_ar)
    SELECT leader_id,amount,'earning','completed',
      CONCAT(N'Tournament entry refund for ',team_name,N' (',@tournament_name,N')'),
      CONCAT(N'استرداد رسوم البطولة للفريق ',team_name)
    FROM @refunds;

    IF EXISTS(SELECT 1 FROM @team_ids)
    BEGIN
      INSERT dbo.notification(message,type)
      VALUES(CONCAT(N'Tournament "',@tournament_name,
                    N'" has been cancelled. Registration fees have been refunded to team leaders.'),
             'tournament_cancelled');
      SET @notification_id=CONVERT(INT,SCOPE_IDENTITY());
      INSERT dbo.user_notification(notification_id,user_id,is_read)
      SELECT @notification_id,tm.member_id,0
      FROM dbo.team_member tm JOIN @team_ids affected ON affected.team_id=tm.team_id;
    END;

    -- Delete matches first; the tournament's team FK then cascades to its teams.
    DELETE FROM dbo.[match] WHERE tournament_id=@tournament_id;
    UPDATE dbo.tournament SET winner_team_id=NULL WHERE tournament_id=@tournament_id;
    DELETE FROM dbo.tournament WHERE tournament_id=@tournament_id;

    COMMIT TRANSACTION;
    SELECT @tournament_id AS tournament_id,CAST(1 AS bit) AS deleted;
  END TRY
  BEGIN CATCH
    IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
    THROW;
  END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_admin_restore_tournament @tournament_id int AS
BEGIN
  SET NOCOUNT ON;
  UPDATE dbo.tournament
  SET status=CASE WHEN prize_awarded=1 OR winner_team_id IS NOT NULL OR winner_team_name_snapshot IS NOT NULL THEN 'completed'
                  WHEN CONVERT(date,SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time')<start_date THEN 'upcoming'
                  WHEN CONVERT(date,SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time')>end_date THEN 'completed'
                  ELSE 'in_progress' END
  WHERE tournament_id=@tournament_id AND status='cancelled';
  IF @@ROWCOUNT=0
  BEGIN
    IF NOT EXISTS(SELECT 1 FROM dbo.tournament WHERE tournament_id=@tournament_id)
      THROW 51014,'Tournament not found.',1;
    THROW 51016,'Tournament is not cancelled.',1;
  END;
  SELECT tournament_id,name,status FROM dbo.tournament WHERE tournament_id=@tournament_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_admin_create_tournament_match
  @admin_user_id int,@tournament_id int,@court_id int,@referee_id int,@team1_id int,@team2_id int,
  @round nvarchar(50),@match_date date,@start_time time,@end_time time
AS BEGIN SET NOCOUNT ON;
  -- Keep the admin UI on the same atomic rules as the tournament API, including
  -- conflicts with bookings, training sessions, maintenance, referees, and matches.
  EXEC dbo.sp_match_schedule
    @admin_user_id=@admin_user_id,@tournament_id=@tournament_id,@court_id=@court_id,
    @team1_id=@team1_id,@team2_id=@team2_id,@round=@round,@match_date=@match_date,
    @start_time=@start_time,@end_time=@end_time,@referee_id=@referee_id;
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_admin_record_match_result
  @match_id int,@result nvarchar(100),@winner_team_id int=NULL,@is_tie bit=0,@status varchar(20) AS
BEGIN SET NOCOUNT ON;
  SET XACT_ABORT ON;
  DECLARE @clean_result NVARCHAR(100)=NULLIF(LTRIM(RTRIM(@result)),N'');
  IF (@clean_result IS NULL AND (@winner_team_id IS NOT NULL OR @is_tie=1))
     OR (@clean_result IS NOT NULL AND ((@winner_team_id IS NULL AND @is_tie=0)
                                     OR (@winner_team_id IS NOT NULL AND @is_tie=1)))
     OR (@status='completed' AND @clean_result IS NULL)
    THROW 51345,'MATCH_RESULT_REQUIRES_WINNER_OR_TIE',1;
  DECLARE @team1_id int,@team2_id int,@score_text nvarchar(100),@separator_pos int,
          @score_team1 int,@score_team2 int;
  SELECT @team1_id=team1_id,@team2_id=team2_id
  FROM dbo.[match] WHERE match_id=@match_id;
  IF @team1_id IS NULL THROW 51008,'Match not found.',1;
  IF @winner_team_id IS NOT NULL AND @winner_team_id NOT IN (@team1_id,@team2_id)
    THROW 51325,'INVALID_MATCH_WINNER',1;

  -- Validate ordinary two-number scores (for example 2-1 or 2–2). Other
  -- sport-specific formats remain free text and are still paired with an
  -- explicitly selected winner or tie.
  SET @score_text=REPLACE(REPLACE(REPLACE(@clean_result,N' ',N''),N'-',N'|'),N'–',N'|');
  SET @score_text=REPLACE(@score_text,N'—',N'|');
  SET @separator_pos=CHARINDEX(N'|',@score_text);
  IF @separator_pos>1 AND @separator_pos<LEN(@score_text)
  BEGIN
    SET @score_team1=TRY_CONVERT(int,LEFT(@score_text,@separator_pos-1));
    SET @score_team2=TRY_CONVERT(int,SUBSTRING(@score_text,@separator_pos+1,100));
    IF @score_team1 IS NOT NULL AND @score_team2 IS NOT NULL
       AND ((@is_tie=1 AND @score_team1<>@score_team2)
         OR (@is_tie=0 AND (@score_team1=@score_team2
           OR (@score_team1>@score_team2 AND @winner_team_id<>@team1_id)
           OR (@score_team2>@score_team1 AND @winner_team_id<>@team2_id))))
      THROW 51346,'MATCH_SCORE_OUTCOME_MISMATCH',1;
  END;

  DECLARE @old_winner_id int,@old_status varchar(20),@tournament_id int,@round nvarchar(50),
          @team_name nvarchar(100),@tournament_name nvarchar(150),@notification_id int;
  SELECT @old_winner_id=winner_team_id,@old_status=status,@tournament_id=tournament_id,@round=round
  FROM dbo.[match] WHERE match_id=@match_id;
  IF @tournament_id IS NULL THROW 51008,'Match not found or winner is not playing.',1;

  BEGIN TRANSACTION;
  BEGIN TRY
  UPDATE dbo.[match] SET result=@clean_result,winner_team_id=@winner_team_id,is_tie=@is_tie,status=@status
  WHERE match_id=@match_id AND (@winner_team_id IS NULL OR @winner_team_id IN(team1_id,team2_id));
  IF @@ROWCOUNT=0 THROW 51008,'Match not found or winner is not playing.',1;

  IF @status='completed' AND @winner_team_id IS NOT NULL
     AND (@old_status<>'completed' OR @old_winner_id IS NULL OR @old_winner_id<>@winner_team_id)
  BEGIN
    SELECT @team_name=name FROM dbo.team WHERE team_id=@winner_team_id;
    SELECT @tournament_name=name FROM dbo.tournament WHERE tournament_id=@tournament_id;
    INSERT dbo.notification(message,type)
    VALUES(CONCAT(N'Congratulations! Team "',@team_name,N'" won a match in ',
                  @tournament_name,N' (',@round,N').'),'match_win');
    SET @notification_id=CONVERT(int,SCOPE_IDENTITY());
    INSERT dbo.user_notification(notification_id,user_id,is_read)
    SELECT @notification_id,member_id,0 FROM dbo.team_member WHERE team_id=@winner_team_id;
  END;
  COMMIT TRANSACTION;
  END TRY
  BEGIN CATCH
    IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
    THROW;
  END CATCH
  SELECT * FROM dbo.[match] WHERE match_id=@match_id;
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_admin_create_referee @first_name nvarchar(50),@last_name nvarchar(50),@phone varchar(25),@salary decimal(10,2),@sport_id int AS
BEGIN SET NOCOUNT ON; IF @salary<0 THROW 51009,'Salary cannot be negative.',1;
  INSERT dbo.referee(first_name,last_name,phone,salary,sport_id) VALUES(@first_name,@last_name,@phone,@salary,@sport_id);
  SELECT * FROM dbo.referee WHERE referee_id=SCOPE_IDENTITY();
END;
GO
CREATE OR ALTER PROCEDURE dbo.sp_admin_set_referee_availability @referee_id int,@is_available bit AS
BEGIN SET NOCOUNT ON; UPDATE dbo.referee SET is_available=@is_available WHERE referee_id=@referee_id;
  IF @@ROWCOUNT=0 THROW 51010,'Referee not found.',1; SELECT * FROM dbo.referee WHERE referee_id=@referee_id;
END;
GO

-- Team creation and tournament entry are member operations in the new lifecycle.
DROP PROCEDURE IF EXISTS dbo.sp_admin_register_tournament_team;
DROP PROCEDURE IF EXISTS dbo.sp_admin_remove_tournament_team;
DROP PROCEDURE IF EXISTS dbo.sp_admin_create_team;
GO

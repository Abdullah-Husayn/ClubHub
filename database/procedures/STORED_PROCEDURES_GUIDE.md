# ClubHub Stored Procedures Guide

This reference explains what each stored procedure does, which database tables it uses, when it runs, and how it connects to the backend API. It follows the code currently present in this repository.

> **Current implementation note:** Some reads and writes in the data access layer use SQL statements directly instead of stored procedures. The files `sp_team_create.sql` and `sp_tournament_register_team.sql` currently only remove retired procedures; they do not create them.

## 1. How the application reaches SQL Server

The usual path for an operation that uses a stored procedure is:

```text
React page
  → API client in frontend/src/services/
  → Express route in backend/src/modules/
  → Controller validates input and authorization
  → DAO in backend/src/data/ binds parameters and calls SQL Server
  → Stored procedure in database/procedures/
  → Database tables
```

- **Frontend:** Displays screens and sends HTTP requests through `frontend/src/services/`. It does not connect directly to SQL Server.
- **API routes:** Registered in `backend/app.js` under prefixes such as `/api/member` and `/api/admin`.
- **Controllers:** Validate request data and permissions, call the DAO, and translate database/domain errors into HTTP responses.
- **DAOs:** Use the SQL Server connection in `backend/src/config/db.js`, bind typed parameters, and call procedures with `.execute('dbo.sp_name')`.
- **Stored procedures:** Keep SQL operations in SQL Server. Procedures that modify several related records can use transactions so partial financial or business updates are rolled back.
- **Tables:** Store persistent application data such as `user`, `booking`, `wallet_transaction`, and `tournament`.

### Important project locations

| Purpose | Location |
|---|---|
| Register API prefixes | `backend/app.js` |
| Configure SQL Server connection | `backend/src/config/db.js` |
| Define tables and schema changes | `database/schema/` and `database/scripts/init_full_db.sql` |
| Define stored procedures | SQL files in `database/procedures/` |
| Deploy procedures and migrations | `database/scripts/setup_db.js`, `deploy_feature_db.js`, and specialized deploy scripts |
| Frontend pages and HTTP clients | `frontend/src/pages/` and `frontend/src/services/` |

## 2. Simple vs. complex procedures

There are **68 active procedure definitions** in `database/procedures/`. This guide classifies them by database scope and responsibility:

- **Simple:** a focused read or update on one table, with little coordination across entities.
- **Complex:** touches multiple related tables, enforces several business rules, coordinates a transaction, returns several related result sets, or delegates to another complex procedure.

This is a practical classification for explaining the project. If the course defines “simple” and “complex” with a stricter rubric, use the instructor's exact rubric. A procedure can have conditional logic and still be classified as simple here when its database work is confined to one table.

### Simple procedures (7)

| Procedure | Main table | Why it is simple |
|---|---|---|
| `sp_admin_wallet_history` | `wallet_transaction` | Reads one administrator's transaction history from one table. |
| `sp_admin_wallet_users` | `user` | Searches wallet owners in one table. |
| `sp_admin_restore_tournament` | `tournament` | Restores the status of one tournament in one table. |
| `sp_admin_set_referee_availability` | `referee` | Updates one availability field in one table. |
| `sp_create_sport` | `sport` | Adds one sport record. |
| `sp_get_user_password_hash` | `user` | Reads one user's password hash for backend verification. |
| `sp_set_user_password` | `user` | Updates one user's stored password hash. |

### Complex procedures (61)

These procedures use relationships between tables, validate a multi-step workflow, coordinate financial or status changes, or call another complex procedure.

**Accounts and administration:**

`sp_accept_coach`, `sp_create_admin`, `sp_delete_admin`, `sp_admin_list`, `sp_get_user_for_login`, `sp_get_user_profile`, `sp_update_user_profile`, `sp_register_member`, `sp_register_coach`.

**Courts, bookings, wallets, and sports:**

`sp_add_court`, `sp_delete_sport`, `sp_get_courts`, `sp_get_court_slots`, `sp_book_court`, `sp_cancel_booking`, `sp_admin_credit_wallet`, `sp_admin_wallet_adjust`, `sp_admin_wallet_edit`, `sp_admin_wallet_delete`.

**Membership, training, ratings, and coach wallet:**

`sp_manage_membership_plan`, `sp_subscribe_membership`, `sp_enroll_training_program`, `sp_add_coach_training_session`, `sp_reschedule_coach_training_session`, `sp_cancel_coach_training_session`, `sp_cancel_coach_training_program`, `sp_save_coach_rating`, `sp_coach_wallet_topup`.

**Maintenance, notifications, and reports:**

`sp_schedule_maintenance`, `sp_update_court_maintenance`, `sp_manage_active_court_maintenance`, `sp_sync_court_maintenance_status`, `sp_get_admin_notifications`, `sp_mark_admin_notifications_read`, `sp_admin_reports`.

**Tournaments, matches, teams, and referees:**

`sp_admin_get_tournament_data`, `sp_admin_save_tournament`, `sp_admin_delete_tournament`, `sp_admin_create_tournament_match`, `sp_admin_record_match_result`, `sp_admin_create_referee`, `sp_tournament_list`, `sp_tournament_get`, `sp_tournament_create`, `sp_tournament_update_status`, `sp_match_schedule`, `sp_match_record_result`, `sp_team_join`, `sp_team_leave`, `sp_team_remove_member`, `sp_team_join_requests`, `sp_team_join_request_decide`, `sp_member_get_team_dashboard`, `sp_team_list_for_member`, `sp_team_list_all`, `sp_team_get`, `sp_member_create_tournament_team`, `sp_member_request_tournament_team_join`, `sp_referee_list`, `sp_referee_create`, `sp_referee_update`.

### Examples for an oral presentation

- **Simple — `sp_create_sport`:** inserts one row into `sport`. It is a short, focused database operation.
- **Complex — `sp_book_court`:** checks court availability, maintenance, training, matches, membership discount, and wallet balance; then creates a booking, deducts money, and records a transaction. These related changes must stay consistent.
- **Complex — `sp_member_create_tournament_team`:** checks tournament status and capacity, the member's other teams and wallet, then creates the team and membership, charges the entry fee, and writes a transaction and notification.
- **Complex — `sp_admin_save_tournament`:** creates or updates a tournament and, when a winner is selected, validates the team and coordinates prize payment, wallet history, notifications, and tournament completion.

Retired names in the cleanup section are not included in the count because their SQL files only drop old database objects.

## 3. Accounts and profiles

### `sp_register_member`

- **Definition:** `sp_register_member.sql`.
- **Purpose:** Creates a `user` row with the `member` role, then creates the corresponding row in `member`. It receives `password_hash`; the backend hashes the password before storage.
- **Tables:** `user`, `member`.
- **When it runs:** A player registers for an account.
- **Code path:** `authController.register` → `userDao.registerMemberInDb` → procedure.
- **API:** `POST /api/auth/register`; the backend selects this procedure for role `member`.
- **Frontend:** `SignUpPage.jsx` → `authApi.js`.

### `sp_register_coach`

- **Definition:** `sp_register_coach.sql`.
- **Purpose:** Creates a user with the coach role, links an optional sport specialization, and leaves the account pending administrator approval.
- **Tables:** `user`, `coach`, `sport`.
- **When it runs:** A coach creates an account.
- **Code path:** `authController.register` → `userDao.registerCoachInDb` → procedure.
- **API:** `POST /api/auth/register`; the backend selects this procedure for role `coach`.
- **Frontend:** `SignUpPage.jsx` → `authApi.js`.

### `sp_get_user_for_login`

- **Definition:** `sp_get_user_for_login.sql`.
- **Purpose:** Finds an account by username or email and returns its login data, password hash, and coach approval state. The backend uses these values to verify the password and block unapproved coaches.
- **Tables:** `user`, `coach`, `admin`.
- **When it runs:** During sign-in, before the backend issues a JWT.
- **Code path:** `authController.login` → `userDao.getUserForLoginFromDb` → procedure.
- **API:** `POST /api/auth/login`.
- **Security detail:** The password hash is used for bcrypt verification in the backend and must not be returned to the frontend.

### `sp_get_user_profile`

- **Definition:** `sp_get_user_profile.sql`.
- **Purpose:** Returns profile data together with role-specific or sport information needed by the application.
- **Tables:** `user`, `coach`, `admin`, `sport`.
- **When it runs:** When the current user's profile is loaded.
- **Code path:** `authController.getProfile` or `/api/me` in `backend/app.js` → `userDao.getUserProfileFromDb` → procedure.
- **API:** `GET /api/auth/me` and `GET /api/me`.
- **Frontend:** Requested through `authApi.js`; dashboard pages use the returned user data.

### `sp_update_user_profile`

- **Definition:** `sp_update_user_profile.sql`.
- **Purpose:** Updates the profile fields supported by the procedure and returns the updated account data.
- **Tables:** `user`; it may read `admin` for administrator-specific behavior.
- **When it runs:** A user saves supported profile changes such as name or phone.
- **Code path:** `authController.updateProfile` → `userDao.updateUserProfileInDb` → procedure.
- **API:** `PUT /api/auth/me`.
- **Frontend:** The profile form calls `authApi.js`.

### `sp_get_user_password_hash`

- **Definition:** `sp_update_user_profile.sql` (this file groups profile and password procedures).
- **Purpose:** Reads the current user's password hash so the backend can verify the old password before changing it.
- **Tables:** `user`.
- **When it runs:** As part of a password change only.
- **Code path:** `authController.changePassword` → `userDao.getUserPasswordHashFromDb` → procedure, followed by bcrypt comparison in Node.js.
- **API:** `POST /api/auth/change-password`.

### `sp_set_user_password`

- **Definition:** `sp_update_user_profile.sql`.
- **Purpose:** Saves a new password hash after the backend verifies the old password and hashes the new one.
- **Tables:** `user`.
- **When it runs:** After password-change validation succeeds.
- **Code path:** `authController.changePassword` → `userDao.setUserPasswordHashInDb` → procedure.
- **API:** `POST /api/auth/change-password`.
- **Security detail:** It stores a hash, never a plain-text password.

### `sp_accept_coach`

- **Definition:** `sp_accept_coach.sql`.
- **Purpose:** Approves a pending coach and records which administrator approved the account and when.
- **Tables:** `admin`, `coach`, `user`.
- **When it runs:** An administrator approves a coach application.
- **Code path:** `adminController.acceptCoach` → `userDao.acceptCoachInDb` → procedure.
- **API:** `POST /api/admin/accept-coach`.
- **Frontend:** The coaches section in `AdminDashboard.jsx`, through `adminApi.js`.

### `sp_create_admin`

- **Definition:** `sp_create_admin.sql`.
- **Purpose:** Creates a user with the admin role, creates the corresponding administrator record, and links it to the administrator who created the account.
- **Tables:** `user`, `admin`.
- **When it runs:** An existing administrator creates another administrator.
- **Code path:** `adminController.createAdmin` → `userDao.createAdminInDb` → procedure.
- **API:** `POST /api/admin/create-admin`.
- **Frontend:** Administrator team management in `AdminDashboard.jsx`.

### `sp_delete_admin`

- **Definition:** `sp_delete_admin.sql`.
- **Purpose:** Deletes an administrator account after checking the requesting administrator and deletion rules. It handles related user records as specified by the procedure.
- **Tables:** `admin`, `user`, and related records referenced by its deletion logic, including booking, team, and maintenance relationships where applicable.
- **When it runs:** An administrator is removed from the admin team.
- **Code path:** `adminController.deleteAdmin` → `userDao.deleteAdminFromDb` → procedure.
- **API:** `DELETE /api/admin/admins/:adminId`.

### `sp_admin_list`

- **Definition:** `sp_admin_list.sql`.
- **Purpose:** Returns the administrator list and fields needed by the admin team screen.
- **Tables:** `admin`, `user`.
- **When it runs:** The admin team list is opened.
- **Code path:** `adminController.getAdminTeam` → `adminDao` → procedure.
- **API:** `GET /api/admin/admins`.

## 4. Courts, sports, and availability

### `sp_add_court`

- **Definition:** `sp_add_court.sql`.
- **Purpose:** Adds a court, associates it with a sport, and sets its hourly price and initial status.
- **Tables:** `court`, `sport`.
- **When it runs:** An administrator adds a court.
- **Code path:** `courtController.addCourt` → `courtDao.addCourtInDb` → procedure.
- **API:** `POST /api/courts`.
- **Frontend:** Courts section in `AdminDashboard.jsx`.

### `sp_create_sport`

- **Definition:** `sp_manage_sports.sql`.
- **Purpose:** Creates a sport and applies the procedure's validation and duplicate-name rules.
- **Tables:** `sport`.
- **When it runs:** An administrator adds a sport.
- **Code path:** `courtController.createSport` → `courtDao` → procedure.
- **API:** `POST /api/courts/sports`.

### `sp_delete_sport`

- **Definition:** `sp_manage_sports.sql`.
- **Purpose:** Removes a sport only when its relationships and database rules allow it. It checks related courts, coaches, tournaments, and other records.
- **Tables:** `sport` and related tables such as `court`, `coach`, `training_program`, `tournament`, `match`, `booking`, and `referee`.
- **When it runs:** An administrator removes a sport.
- **Code path:** `courtController.deleteSport` → `courtDao` → procedure.
- **API:** `DELETE /api/courts/sports/:sportId`.

### `sp_get_courts`

- **Definition:** `sp_get_courts.sql`.
- **Purpose:** Lists courts and their sports, including availability status calculated from maintenance and bookings according to the procedure's logic.
- **Tables:** `court`, `sport`, `court_maintenance`, `booking`.
- **When it runs:** Users browse or select courts.
- **Code path:** `courtController.getCourts` → `courtDao.getCourtsFromDb` → procedure.
- **API:** `GET /api/courts`.
- **Frontend:** Used by administration, member, and coach screens through their API clients.

### `sp_get_court_slots`

- **Definition:** `sp_get_court_slots.sql`.
- **Purpose:** Returns time slots for a court and date after excluding slots blocked by bookings, maintenance, training sessions, or matches. It can also return pricing and membership discount details used by the caller.
- **Tables:** `court`, `sport`, `booking`, `court_maintenance`, `training_session`, `match`, `member_membership`, `membership_plan`.
- **When it runs:** Before a member or coach selects a time.
- **Code path:** `courtController.getCourtSlots` or `coachController.getCoachCourtSlots` → `courtSlotDao.getCourtSlotsFromDb` → procedure. The member dashboard also calls this DAO through `memberDao`.
- **API:** `GET /api/courts/:courtId/slots` and `GET /api/coach/courts/:courtId/slots`; member slot data is exposed through the member routes.

## 5. Court bookings and wallets

### `sp_book_court`

- **Definition:** `sp_book_court.sql`.
- **Purpose:** Creates a booking after checking the member, court, time range, and conflicts with bookings, maintenance, training, and matches. It applies the membership discount at booking time, checks the wallet balance, deducts the amount, and records the transaction as one database operation.
- **Tables:** `booking`, `court`, `court_maintenance`, `training_session`, `match`, `member_membership`, `membership_plan`, `user`, `wallet_transaction`; it may also read `sport` and `member`.
- **When it runs:** A member confirms a court booking.
- **Code path:** `bookingController.book` or `memberController.createMemberBooking` → `bookingDao.bookCourtInDb` → procedure.
- **API:** `POST /api/bookings/book` and `POST /api/member/bookings`.
- **Why it matters:** The database checks availability and balance at the point of writing, helping prevent overlapping bookings and incorrect charges when requests arrive concurrently.

### `sp_cancel_booking`

- **Definition:** `sp_cancel_booking.sql`.
- **Purpose:** Checks that the requester owns the booking or has admin permission, applies cancellation and refund rules, and records the cancellation, wallet transaction, and related notification.
- **Tables:** `booking`, `booking_cancellation`, `user`, `wallet_transaction`, `notification`, `user_notification`.
- **When it runs:** A member cancels a booking or an administrator performs an allowed cancellation.
- **Code path:** `bookingController.cancel` or `memberController.cancelMemberBooking` → `bookingDao.cancelBookingInDb` → procedure.
- **API:** `POST /api/bookings/cancel` and `POST /api/member/bookings/:bookingId/cancel`.
- **Business rule:** The refund is based on the amount actually paid, not the current court price.

### `sp_admin_wallet_users`

- **Definition:** `sp_admin_credit_wallet.sql` (this file defines both user search and wallet credit procedures).
- **Purpose:** Searches users so an administrator can select an account for wallet management.
- **Tables:** `user`.
- **When it runs:** An administrator searches for an account in the wallet screen.
- **Code path:** `walletController.getAdminWalletUsers` → `walletDao.findWalletUsersForAdminInDb` → procedure.
- **API:** `GET /api/wallet/admin/users`.

### `sp_admin_credit_wallet`

- **Definition:** `sp_admin_credit_wallet.sql`.
- **Purpose:** Credits a user's wallet at an administrator's request and records the wallet transaction and related notification.
- **Tables:** `admin`, `user`, `wallet_transaction`, `notification`, `user_notification`.
- **When it runs:** An administrator credits a user's wallet.
- **Code path:** `walletController.creditUserWalletAsAdmin` → `walletDao.creditUserWalletAsAdminInDb` → procedure.
- **API:** `POST /api/wallet/admin/credit`.

### `sp_admin_wallet_adjust`

- **Definition:** `sp_admin_wallet.sql`.
- **Purpose:** Applies an administrator wallet adjustment based on the requested action, amount, and note, and records its financial effect.
- **Tables:** `admin`, `user`, `wallet_transaction`.
- **When it runs:** An administrator adjusts a wallet balance through the adjustment screen.
- **Code path:** `walletController.adjustAdminWallet` → `walletDao.adjustAdminWalletInDb` → procedure.
- **API:** `POST /api/wallet/admin/adjust`.

### `sp_admin_wallet_history`

- **Definition:** `sp_admin_wallet.sql`.
- **Purpose:** Returns wallet transaction history for administrators.
- **Tables:** `wallet_transaction`; the procedure also validates or uses the administrator identity.
- **When it runs:** The administrator opens wallet activity history.
- **Code path:** `walletController.getAdminWalletHistory` → `walletDao.getAdminWalletHistoryFromDb` → procedure.
- **API:** `GET /api/wallet/admin/history`.

### `sp_admin_wallet_edit`

- **Definition:** `sp_admin_wallet.sql`.
- **Purpose:** Edits an allowed wallet transaction and adjusts the related balance according to the procedure's rules.
- **Tables:** `admin`, `user`, `wallet_transaction`.
- **When it runs:** An administrator edits an eligible top-up or withdrawal in the wallet history.
- **Code path:** `walletController.editAdminWalletHistory` → `walletDao.editAdminWalletTransactionInDb` → procedure.
- **API:** `PATCH /api/wallet/admin/history/:transactionId`.

### `sp_admin_wallet_delete`

- **Definition:** `sp_admin_wallet.sql`.
- **Purpose:** Deletes an eligible transaction and reverses its effect on the wallet balance.
- **Tables:** `admin`, `user`, `wallet_transaction`.
- **When it runs:** An administrator deletes an eligible wallet transaction.
- **Code path:** `walletController.deleteAdminWalletHistory` → `walletDao.deleteAdminWalletTransactionInDb` → procedure.
- **API:** `DELETE /api/wallet/admin/history/:transactionId`.

## 6. Memberships, training, and ratings

### `sp_manage_membership_plan`

- **Definition:** `sp_manage_membership_plan.sql`.
- **Purpose:** Creates or removes membership plans according to the operation and parameters sent by the DAO.
- **Tables:** `membership_plan`; it reads `member_membership` when checking subscription relationships.
- **When it runs:** An administrator creates or removes a plan.
- **Code path:** `membershipController.createPlan` / `removePlan` → `membershipDao` → procedure.
- **API:** `POST /api/memberships/plans` and `DELETE /api/memberships/plans/:planId`.

### `sp_subscribe_membership`

- **Definition:** `sp_subscribe_membership.sql`.
- **Purpose:** Validates the plan, active subscription rules, and wallet balance; deducts the subscription price; and creates the membership and transaction records.
- **Tables:** `member`, `membership_plan`, `member_membership`, `user`, `wallet_transaction`.
- **When it runs:** A member subscribes to a plan.
- **Code path:** `membershipController.subscribe` or the member controller → `membershipDao.subscribeMembershipInDb` → procedure.
- **API:** `POST /api/memberships/subscribe` and `POST /api/member/memberships/subscribe`.

### `sp_enroll_training_program`

- **Definition:** `sp_enroll_training_program.sql`.
- **Purpose:** Enrolls a member in a training program, checks capacity and duplicate enrollment, applies the active membership discount at enrollment time, deducts the amount, and records the transaction.
- **Tables:** `member`, `training_program`, `program_enrollment`, `member_membership`, `membership_plan`, `user`, `wallet_transaction`.
- **When it runs:** A member enrolls in a program.
- **Code path:** `memberController.enrollMemberProgram` → `memberDao.enrollMemberInProgramInDb` → procedure.
- **API:** `POST /api/member/training/:programId/enroll`.
- **Frontend:** `MemberDashboard.jsx` → `memberApi.js`.

### `sp_add_coach_training_session`

- **Definition:** `sp_add_coach_training_session.sql`.
- **Purpose:** Adds a session to a coach's program after validating ownership, court, schedule, and conflicts. It records session costs, wallet activity, and notifications according to the database rules.
- **Tables:** `training_program`, `training_session`, `coach`, `court`, `court_maintenance`, `booking`, `match`, `user`, `wallet_transaction`, `notification`, `user_notification`.
- **When it runs:** A coach adds a session to a program.
- **Code path:** `coachController.addCoachSession` → `coachDao.addCoachTrainingSessionInDb` → procedure.
- **API:** `POST /api/coach/programs/:programId/sessions`.

### `sp_reschedule_coach_training_session`

- **Definition:** `sp_reschedule_coach_training_session.sql`.
- **Purpose:** Moves an existing session to another time or court, checks ownership and conflicts, and handles price differences and notifications according to database rules.
- **Tables:** `training_program`, `training_session`, `coach`, `court`, `court_maintenance`, `booking`, `match`, `user`, `wallet_transaction`, `notification`, `user_notification`.
- **When it runs:** A coach changes a session's schedule.
- **Code path:** `coachController.updateCoachSession` → `coachDao` → procedure.
- **API:** `PUT /api/coach/programs/:programId/sessions/:sessionNumber`.

### `sp_cancel_coach_training_session`

- **Definition:** `sp_cancel_coach_training_session.sql`.
- **Purpose:** Cancels a specific session, validates its ownership and state, processes applicable refunds, and sends related notifications.
- **Tables:** `training_session`, `training_program`, `court`, `user`, `wallet_transaction`, `notification`, `user_notification`.
- **When it runs:** A coach cancels a session.
- **Code path:** `coachController.cancelCoachSession` → `coachDao` → procedure.
- **API:** `PATCH /api/coach/programs/:programId/sessions/:sessionNumber/cancel`.

### `sp_cancel_coach_training_program`

- **Definition:** `sp_cancel_coach_training_program.sql`.
- **Purpose:** Cancels a program and processes its future sessions, eligible refunds, and related notifications.
- **Tables:** `training_program`, `training_session`, `user`, `wallet_transaction`, `notification`, `user_notification`.
- **When it runs:** A coach cancels a program.
- **Code path:** `coachController.cancelCoachProgram` → `coachDao` → procedure.
- **API:** `PATCH /api/coach/programs/:programId/cancel`.

### `sp_save_coach_rating`

- **Definition:** `sp_save_coach_rating.sql`.
- **Purpose:** Saves or updates a member's coach rating and checks that the rating is allowed based on the member's training relationship.
- **Tables:** `coach_rating`, `coach`; it also checks training/enrollment relationships as defined in the procedure.
- **When it runs:** A member submits or updates a rating.
- **Code path:** `memberController.submitMemberCoachRating` → `memberDao.saveCoachRatingInDb` → procedure.
- **API:** `POST /api/member/ratings`.
- **Display:** Coach rating summaries are read by `coachDao`; that summary query may use direct SQL rather than a stored procedure.

### `sp_coach_wallet_topup`

- **Definition:** `sp_coach_wallet_topup.sql`.
- **Purpose:** Adds funds to a coach's wallet and records the transaction and notification.
- **Tables:** `coach`, `user`, `wallet_transaction`, `notification`, `user_notification`.
- **When it runs:** A coach adds funds to their wallet.
- **Code path:** `coachController.topUpCoachWallet` → `coachDao.topUpCoachWalletInDb` → procedure.
- **API:** `POST /api/coach/wallet/topup`.
- **Related implementation detail:** Coach withdrawals currently use direct SQL inside a transaction in `walletDao.withdrawCoachWalletInDb`, not a stored procedure.

## 7. Court maintenance

### `sp_schedule_maintenance`

- **Definition:** `sp_schedule_maintenance.sql`.
- **Purpose:** Creates a court maintenance block, validates its time range and overlaps, and returns conflicting booking information when needed.
- **Tables:** `court_maintenance`, `court`, `admin`, `booking`, `match`, `user`.
- **When it runs:** An administrator schedules future maintenance.
- **Code path:** `maintenanceController.blockCourt` → `maintenanceDao.scheduleMaintenanceInDb` → procedure.
- **API:** `POST /api/maintenance/block`.

### `sp_update_court_maintenance`

- **Definition:** `sp_update_court_maintenance.sql`.
- **Purpose:** Updates an existing maintenance window or reason and rechecks dates and conflicts.
- **Tables:** `court_maintenance`, `court`, `admin`, `booking`, `user`.
- **When it runs:** An administrator edits an editable maintenance record.
- **Code path:** `maintenanceController.updateCourtMaintenance` → `maintenanceDao.updateMaintenanceInDb` → procedure.
- **API:** `PUT /api/maintenance/:maintenanceId`.

### `sp_manage_active_court_maintenance`

- **Definition:** `sp_manage_active_court_maintenance.sql`.
- **Purpose:** Applies an action to active maintenance, such as ending it early or cancelling it, based on the `action` parameter. It checks the current state and administrator permission.
- **Tables:** `court_maintenance`, `court`, `admin`.
- **When it runs:** An administrator starts or ends maintenance through the dashboard.
- **Code path:** `maintenanceController.manageActiveCourtMaintenance` → `maintenanceDao.manageActiveMaintenanceInDb` → procedure.
- **API:** `PATCH /api/maintenance/:maintenanceId/active`.

### `sp_sync_court_maintenance_status`

- **Definition:** `sp_sync_court_maintenance_status.sql`.
- **Purpose:** Reconciles maintenance and court status with the current time, including maintenance that ended while the backend was offline.
- **Tables:** `court_maintenance` and, according to the procedure logic, `court`.
- **When it runs:** Internally at backend startup, once per minute, and before some maintenance reads.
- **Code path:** `server.js` → `maintenanceDao.syncMaintenanceStatusesInDb`; maintenance DAO methods also call it.
- **API:** No standalone endpoint; the server calls it internally.

## 8. Admin notifications and reports

### `sp_get_admin_notifications`

- **Definition:** `sp_get_admin_notifications.sql`.
- **Purpose:** Retrieves notifications associated with an administrator, including read state and message details.
- **Tables:** `admin`, `user_notification`, `notification`.
- **When it runs:** The admin notification center loads.
- **Code path:** `adminController.getAdminNotifications` → `adminDao.getAdminNotificationsFromDb` → procedure.
- **API:** `GET /api/admin/notifications`.

### `sp_mark_admin_notifications_read`

- **Definition:** `sp_get_admin_notifications.sql`.
- **Purpose:** Marks one notification or all of an administrator's notifications as read, depending on the DAO parameters.
- **Tables:** `admin`, `user_notification`.
- **When it runs:** An administrator reads a notification or marks all as read.
- **Code path:** `adminController.markAdminNotificationsRead` → `adminDao.markAdminNotificationsReadInDb` → procedure.
- **API:** `PATCH /api/admin/notifications/read`.

### `sp_admin_reports`

- **Definition:** `sp_admin_reports.sql`.
- **Purpose:** Returns datasets for administrative reports. It returns multiple result sets for overview metrics and detailed report tables.
- **Tables:** `admin`, `booking`, `court`, `court_maintenance`, `member`, `member_membership`, `membership_plan`, `training_program`, `program_enrollment`, `coach`, `coach_rating`, `wallet_transaction`, `tournament`, `team`, `referee`, `sport`.
- **When it runs:** The admin reports page loads or refreshes.
- **Code path:** `adminController.getAdminReports` → `adminDao.getAdminReportsFromDb` → procedure.
- **API:** `GET /api/admin/reports`.
- **Frontend:** `AdminReportsSection.jsx` calls `adminApi.fetchAdminReports`.

## 9. Tournaments and matches

### `sp_admin_get_tournament_data`

- **Definition:** `sp_admin_tournament_management.sql`.
- **Purpose:** Loads the admin tournament workspace as several result sets: tournaments, teams, matches, and referees.
- **Tables:** `tournament`, `team`, `team_member`, `match`, `referee`, `court`, `sport`, `user`, `member`.
- **When it runs:** The admin tournament section loads.
- **Code path:** `adminTournamentController.getTournamentWorkspace` → `tournamentDao.getAdminTournamentWorkspace` → procedure.
- **API:** `GET /api/admin/tournaments`.

### `sp_admin_save_tournament`

- **Definition:** `sp_admin_tournament_management.sql`.
- **Purpose:** Creates or updates a tournament, including its sport, dates, entry fee, team limit, team size, prize, status, and winner when provided.
- **Tables:** `tournament`; it may read `team`, `team_member`, and `user` to validate a winner and related teams.
- **When it runs:** An administrator saves a new or edited tournament.
- **Code path:** `adminTournamentController.saveTournament` → `tournamentDao.saveAdminTournament` → procedure.
- **API:** `POST /api/admin/tournaments` and `PUT /api/admin/tournaments/:tournamentId`.

### `sp_admin_delete_tournament`

- **Definition:** `sp_admin_tournament_management.sql`.
- **Purpose:** Cancels or logically deletes a tournament according to the data model and handles related matches, teams, and memberships.
- **Tables:** `tournament`, `match`, `team`, `team_member`, `user`.
- **When it runs:** An administrator cancels a tournament.
- **Code path:** `adminTournamentController.deleteTournament`, or `saveTournament` when status is `cancelled` → `tournamentDao.deleteAdminTournament` → procedure.
- **API:** `DELETE /api/admin/tournaments/:tournamentId`; cancellation through the save route is also mapped to this procedure.

### `sp_admin_restore_tournament`

- **Definition:** `sp_admin_tournament_management.sql`.
- **Purpose:** Restores a cancelled tournament to a state permitted by the procedure's rules.
- **Tables:** `tournament`.
- **When it runs:** An administrator restores a tournament.
- **Code path:** `adminTournamentController.restoreTournament` → `tournamentDao.restoreAdminTournament` → procedure.
- **API:** `PATCH /api/admin/tournaments/:tournamentId/restore`.

### `sp_admin_create_tournament_match`

- **Definition:** `sp_admin_tournament_management.sql`.
- **Purpose:** Creates a tournament match from the admin workspace using the selected teams, court, referee, and schedule.
- **Tables:** `match`, with references to `tournament`, `team`, `court`, and `referee`.
- **When it runs:** An administrator creates a match from the admin tournament workspace.
- **Code path:** `adminTournamentController.createTournamentMatch` → `tournamentDao.createAdminTournamentMatch` → procedure.
- **API:** `POST /api/admin/tournaments/:tournamentId/matches`.

### `sp_admin_record_match_result`

- **Definition:** `sp_admin_tournament_management.sql`.
- **Purpose:** Records a match result, winner, and status through the admin tournament workspace flow.
- **Tables:** `match`, `team`, `team_member`, `tournament` as needed for validation and winner updates.
- **When it runs:** An administrator records a result in the admin tournament section.
- **Code path:** `adminTournamentController.recordTournamentMatchResult` → `tournamentDao.saveAdminMatchResult` → procedure.
- **API:** `PATCH /api/admin/tournaments/matches/:matchId/result`.

### `sp_tournament_list`

- **Definition:** `sp_tournament_list.sql`.
- **Purpose:** Lists tournaments with sport, team, or match summary data and can filter by status.
- **Tables:** `tournament`, `sport`, `team`, `match`.
- **When it runs:** Users browse tournaments.
- **Code path:** `tournamentController.list` → `tournamentDao.listTournaments` → procedure.
- **API:** `GET /api/tournaments`.
- **Frontend:** `MemberTeamsTournaments.jsx` through `tournamentApi.js`.

### `sp_tournament_get`

- **Definition:** `sp_tournament_get.sql`.
- **Purpose:** Loads one tournament's details, returning separate result sets for the tournament, its teams, and matches.
- **Tables:** `tournament`, `sport`, `team`, `team_member`, `match`, `court`, `referee`, `user`.
- **When it runs:** A user opens tournament details.
- **Code path:** `tournamentController.detail` → `tournamentDao.getTournament` → procedure.
- **API:** `GET /api/tournaments/:tournamentId`.

### `sp_tournament_create`

- **Definition:** `sp_tournament_create.sql`.
- **Purpose:** Creates a tournament through the general tournament API and validates the administrator, sport, and core values.
- **Tables:** `admin`, `sport`, `tournament`.
- **When it runs:** A client uses the tournament creation endpoint.
- **Code path:** `tournamentController.createTournament` → `tournamentDao.createTournament` → procedure.
- **API:** `POST /api/tournaments`.
- **Note:** The admin workspace has a separate create/update flow using `sp_admin_save_tournament`.

### `sp_tournament_update_status`

- **Definition:** `sp_tournament_matches_and_admin.sql`.
- **Purpose:** Changes a tournament's status or records its winner, applying the procedure's status and completion rules.
- **Tables:** `admin`, `tournament`, `team`.
- **When it runs:** An administrator updates tournament status through the general tournament route.
- **Code path:** `tournamentController.updateTournamentStatus` → `tournamentDao.updateTournamentStatus` → procedure.
- **API:** `PATCH /api/tournaments/:tournamentId/status`.

### `sp_match_schedule`

- **Definition:** `sp_tournament_matches_and_admin.sql`.
- **Purpose:** Schedules a match and checks that the teams belong to the tournament, the court is suitable and available, there are no time conflicts, and the referee is available and qualified for the sport.
- **Tables:** `match`, `tournament`, `team`, `court`, `court_maintenance`, `booking`, `training_session`, `referee`, `admin`.
- **When it runs:** A tournament match is scheduled through the general tournament route.
- **Code path:** `tournamentController.scheduleMatch` → `tournamentDao.scheduleMatch` → procedure.
- **API:** `POST /api/tournaments/:tournamentId/matches`.

### `sp_match_record_result`

- **Definition:** `sp_tournament_matches_and_admin.sql`.
- **Purpose:** Records a result through the general tournament API, validates the administrator and winner, and may update tournament state and send notifications.
- **Tables:** `admin`, `match`, `tournament`, `team`, `team_member`, `notification`, `user_notification`.
- **When it runs:** An administrator records a result through the general tournament route.
- **Code path:** `tournamentController.recordMatchResult` → `tournamentDao.recordMatchResult` → procedure.
- **API:** `PATCH /api/tournaments/matches/:matchId`.
- **Note:** This is separate from `sp_admin_record_match_result`, which serves the admin workspace flow.

## 10. Teams and join requests

### `sp_team_create` — retired

- **Definition:** `sp_team_create.sql`.
- **Current behavior:** Does not create a team. The file runs `DROP PROCEDURE IF EXISTS dbo.sp_team_create` because teams are now created for a selected tournament.
- **Usage:** Database cleanup for older installations only; there is no current backend API call.
- **Current replacement:** `sp_member_create_tournament_team`.

### `sp_team_join`

- **Definition:** `sp_team_join.sql`.
- **Purpose:** Adds a member to a team or creates a join request, according to team rules. It checks membership and capacity constraints.
- **Tables:** `member`, `team`, `team_member`, `team_join_request`.
- **When it runs:** A member joins or requests to join an existing team through the general team flow.
- **Code paths:** `tournamentController.joinTeam` → `tournamentDao.joinTeam` → procedure; the member team dashboard DAO also calls it for requests.
- **APIs:** `POST /api/teams/:teamId/members` and the member team routes described below.

### `sp_team_leave`

- **Definition:** `sp_team_join.sql`.
- **Purpose:** Removes a member from a team and applies special rules to team leaders, such as blocking a leader from leaving while other members remain or when match history prevents deletion.
- **Tables:** `team`, `team_member`, `match`.
- **When it runs:** A member leaves a team.
- **Code path:** `tournamentController.leaveTeam` → `tournamentDao.leaveTeam` → procedure.
- **API:** `DELETE /api/teams/:teamId/members/me`.
- **Additional route:** `teamController.leaveMemberTeam` → `teamDao.leaveTeam` also calls it, but `memberTeamRoutes` is not mounted in `backend/app.js`.

### `sp_team_remove_member`

- **Definition:** `sp_team_join.sql`.
- **Purpose:** Lets the team leader remove another member and prevents removing the leader through this route.
- **Tables:** `team`, `team_member`.
- **When it runs:** A team leader manages team membership.
- **Code path:** `tournamentController.removeTeamMember` → `tournamentDao.removeTeamMember` → procedure.
- **API:** `DELETE /api/teams/:teamId/members/:memberId`.

### `sp_team_join_requests`

- **Definition:** `sp_team_join_requests.sql`.
- **Purpose:** Lists a team's join requests and verifies that the requester is the team leader.
- **Tables:** `team`, `team_join_request`, `user`.
- **When it runs:** A team leader opens pending requests.
- **Code path:** `tournamentController.listTeamJoinRequests` → `tournamentDao.listTeamJoinRequests` → procedure.
- **API:** `GET /api/teams/:teamId/join-requests`.

### `sp_team_join_request_decide`

- **Definition:** `sp_team_join_requests.sql`.
- **Purpose:** Approves or rejects a join request. It verifies the leader, request state, and capacity; approval adds membership and sends notifications.
- **Tables:** `team_join_request`, `team`, `team_member`, `tournament`, `user`, `notification`, `user_notification`.
- **When it runs:** A team leader reviews a request.
- **Code paths:** `tournamentController.decideTeamJoinRequest` → `tournamentDao.decideTeamJoinRequest` → procedure; the member team controller also calls it.
- **APIs:** `PATCH /api/teams/:teamId/join-requests/:requestId` and the unmounted member team route described below.

### `sp_member_get_team_dashboard`

- **Definition:** `sp_team_lifecycle.sql`.
- **Purpose:** Loads the member team dashboard, including available and current teams, join requests, and tournaments, using multiple result sets.
- **Tables:** `member`, `team`, `team_member`, `team_join_request`, `tournament`, `sport`, `user`.
- **When it runs:** When the member team dashboard is requested.
- **Code path:** `backend/src/modules/teams/teamController.js` → `backend/src/data/teamDao.js` → procedure.
- **API mounting status:** Its route is defined in `backend/src/modules/teams/teamRoutes.js`, but `backend/app.js` mounts the other `teamRoutes` router from the tournaments module, not `memberTeamRoutes`. Therefore this dashboard procedure is not reachable through HTTP in the current server setup.
- **Deployment:** It is still created by `sp_team_lifecycle.sql`.

### `sp_team_list_for_member`

- **Definition:** `sp_team_list_for_member.sql`.
- **Purpose:** Lists teams associated with a specific member.
- **Tables:** `team`, `team_member`, `tournament`, `sport`, `user`.
- **When it runs:** The member opens their team list.
- **Code path:** `tournamentController.myTeams` → `tournamentDao.listMemberTeams` → procedure.
- **API:** `GET /api/teams/mine`.

### `sp_team_list_all`

- **Definition:** `sp_team_list_for_member.sql`.
- **Purpose:** Lists teams with tournament, capacity, membership, and optional current-member request information.
- **Tables:** `team`, `team_member`, `team_join_request`, `tournament`, `sport`, `user`.
- **When it runs:** A user browses teams.
- **Code path:** `tournamentController.allTeams` → `tournamentDao.listAllTeams` → procedure.
- **API:** `GET /api/teams`.

### `sp_team_get`

- **Definition:** `sp_team_list_for_member.sql`.
- **Purpose:** Loads one team's details and members; the DAO combines the result sets into one object.
- **Tables:** `team`, `team_member`, `tournament`, `sport`, `user`.
- **When it runs:** A user opens team details.
- **Code path:** `tournamentController.teamDetail` → `tournamentDao.getTeam` → procedure.
- **API:** `GET /api/teams/:teamId`.

### `sp_member_create_tournament_team`

- **Definition:** `sp_tournament_team_membership.sql`.
- **Purpose:** Creates a team inside a selected tournament. It checks that registration is open, the team limit is not reached, and the member has no conflicting team or pending request. It deducts the entry fee, records the wallet transaction, and creates a notification in the same transaction.
- **Tables:** `member`, `tournament`, `team`, `team_member`, `team_join_request`, `user`, `wallet_transaction`, `notification`, `user_notification`.
- **When it runs:** A member creates a team to enter a tournament.
- **Code path:** `tournamentController.createTournamentScopedTeam` → `tournamentDao.createTournamentTeam` → procedure.
- **API:** `POST /api/teams/tournaments/:tournamentId/teams`.

### `sp_member_request_tournament_team_join`

- **Definition:** `sp_tournament_team_membership.sql`.
- **Purpose:** Creates a request to join a tournament team after validating the tournament, team, capacity, membership, and duplicate-request rules. It notifies the requester and team leader.
- **Tables:** `member`, `tournament`, `team`, `team_member`, `team_join_request`, `user`, `notification`, `user_notification`.
- **When it runs:** A member requests to join a team in a tournament.
- **Code path:** `tournamentController.requestJoinTournamentTeam` → `tournamentDao.requestJoinTournamentTeam` → procedure.
- **API:** `POST /api/teams/tournaments/:tournamentId/teams/:teamId/join`.

### `sp_tournament_register_team` — retired

- **Definition:** `sp_tournament_register_team.sql`.
- **Current behavior:** Does not register a team; the file drops the old procedure. Registration and entry fee charging are now part of `sp_member_create_tournament_team`.
- **Usage:** Migration cleanup for old databases only; there is no current backend call.

## 11. Referees

### `sp_referee_list`

- **Definition:** `sp_referee_ops.sql`.
- **Purpose:** Lists referees with sport specialization and availability, with optional filters for sport and availability.
- **Tables:** `referee`, `sport`, and `match` where match conflicts or status are considered by the procedure.
- **When it runs:** Referees are browsed or selected for a match.
- **Code path:** `refereeController.list` → `tournamentDao.listReferees` → procedure.
- **API:** `GET /api/referees`.

### `sp_referee_create`

- **Definition:** `sp_referee_ops.sql`.
- **Purpose:** Creates a referee after validating administrator permission, sport, and referee data.
- **Tables:** `referee`, `admin`, `sport`.
- **When it runs:** A referee is created through the referee API.
- **Code path:** `refereeController.create` → `tournamentDao.createReferee` → procedure.
- **API:** `POST /api/referees`.

### `sp_referee_update`

- **Definition:** `sp_referee_ops.sql`.
- **Purpose:** Updates referee details, sport, or availability while considering match relationships.
- **Tables:** `referee`, `admin`, `sport`, `match`.
- **When it runs:** An administrator edits a referee through the referee API.
- **Code path:** `refereeController.update` → `tournamentDao.updateReferee` → procedure.
- **API:** `PUT /api/referees/:refereeId`.

### `sp_admin_create_referee`

- **Definition:** `sp_admin_tournament_management.sql`.
- **Purpose:** Creates a referee through the admin tournament workspace flow.
- **Tables:** `referee`.
- **When it runs:** An administrator adds a referee through the admin tournament API.
- **Code path:** `adminTournamentController.addAdminReferee` → `tournamentDao.createAdminReferee` → procedure.
- **API:** `POST /api/admin/referees`.
- **Note:** The general admin-only referee API uses the separate `sp_referee_create` procedure at `/api/referees`.

### `sp_admin_set_referee_availability`

- **Definition:** `sp_admin_tournament_management.sql`.
- **Purpose:** Changes a referee's availability flag in the tournament workspace flow.
- **Tables:** `referee`.
- **When it runs:** An administrator toggles referee availability in the admin dashboard.
- **Code path:** `adminTournamentController.updateAdminRefereeAvailability` → `tournamentDao.setAdminRefereeAvailability` → procedure.
- **API:** `PATCH /api/admin/referees/:refereeId/availability`.
- **Note:** The general referee update route can also change availability through `sp_referee_update`.

## 12. Retired procedure names and cleanup scripts

The following names appear only in `DROP PROCEDURE IF EXISTS` statements. They are not active procedures in the current version; the drop statements clean up databases where older versions were deployed:

- `sp_team_create`
- `sp_tournament_register_team`
- `sp_admin_register_tournament_team`
- `sp_admin_remove_tournament_team`
- `sp_admin_create_team`
- `sp_member_create_team`
- `sp_member_leave_team`
- `sp_admin_get_pending_teams`
- `sp_admin_decide_team`
- `sp_member_request_team_join`
- `sp_member_decide_team_join`
- `sp_member_register_team_tournament`

Several SQL files contain multiple procedures. For example, `sp_team_join.sql` defines join, leave, and remove-member operations. A filename does not always correspond to exactly one procedure. Maintenance synchronization procedures are called internally and do not necessarily have a standalone endpoint.

## 13. Database operations that currently use direct SQL

Not every database operation in this project uses a stored procedure. Examples from the current implementation:

- `memberDao.getMemberDashboardFromDb` assembles the member dashboard using multiple direct SQL queries for wallet, membership, bookings, programs, and notifications.
- Some court reads and updates in `courtDao.js`, including court details and status, use direct SQL.
- Maintenance list and detail queries in `maintenanceDao.js` use direct SQL, while scheduling, editing, active-maintenance actions, and status synchronization use procedures.
- Member wallet top-ups and coach withdrawals in `walletDao.js` currently use direct SQL. Some coach/member notification operations also use DAO SQL statements.
- The accurate architecture summary is: **The frontend never connects to the database; the backend does. Some backend database operations call stored procedures, while others execute SQL directly from DAOs.**

## 14. Short oral answer: Why use a stored procedure?

“A stored procedure is named SQL logic stored in SQL Server and called with parameters. The backend DAO sends values to it instead of repeating that operation's SQL in multiple places. We use procedures especially for operations that need validation close to the data or several connected changes, such as bookings, fees, and refunds. A complex financial operation can run in a transaction so all steps succeed together or all are rolled back. In this project, some simple reads and writes still use direct SQL in DAOs, so not every database operation is a stored procedure.”

## 15. Deployment paths

- Root command `npm run setup-db` runs `database/scripts/setup_db.js`, applies `init_full_db.sql`, then applies migrations and procedures listed by that script.
- `npm run deploy-features` runs `database/scripts/deploy_feature_db.js` to deploy a focused set of feature changes.
- Specialized admin, maintenance, and tournament deployment commands are defined in `backend/package.json`, including `deploy-admin-db`, `deploy-maintenance-db`, and `deploy-tournament-db`.
- After adding or changing a procedure, verify that the appropriate deployment script reads its SQL file. A file existing under `database/procedures/` does not by itself guarantee deployment to an existing database.
- Review migrations before deploying them to a database with important data.

# ClubHub

ClubHub is a bilingual sports-club management application. Members can find courts, book time, manage memberships and wallets, join coaching programs, and enter tournaments. Coaches manage programs and sessions. Administrators manage club operations and review activity.

## Contents

- [Features](#features)
- [Technology](#technology)
- [Project layout](#project-layout)
- [Requirements](#requirements)
- [Configuration](#configuration)
- [Run locally](#run-locally)
- [Database setup and deployment](#database-setup-and-deployment)
- [Stored procedures](#stored-procedures)
- [User roles](#user-roles)
- [API overview](#api-overview)
- [Useful commands](#useful-commands)
- [Notes for contributors](#notes-for-contributors)

## Features

### Accounts and profiles

- Register and sign in as a member or coach.
- New coach accounts wait for administrator approval before the coach can use the dashboard.
- Administrators can approve coaches, create and remove administrator accounts, and review the admin team.
- View and update profile information and change a password.
- Role-based access controls protect member, coach, and administrator operations.

### Member dashboard

- Browse courts and view court availability by date and time.
- Book court time from the available schedule. The server checks overlapping bookings, training sessions, matches, and maintenance before confirming a booking.
- See the booking price and any active membership discount. Booking cancellation refunds the amount actually paid to the member wallet when cancellation is allowed.
- Add money to the wallet and review its balance and transaction history. Wallet top-ups are recorded directly in the application; no external payment gateway is integrated.
- Browse membership plans, subscribe, view the active subscription, and cancel a subscription.
- Active membership discounts apply to both court bookings and training-program enrollment. The discounted enrollment amount is recorded and charged at enrollment time.
- Browse coaching programs, see capacity and upcoming sessions, and enroll using the wallet.
- View upcoming sessions for programs the member has joined and rate coaches.
- Receive notifications for relevant account and club activity; mark notifications as read.
- Browse tournaments, create or join tournament teams, manage team join requests, and review team information.

### Coach dashboard

- Manage coach profile information and view the coach's sport specialization.
- Create and manage training programs, including dates, price, capacity, and status. A coach's program names must be unique for that coach.
- Schedule court sessions for a program, select a court and time, and see the wallet cost before saving. Session creation checks court, maintenance, booking, match, and training conflicts.
- Reschedule or cancel sessions. Wallet charges and refunds are based on the stored session amount and any price difference.
- Cancel a program and refund eligible future session charges.
- View enrolled trainees, record attendance, and review coach ratings.
- Add money to the coach wallet, see transactions, and request withdrawals.
- Receive and manage notifications.

### Administrator dashboard

- Review activity summaries and administrative reports for courts, bookings, maintenance, memberships, training, ratings, tournaments, and wallet activity.
- Approve pending coach applications and manage administrator accounts.
- Add, edit, and remove courts; set court sport, hourly price, and availability status.
- Add or remove sports and inspect court time slots.
- Schedule, edit, start, and end court maintenance. Maintenance blocks availability, updates court status, and can surface conflicting bookings for cancellation and refund.
- Create and remove membership plans, including duration and discount percentage.
- View wallet users and history, credit wallets, adjust balances, and edit or remove transaction records.
- Create and manage tournaments, schedule matches, record match results, restore or remove tournaments, and manage referees and referee availability.
- Receive and manage notifications.

### Shared experience

- English and Arabic user interfaces with right-to-left layout for Arabic.
- Light and dark appearance modes.
- Currency displays use EGP.
- Court, training, booking, maintenance, and match availability use the database as the source of truth.

## Technology

- **Frontend:** React 19, Vite 8, JavaScript, CSS.
- **Backend:** Node.js, Express 5, JWT authentication.
- **Database:** Microsoft SQL Server through the `mssql` Node.js driver.
- **Password hashing:** `bcryptjs`.

## Project layout

```text
ClubHub/
├── backend/
│   ├── app.js                 # Express app and API route registration
│   ├── server.js              # Server startup and maintenance-status sync
│   ├── src/data/              # Database access layer
│   ├── src/modules/           # API routes and controllers by feature
│   └── tests/                 # API and database-backed checks
├── database/
│   ├── procedures/            # SQL Server stored procedures
│   ├── schema/                # Numbered schema changes and migrations
│   ├── scripts/               # Database setup and deployment scripts
│   └── seed/                  # Idempotent submission demo data
├── frontend/
│   └── src/
│       ├── pages/             # Login, signup, and role dashboards
│       ├── services/          # API clients
│       └── styles/            # Shared and feature styles
├── scripts/dev.js             # Starts frontend and backend together
├── .env.example               # Environment variable template
└── package.json               # Workspace and root commands
```

The stored procedure inventory is summarized in [Stored procedures](#stored-procedures). For a detailed guide mapping each procedure to its tables, DAO, and API, see [`database/procedures/STORED_PROCEDURES_GUIDE.md`](database/procedures/STORED_PROCEDURES_GUIDE.md).

## Requirements

- Node.js and npm (use a current supported Node.js release compatible with Vite 8).
- A SQL Server instance that the backend can reach. The repository also includes a Docker Compose SQL Server service for local development.
- Database credentials with permission to create or update the project schema when running setup or deployment scripts.

## Configuration

1. Install the workspace dependencies:

   ```bash
   npm install
   ```

2. Create the backend environment file from the template:

   ```bash
   cp .env.example backend/.env
   ```

   On Windows PowerShell:

   ```powershell
   Copy-Item .env.example backend/.env
   ```

3. Set the database host, database name, username, and password in `backend/.env`. The template uses local SQL Server defaults; replace them with credentials for your own SQL Server. Do not commit real credentials.

4. Set a private `SESSION_SECRET` for JWT signing. Keep it stable while using the same active sessions, and never use a public or committed secret in a deployed environment.

The backend reads `backend/.env` first and falls back to a project-root `.env`. `VITE_API_BASE_URL` defaults in the frontend API clients to `http://localhost:4000/api`; if you change the backend address, configure that variable in `frontend/.env.local` as well.

## Run locally

If using the included local database service, start SQL Server first:

```bash
docker compose up -d sqlserver
```

The Compose service uses a development-only SQL Server password in `docker-compose.yml`. Create the database named in `DB_NAME` before setup (for example, create `clubhub` from SQL Server Management Studio), then configure `backend/.env` with the local SQL Server connection values. Do not use the Compose password outside a local development database.

Apply the initial schema as described in [Database setup and deployment](#database-setup-and-deployment).

Start the frontend and backend together from the project root:

```bash
npm run dev
```

- Frontend: <http://localhost:5173>
- Backend: <http://localhost:4000>
- Health check: <http://localhost:4000/api/health>

The health endpoint reports whether the backend currently has a database connection. A successful frontend or backend startup by itself does not guarantee that SQL Server is reachable.

To start either service individually:

```bash
npm run dev --workspace frontend
npm run dev --workspace backend
```

## Database setup and deployment

- `npm run setup-db` runs `database/scripts/setup_db.js`. It applies the full database initialization script and then deploys migrations and procedures. Use it when setting up a database, and review the script before running it against a database with important data.
- `npm run seed-db` loads the clean, repeatable demo dataset from `database/seed/001_submission_demo_data.sql` after schema setup. It creates demo catalog records and login accounts; it does not reset or delete existing database data.
- `npm run deploy-features` runs the focused feature deployment in `database/scripts/deploy_feature_db.js`, including current booking, court, membership, training, tournament, team, referee, and wallet schema/procedure updates.
- Backend-specific deployment commands are available from the backend workspace, for example:

  ```bash
  npm run deploy-maintenance-db --workspace backend
  npm run deploy-tournament-db --workspace backend
  npm run deploy-admin-db --workspace backend
  ```

Schema changes live in numbered files under `database/schema/`. Procedures are maintained under `database/procedures/`; update the relevant deployment script when adding a migration or procedure that must be deployed by the standard setup flow.

Schema setup and demo data are separate commands: run `npm run setup-db` first, then `npm run seed-db`. Coach dashboard examples can be added separately with `npm run seed:coach-dashboard --workspace backend`.

Member court reservations are stored in `booking`. Coach program sessions are stored in `training_session`, which keeps training schedules and their court charges associated with the program. Booking duration is derived from its start and end times rather than stored as a separate database column. Maintenance uses Egypt Standard Time for its scheduled windows.

## Stored procedures

The procedures below are the active database routines used by backend data-access code or by current database setup/deployment flows. Related procedures are grouped in the same SQL file.

### Accounts and profiles

- `sp_register_member`, `sp_register_coach`: create member and coach accounts.
- `sp_accept_coach`: approve a coach account.
- `sp_create_admin`, `sp_delete_admin`, `sp_admin_list`: create, remove, and list administrators.
- `sp_get_user_for_login`, `sp_get_user_profile`, `sp_update_user_profile`: authenticate and manage profile data.
- `sp_get_user_password_hash`, `sp_set_user_password`: read and update password hashes.

### Courts, bookings, and maintenance

- `sp_add_court`: add a court.
- `sp_create_sport`, `sp_delete_sport`: manage sports.
- `sp_get_courts`, `sp_get_court_slots`: list courts and return slot availability.
- `sp_book_court`, `sp_cancel_booking`: create a member booking with wallet and membership rules, or cancel and refund it.
- `sp_schedule_maintenance`, `sp_update_court_maintenance`, `sp_manage_active_court_maintenance`, `sp_sync_court_maintenance_status`: schedule and manage maintenance periods and keep statuses in sync.

### Memberships, wallets, and coaching

- `sp_manage_membership_plan`, `sp_subscribe_membership`: manage plans and activate member subscriptions.
- `sp_admin_wallet_users`, `sp_admin_credit_wallet`, `sp_admin_wallet_adjust`, `sp_admin_wallet_history`, `sp_admin_wallet_edit`, `sp_admin_wallet_delete`: support administrator wallet and transaction-history operations.
- `sp_coach_wallet_topup`: add money to a coach wallet.
- `sp_enroll_training_program`: enroll a member and apply the active membership discount.
- `sp_add_coach_training_session`, `sp_reschedule_coach_training_session`, `sp_cancel_coach_training_session`, `sp_cancel_coach_training_program`: schedule, change, and cancel coach sessions/programs with wallet accounting.
- `sp_save_coach_rating`: save a member's coach rating.

### Notifications and reports

- `sp_get_admin_notifications`, `sp_mark_admin_notifications_read`: list and mark admin notifications.
- `sp_admin_reports`: return administrative report datasets.

### Teams, tournaments, matches, and referees

- `sp_member_get_team_dashboard`: load a member's team dashboard.
- `sp_team_join`, `sp_team_leave`, `sp_team_remove_member`: manage team membership.
- `sp_team_join_requests`, `sp_team_join_request_decide`: manage team join requests.
- `sp_team_list_for_member`, `sp_team_list_all`, `sp_team_get`: list teams and read team details.
- `sp_member_create_tournament_team`, `sp_member_request_tournament_team_join`: create tournament teams and request to join a team.
- `sp_tournament_create`, `sp_tournament_get`, `sp_tournament_list`, `sp_tournament_update_status`: manage tournament lifecycle and details.
- `sp_admin_get_tournament_data`, `sp_admin_save_tournament`, `sp_admin_delete_tournament`, `sp_admin_restore_tournament`: administrator tournament management.
- `sp_admin_create_tournament_match`, `sp_match_schedule`, `sp_admin_record_match_result`, `sp_match_record_result`: create and schedule matches and record their results.
- `sp_admin_create_referee`, `sp_admin_set_referee_availability`, `sp_referee_list`, `sp_referee_create`, `sp_referee_update`: manage referees and availability.

Drop-only SQL files are retained where they remove obsolete procedure names from databases being upgraded. Existing database installations may still contain the legacy `sp_complete_expired_court_maintenance` object. It is not part of the active project procedures; `sp_sync_court_maintenance_status` handles maintenance status synchronization. The legacy database object is left untouched because SQL Agent job references cannot be inspected with the available database permissions.

## User roles

| Role | Account access | Main capabilities |
| --- | --- | --- |
| **Member** | Public registration; active after registration | Book courts, manage wallet and membership, enroll in programs, rate coaches, and participate in tournaments and teams. |
| **Coach** | Public registration; administrator approval required | Manage coaching programs and sessions, trainees, attendance, wallet, withdrawals, and notifications. |
| **Admin** | Created by an existing administrator or provisioned for the installation | Manage coaches, courts, maintenance, plans, wallets, tournaments, referees, administrators, and reports. |

## API overview

The backend API is rooted at `/api`. Protected operations use a bearer token issued at sign-in. Role-specific endpoints also enforce the appropriate role.

| Prefix | Area |
| --- | --- |
| `/api/health` | Service and database connection status. |
| `/api/auth` | Registration, login, current profile, profile updates, and password changes. |
| `/api/admin` | Coach approval, administrator team, reports, notifications, and tournament administration. |
| `/api/courts` | Court and sport browsing, court details, slots, and administrator court management. |
| `/api/bookings` | Court search, member booking, cancellation, and booking lookup. |
| `/api/maintenance` | Administrator maintenance scheduling and maintenance management. |
| `/api/memberships` | Membership plans and member subscriptions. |
| `/api/wallet` | Wallet balance, member top-ups, coach withdrawals, and administrator wallet operations. |
| `/api/member` | Member dashboard, court bookings, enrollment, ratings, and notifications. |
| `/api/coach` | Coach profile, programs, sessions, trainees, attendance, wallet, and notifications. |
| `/api/tournaments` | Tournament listings, details, status, match scheduling, and results. |
| `/api/teams` | Tournament teams, membership, and join requests. |
| `/api/referees` | Referee listings and administrator referee management. |

See the route files in `backend/src/modules/` for endpoint paths, request data, and access rules.

## Useful commands

```bash
# Start frontend and backend
npm run dev

# Build the frontend for production
npm run build --workspace frontend

# Lint frontend code
npm run lint --workspace frontend

# Apply database setup or feature updates
npm run setup-db
npm run seed-db
npm run deploy-features

# Run the backend's configured booking test
npm test --workspace backend

# Run the backend authentication test
npm run test:auth --workspace backend
```

Some backend checks connect to SQL Server and create test data. Use a development database when running database-backed tests.

## Notes for contributors

- Keep SQL access in the backend data layer rather than putting database queries in React components or route handlers.
- Enforce financial and booking rules in database transactions or stored procedures, not only in the browser.
- Use `start_time` and `end_time` as the stored booking interval; booking duration is derived from those times.
- Store currency amounts in EGP and preserve two-decimal precision.
- Keep English and Arabic text together in the UI and support RTL layout.
- Never commit `.env` files, database passwords, JWT secrets, or production data.

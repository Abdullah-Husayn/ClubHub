# Tournament admin API

## Court maintenance

Admin maintenance routes use `maintenanceDao` and stored procedures under `database/procedures/`.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/maintenance/block` | Schedule a court maintenance period and return conflicting bookings |
| GET | `/api/maintenance/courts/:courtId` | List maintenance periods for a court |
| PUT | `/api/maintenance/:maintenanceId` | Edit a future scheduled maintenance period and return new conflicts |
| PATCH | `/api/maintenance/:maintenanceId/active` | Change an active maintenance deadline or return the court early |

Admin tournament routes require an `admin` bearer token and persist through `tournamentDao` and `database/procedures/sp_admin_tournament_management.sql`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/admin/tournaments` | Load tournament, team, match, and referee workspace data |
| POST | `/api/admin/tournaments` | Create a tournament |
| PUT | `/api/admin/tournaments/:tournamentId` | Edit tournament details, status, or winner |
| POST | `/api/admin/tournaments/:tournamentId/matches` | Schedule a match and assign an available referee |
| PATCH | `/api/admin/tournaments/matches/:matchId/result` | Record a match result |
| POST | `/api/admin/referees` | Add a referee |
| PATCH | `/api/admin/referees/:refereeId/availability` | Change referee availability |
| GET | `/api/admin/teams/pending` | List team creation requests for review |
| PATCH | `/api/admin/teams/:teamId/decision` | Approve or reject a team |

Member team routes require a `member` bearer token and use `teamDao` plus `database/procedures/sp_team_lifecycle.sql`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/teams` | Load team directory, member teams, join requests, and upcoming tournaments |
| POST | `/api/teams` | Create a team pending admin approval |
| POST | `/api/teams/:teamId/join` | Request to join an approved team |
| POST | `/api/teams/join-requests/:requestId/decision` | Team head approves or declines a join request |
| POST | `/api/member/tournaments/:tournamentId/teams` | Team head enters a full, approved team into a tournament |

To apply the additive team lifecycle migration and tournament procedures to the configured database, run `npm run deploy-tournament-db` from `backend/` after checking `backend/.env` points at the intended database.

To deploy maintenance procedures, including active deadline and early return actions, run `npm run deploy-maintenance-db` from `backend/`.

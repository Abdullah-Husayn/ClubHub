# Tournament admin API

## Admin team

| Method | Path | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/admin/admins` | Admin | List all administrator accounts for the Admin Team screen |
| POST | `/api/admin/create-admin` | Admin | Create an administrator account with a temporary password |

Only the original head administrator may use the administrator list and account creation operations.

## Court maintenance

Admin maintenance routes use `maintenanceDao` and stored procedures under `database/procedures/`.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/maintenance/block` | Schedule a court maintenance period and return conflicting bookings |
| GET | `/api/maintenance/admin` | List upcoming and active maintenance periods for admins in one request |
| GET | `/api/maintenance/courts/:courtId` | List maintenance periods for a court |
| PUT | `/api/maintenance/:maintenanceId` | Edit a future scheduled maintenance period and return new conflicts |
| PATCH | `/api/maintenance/:maintenanceId/active` | Change an active maintenance deadline or return the court early |
| DELETE | `/api/courts/:courtId` | Remove a court from active booking while preserving its history |

Court status is calculated from the active maintenance window and current confirmed bookings. Maintenance has no cost field. Match creation and training session scheduling reject maintenance overlaps.

## Membership plans

| Method | Path | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/memberships/plans` | Any | List membership plans |
| POST | `/api/memberships/plans` | Admin | Add a membership plan |
| DELETE | `/api/memberships/plans/:planId` | Admin | Remove a plan that has no subscription history |
| GET | `/api/admin/notifications` | Admin | List notifications delivered to the admin |
| PATCH | `/api/admin/notifications/read` | Admin | Mark one notification or all as read |

## Admin wallet

| Method | Path | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/wallet/admin/history` | Admin | List the administrator's wallet ledger |
| PATCH | `/api/wallet/admin/history/:transactionId` | Admin | Edit an admin wallet adjustment and reconcile the balance |
| DELETE | `/api/wallet/admin/history/:transactionId` | Admin | Delete an admin wallet adjustment and reverse its balance effect |

Wallet history changes are limited to `topup` and `withdrawal` entries. A credit cannot be deleted or reduced if doing so would make the balance negative.

## Account settings

| Method | Path | Role | Purpose |
| --- | --- | --- | --- |
| PUT | `/api/auth/me` | Any signed-in user | Update first name, last name, and phone; set an admin username only during first login |
| POST | `/api/auth/change-password` | Any signed-in user | Verify the current password and save a new bcrypt hash |

Admin tournament routes require an `admin` bearer token and persist through `tournamentDao` and `database/procedures/sp_admin_tournament_management.sql`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/admin/tournaments` | Load tournament, team, match, and referee workspace data |
| POST | `/api/admin/tournaments` | Create a tournament |
| PUT | `/api/admin/tournaments/:tournamentId` | Edit tournament details, status, or winner |
| DELETE | `/api/admin/tournaments/:tournamentId` | Delete a tournament with its matches and registrations |
| PATCH | `/api/admin/tournaments/:tournamentId/restore` | Uncancel a tournament and recalculate status from its dates |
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
| POST | `/api/teams/:teamId/join` | Request to join a tournament-owned team |
| DELETE | `/api/teams/:teamId/members/me` | Leave a team; a leader cannot delete a team already used in a match |
| POST | `/api/teams/join-requests/:requestId/decision` | Team head approves or declines a join request |
| POST | `/api/teams/tournaments/:tournamentId/teams` | Create a tournament-owned team and pay the entry fee |

To migrate tournament registrations into `team.tournament_id` and deploy the team and tournament procedures, run `npm run deploy-tournament-db` from `backend/` after checking `backend/.env` points at the intended database. The migration stops if teams are unassigned or registered to multiple tournaments so those rows can be reviewed first.

To deploy maintenance procedures, including active deadline and early return actions, run `npm run deploy-maintenance-db` from `backend/`.

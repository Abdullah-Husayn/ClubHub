# Tournaments, Teams & Referees API

## Court Availability
- `GET /api/member/court-slots?courtId=...&date=YYYY-MM-DD&duration=1-4` — member; return the database-backed hourly status grid and start times that fit the selected booking duration.

## Coach Ratings
- `POST /api/member/ratings` — member; create or update the authenticated member's rating for an accepted coach (`{ "coachId", "score": 1-5, "comment" }`).
- `GET /api/coach/ratings` — coach; read ratings submitted by members for the authenticated coach.
- `POST /api/coach/wallet/topup` — coach; add a positive EGP amount to the authenticated coach's wallet (`{ "amount" }`).

## Tournaments & Matches
- `GET /api/tournaments?status=upcoming|in_progress|completed|cancelled` — public; list tournaments with sport, winner, registered team count, and match count.
- `GET /api/tournaments/:tournamentId` — public; get tournament details, its teams, and scheduled/completed matches.
- `POST /api/tournaments` — admin; create a single-elimination tournament (`sportId`, `name`, `startDate`, `endDate`, `entryFee`, `maxTeams`, `prize`).
- `PATCH /api/tournaments/:tournamentId/status` — admin; update tournament status (`upcoming`, `in_progress`, `completed`, `cancelled`) and optional `winnerTeamId`.
- `POST /api/tournaments/:tournamentId/matches` — admin; schedule a tournament match on a sport-matching court and explicitly select an available, conflict-free, sport-matched referee (`{ "courtId", "team1Id", "team2Id", "round", "matchDate", "startTime", "endTime", "refereeId" }`).
- `PATCH /api/tournaments/matches/:matchId` — admin; record a non-empty result and selected `winnerTeamId` (including when the score is tied); match completion is derived from the saved result.

## Teams
- `POST /api/teams/tournaments/:tournamentId/teams` — member; create a team for one upcoming tournament and become its leader/first member (`{ "name": "Team Name" }`). The tournament's admin-configured team size is applied automatically.
- `POST /api/teams/tournaments/:tournamentId/teams/:teamId/join` — member; request to join a team created for that upcoming tournament.
- `GET /api/teams` — authenticated; list all teams with member counts and whether current user is a member/leader.
- `GET /api/teams/mine` — member; list teams the authenticated member belongs to.
- `GET /api/teams/:teamId` — authenticated; get team details and member roster.
- `POST /api/teams/:teamId/join` — member; request to join a tournament-owned team.
- `GET /api/teams/:teamId/join-requests` — team leader; list pending requests.
- `PATCH /api/teams/:teamId/join-requests/:requestId` — team leader; approve or reject a pending request (`{ "decision": "approved" | "rejected" }`).
- `DELETE /api/teams/:teamId/members/:memberId` — team leader; remove a non-leader member.
- `DELETE /api/teams/:teamId/members/me` — member; leave a team. A leader must remove every other member first; once the solo leader leaves, the team is archived and its tournament history remains saved.

## Referees
- `GET /api/referees?sportId=...&availableOnly=true|false` — authenticated; list referees with sport specialization and assignment counts.
- `POST /api/referees` — admin; add a referee (`firstName`, `lastName`, `phone`, `salary`, `sportId`, `isAvailable`).
- `PUT /api/referees/:refereeId` — admin; edit referee details, sport specialization, salary, or availability.
- `POST /api/member/bookings` — members book and pay for an available court slot directly; the database procedure checks conflicts and charges the wallet atomically.
- `GET /api/coach/courts/:courtId/slots?date=YYYY-MM-DD` — coach; load hourly court availability for a session.
- `POST /api/coach/programs/:programId/sessions` — coach; reserve a court session, charge the coach wallet, and send a notification atomically.
- `POST /api/coach/wallet/topup` — coach; confirm an amount to credit the internal wallet, record the transaction, and notify the coach atomically.
- `GET /api/wallet/admin/users?search=...` — admin; search members and coaches before crediting a wallet.
- `POST /api/wallet/admin/credit` — admin; credit a member or coach wallet, record the transaction, and send a notification.

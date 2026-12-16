# Tournaments, Teams & Referees API

## Coach Ratings
- `POST /api/member/ratings` — member; create or update the authenticated member's rating for an accepted coach (`{ "coachId", "score": 1-5, "comment" }`).
- `GET /api/coach/ratings` — coach; read ratings submitted by members for the authenticated coach.

## Tournaments & Matches
- `GET /api/tournaments?status=upcoming|in_progress|completed|cancelled` — public; list tournaments with sport, winner, registered team count, and match count.
- `GET /api/tournaments/:tournamentId` — public; get tournament details, teams created for or registered in it, and scheduled/completed matches.
- `POST /api/tournaments` — admin; create a tournament (`sportId`, `name`, `startDate`, `endDate`, `format`, `entryFee`, `maxTeams`, `prize`).
- `PATCH /api/tournaments/:tournamentId/status` — admin; update tournament status (`upcoming`, `in_progress`, `completed`, `cancelled`) and optional `winnerTeamId`.
- `POST /api/tournaments/:tournamentId/registrations` — member; register a team they created (or belong to if club-seeded) in an upcoming tournament and pay `entry_fee` from wallet (`{ "teamId": 1 }`).
- `POST /api/tournaments/:tournamentId/matches` — admin; schedule a tournament match on a sport-matching court and explicitly select an available, conflict-free, sport-matched referee (`{ "courtId", "team1Id", "team2Id", "round", "matchDate", "startTime", "endTime", "refereeId" }`).
- `PATCH /api/tournaments/matches/:matchId` — admin; record match result, `winnerTeamId`, and `status` (`completed` / `cancelled`).

## Teams
- `POST /api/teams/tournaments/:tournamentId/teams` — member; create a team for one upcoming tournament and become its leader/first member (`{ "name": "Team Name" }`). The tournament's admin-configured team size is applied automatically.
- `POST /api/teams/tournaments/:tournamentId/teams/:teamId/join` — member; request to join a team created for that upcoming tournament.
- `GET /api/teams` — authenticated; list all teams with member counts and whether current user is a member/leader.
- `GET /api/teams/mine` — member; list teams the authenticated member belongs to.
- `GET /api/teams/:teamId` — authenticated; get team details and member roster.
- `POST /api/teams` — member; create a sport-specific team; creator becomes its leader and first member (`{ "name": "Team Name", "sportId": 1 }`). A member can belong to only one team per sport.
- `POST /api/teams/:teamId/members` — member; join a club-seeded team directly or receive `202` while a member-created team’s leader reviews the request.
- `GET /api/teams/:teamId/join-requests` — team leader; list pending requests.
- `PATCH /api/teams/:teamId/join-requests/:requestId` — team leader; approve or reject a pending request (`{ "decision": "approved" | "rejected" }`).
- `DELETE /api/teams/:teamId/members/:memberId` — team leader; remove a non-leader member. Their membership is removed while the team and tournament history remain.
- `DELETE /api/teams/:teamId/members/me` — member; leave a team. A leader must remove every other member first; once the solo leader leaves, the team is archived and its tournament history remains saved.

## Referees
- `GET /api/referees?sportId=...&availableOnly=true|false` — authenticated; list referees with sport specialization and assignment counts.
- `POST /api/referees` — admin; add a referee (`firstName`, `lastName`, `phone`, `salary`, `sportId`, `isAvailable`).
- `PUT /api/referees/:refereeId` — admin; edit referee details, sport specialization, salary, or availability.
- `POST /api/member/bookings` — members book and pay for an available court slot directly; the database procedure checks conflicts and charges the wallet atomically.

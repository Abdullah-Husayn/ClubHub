# ClubHub — Agent Instructions

These instructions are read by Codex and by Antigravity agents working in this repo.
Nested `AGENTS.md` files (in `frontend/`, `backend/`, `database/`) add rules for that area.
The closest file to the code you are editing wins.

## What the project is
ClubHub is a web app to search, book and manage sports courts.
Three user roles: **Member (player)**, **Coach**, **Admin**.
Work split and functional ownership: `docs/WORK_MAP.md`. Full functional list: the Phase 1 proposal (kept in the course project folder, not in this repo).

## Hard rules (course requirements — never break these)
1. **No direct database access from the UI.** The frontend talks only to the backend API. The backend talks to the DB through stored procedures / the data layer. Never write SQL in `frontend/`.
2. **At least 5 stored procedures** (3 simple, 2 complex touching many tables). Keep them in `database/procedures/`.
3. **Passwords are never hardcoded.** Users live in a DB table. Store hashed passwords only (bcrypt or similar).
4. **Only the first admin is created manually** (seed script). Admins create other admins through the app.
5. **Users never type or memorize IDs.** Show names in the UI; use IDs internally.
6. **Reports are drawn in the app GUI** (not exported by hand). Managerial reports use min/max/avg style stats; detailed reports are tables with group-by and sorting.
7. **Seed data:** major tables need at least 20 meaningful rows (no "test123" data).

## Stack
TBD by the team in week 1 (record the decision in `docs/DECISIONS.md`). Do not start coding until it is recorded.

## Git rules for agents
- Work only on a feature branch named `feature/<area>-<short-topic>` (see `docs/GIT_WORKFLOW.md`). Never commit to `main` or `develop`.
- Never edit files outside the area you were assigned in `docs/WORK_MAP.md` without asking the human first.
- Keep commits small. Commit message format: `<area>: <what changed>` (e.g. `backend: add booking cancel endpoint`).
- Before you finish a task: run the tests/lint for that area, and list what you changed and what you did not verify.
- Do not add secrets. Use `.env` (ignored) and update `.env.example` when a new variable is needed.

## Commands
Fill these in once the stack is chosen:
- Install: `TBD`
- Run backend: `TBD`
- Run frontend: `TBD`
- Create / reset database: `TBD` (runs `database/scripts/`)
- Tests: `TBD`

## Domain glossary (use these exact names in code and DB)
- `member`, `coach`, `admin` — roles on top of a common `user` account.
- `court`, `sport`, `booking`, `wallet`, `transaction`
- `membership_plan` — at most one *active* membership per member at a time.
- `training_program`, `training_session`, `enrollment`, `attendance`, `rating`
- Discounts are calculated **at booking time**, even if the membership ends before the play date.
- Cancelling a booking refunds **the amount actually paid**.
- No real payment gateway: money moves only through the internal wallet.

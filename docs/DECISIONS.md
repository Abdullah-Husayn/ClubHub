# Decisions Log

Record every team decision here with date and owner. Short entries are fine.

## 2026-11-16 — Tech stack
- **Frontend:** React
- **Backend:** Node.js with Express.js
- **Database:** SQL Server
- **Source:** course team assignment table (WEB track), not yet confirmed by the team in their own discussion.
- **Why:** the track's listed stack.
- **Consequences:** stored procedures are written in T-SQL; the backend calls them through the Express data layer (`backend/src/data/`). Passwords are hashed in the backend (e.g. bcrypt) before being passed to a procedure.

## Open decisions
- [ ] Exact React build tool (Vite or Create React App)
- [ ] Auth method: session cookie or JWT
- [ ] Hosting for demo (local only, or a shared machine)

# Database — Agent Instructions

Applies to everything under `database/`. Also read the root `AGENTS.md`.

## Ownership
All four team members work on the database. To avoid collisions:
- **One person at a time** changes `schema/` (announce in the team chat before you start; keep the branch short-lived).
- Anyone can add **seed data**, **procedures** and **report queries**, each in their own file.
- Every schema change is reviewed by at least one person who did not write it.

## Folder layout
```
database/
  schema/        # CREATE TABLE scripts, numbered: 001_users.sql, 002_courts.sql ...
  procedures/    # stored procedures, one file per procedure
  seed/          # sample data, at least 20 meaningful rows in major tables
  reports/       # SQL behind the managerial and detailed reports
  scripts/       # create-db, reset-db, run-all
  ERD/           # ER diagram source and exported image
```

## Rules
- Naming: tables in `snake_case`, singular (`booking`, `court`). Primary keys `<table>_id`. Foreign keys keep the referenced name.
- Every table has a primary key; foreign keys have explicit `ON DELETE` behavior written down in the schema file.
- Money columns use `DECIMAL(10,2)`, never FLOAT.
- Timestamps in UTC.
- Passwords stored as hashes only. Seed data uses placeholder hashes, never real passwords.
- Do not put business logic only in SQL triggers unless the team decided so in `docs/DECISIONS.md`.
- The first admin is created by a seed script; no default admin password in code.

## Procedures required by the course
- Minimum **5** stored procedures: **3 simple** (one table, e.g. `sp_add_court`) and **2 complex** (touch many tables, e.g. `sp_book_court` checking membership, wallet, conflicts and writing transactions).
- Document each one in the file header: purpose, parameters, tables touched, who calls it.

## Done means
- `scripts/reset-db` rebuilds the DB from scratch with no errors.
- Seed runs on a fresh DB.
- ER diagram in `ERD/` matches the schema.

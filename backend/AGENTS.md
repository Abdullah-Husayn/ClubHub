# Backend — Agent Instructions

Applies to everything under `backend/`. Also read the root `AGENTS.md`.

## Scope
- Owners: BE-1 (booking, wallet, membership, payments-in-wallet, auth) and BE-2 (training programs, attendance, ratings, admin, reports). See `docs/WORK_MAP.md`.
- Auth and the shared DB access layer are owned by BE-1; BE-2 uses them and must ask before changing them.

## Rules
- Every database call goes through the data layer, which calls **stored procedures** in `database/procedures/`. No raw SQL strings scattered through controllers.
- Validate all input on the server, even if the frontend validates too.
- Passwords: hash on signup and password change; never return them or log them.
- Check the role on every protected endpoint (member / coach / admin).
- Money operations (wallet top-up, booking charge, refund, coach withdrawal) must run in a single DB transaction.
- Return clear error messages with a stable error code; the frontend maps codes to text.
- Business rules to enforce here (not in the UI):
  - One active membership per member.
  - Membership discount applied at booking time.
  - Cancellation refunds the amount actually paid.
  - Court cannot be booked during a maintenance block; list conflicting bookings when admin blocks a court.
  - A coach can only record attendance for their own sessions.

## Folder layout (suggested)
```
backend/
  src/
    auth/
    data/          # DB access layer: calls stored procedures
    modules/
      booking/     # BE-1
      wallet/      # BE-1
      membership/  # BE-1
      training/    # BE-2
      attendance/  # BE-2
      admin/       # BE-2
      reports/     # BE-2
  tests/
```

## Environment
- Copy `.env.example` to `.env`. Never commit `.env`.
- Connection string and JWT/session secret come from env only.

## Done means
- Endpoint documented in `docs/API.md` (one line: method, path, role, purpose).
- Happy path and one failure path tested.
- No direct DB access from any route handler.

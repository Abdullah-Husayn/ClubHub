# Frontend — Agent Instructions

Applies to everything under `frontend/`. Also read the root `AGENTS.md`.

## Scope
- Owners: the frontend members assigned in the team guide (member pages and coach/admin pages).
- Shared components and the API client belong to **both** FE owners; change them through a PR that both review.

## Rules
- Never call the database or write SQL here. Call only the backend API through `src/api/` (or the agreed client module).
- Design screens **around operations**, not tables. Use labels like "Book a court", not "Booking table".
- Show names (court name, coach name, sport name) — never raw IDs. IDs go in URLs or request bodies only.
- Every form must show validation messages a non-technical user understands.
- Every page that calls the API needs loading and error states.
- Money is shown with currency and two decimals, and the final price after membership discount must be visible before the member confirms a booking.
- Do not hardcode API base URLs; read them from env config.

## Folder layout (suggested)
```
frontend/
  src/
    api/          # API client, one file per backend area
    components/   # shared UI
    pages/
      member/     # member area
      coach/      # coach/admin area
      admin/      # coach/admin area
    auth/         # login, signup, session handling (shared)
```

## Done means
- Screen works with real backend data, not mocks left in the code.
- Works for the role it belongs to; other roles are redirected, not shown errors.
- Checked in the browser for the happy path and one error path.

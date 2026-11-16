# Git Workflow

## Branches

| Branch | Purpose | Who writes to it |
|---|---|---|
| `main` | Final, demo-ready code only | Nobody directly. Merged from `develop` at milestones. |
| `develop` | Integration branch. Always should run. | Nobody directly. Only via PR. |
| `feature/<area>-<topic>` | One feature or screen | The owner of that area |
| `db/<topic>` | Schema or procedure change | Whoever is making the DB change |
| `fix/<topic>` | Bug fix | Anyone |
| `setup/<topic>` | Config, tooling, docs | Anyone |

Area codes: `fe1`, `fe2`, `be1`, `be2`, `db`.

Examples:
- `feature/fe1-member-booking-search`
- `feature/be1-booking-cancel-refund`
- `feature/be2-training-attendance`
- `feature/fe2-admin-court-maintenance`
- `db/schema-membership`
- `db/proc-book-court`
- `fix/fe1-login-redirect`

## Protection (set in GitHub: Settings → Branches)
- `main` and `develop`: no direct pushes, require a PR, require **1 approval**, require the PR to be up to date before merging.
- Use **squash merge** into `develop` so history stays readable.
- Delete the branch after merge.

## Daily loop
```bash
git checkout develop
git pull origin develop
git checkout -b feature/be1-booking-cancel-refund
# ...work, small commits...
git add -p
git commit -m "backend: add cancel booking endpoint"
git push -u origin feature/be1-booking-cancel-refund
# open PR into develop
```

Every 2 days or when `develop` changes a lot:
```bash
git fetch origin
git rebase origin/develop   # or: git merge origin/develop
```

## Commit messages
`<area>: <what and why, short>`
- `frontend: add member booking summary with discount`
- `backend: enforce one active membership per member`
- `db: add foreign key booking.court_id`

## Pull requests
- Title: same style as commit.
- Fill in the PR template (`.github/pull_request_template.md`).
- Reviewer must be from **another area** (e.g. BE-1 reviews FE-2's work when it touches the API).
- DB PRs need a reviewer who did not write the change.
- Do not merge your own PR.

## Releases
- Milestone: merge `develop` → `main` through a PR titled `release: week N`.
- Tag it: `git tag v0.N && git push --tags`.

## Conflict etiquette
- Shared files (`AGENTS.md`, `docs/`, `.env.example`, `database/schema/`) change through small PRs, not long-lived branches.
- If two people touch the same file, the one who merges second resolves the conflict.

## Repo setup (done once by one person)
1. Settings → Branches → add protection rules for `main` and `develop`.
2. Create `develop` from `main`: `git checkout -b develop && git push -u origin develop`.
3. Settings → Collaborators: add all four people.
4. Edit `.github/CODEOWNERS` with the real GitHub usernames.
5. Settings → Default branch: `develop` (so new PRs target it by default), or keep `main` and use the base branch on each PR.

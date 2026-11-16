# ClubHub — Work Map

Team of 4. Stack: React, Node.js + Express.js, SQL Server (see `docs/DECISIONS.md`).

| Role code | Person | GitHub user | Area |
|---|---|---|---|
| FE-1 | Omar Mohrem Hosny (91250467) | TBD | Member (player) frontend |
| FE-2 | Abdullah Hussein Sayed (91250409) | Abdullah-Husayn | Coach + Admin frontend |
| BE-1 | Ahmed Mohamed Ahmed Abdelaziz (91250003) | TBD | Booking, wallet, membership, auth |
| BE-2 | Shehab Akram Noman (91250344) | TBD | Training programs, attendance, ratings, admin, reports |
| DB (all) | Everyone | — | Schema, procedures, seed data, report SQL — see rules below |

## Who owns what (Phase 1 functionality → owner)

### Member (player) — FE-1 + BE-1
| Functionality | Frontend | Backend |
|---|---|---|
| Sign up, log in, log out, change password | FE-1 (shared with FE-2 for auth screens) | BE-1 |
| Search courts by sport, date, time | FE-1 | BE-1 |
| Book a court (final price after discount) | FE-1 | BE-1 |
| Add money to wallet | FE-1 | BE-1 |
| View own bookings | FE-1 | BE-1 |
| Cancel booking (refund = amount paid) | FE-1 | BE-1 |
| Subscribe / renew / cancel membership | FE-1 | BE-1 |
| Browse training programs, enroll | FE-1 | BE-2 |
| View sessions and enrollment history | FE-1 | BE-2 |
| Rate a coach after a program | FE-1 | BE-2 |

### Coach — FE-2 + BE-2
| Functionality | Frontend | Backend |
|---|---|---|
| Sign up, log in, log out, change password | FE-2 | BE-1 (auth) |
| Set own available time slots | FE-2 | BE-2 |
| Create training program | FE-2 | BE-2 |
| View players enrolled in own programs | FE-2 | BE-2 |
| Record attendance / absence | FE-2 | BE-2 |
| Cancel a session (notify players) | FE-2 | BE-2 |
| View ratings, trainee count, earnings | FE-2 | BE-2 |
| Withdraw from wallet | FE-2 | BE-1 (wallet) |

### Admin — FE-2 + BE-2
| Functionality | Frontend | Backend |
|---|---|---|
| Log in, log out, change password | FE-2 | BE-1 |
| Add other admins | FE-2 | BE-2 |
| Activate / deactivate accounts | FE-2 | BE-2 |
| Manage courts and sports | FE-2 | BE-1 |
| Schedule maintenance, block court, list conflicting bookings | FE-2 | BE-1 |
| Manage membership plans | FE-2 | BE-1 |
| Manage coaches (add, edit, suspend) | FE-2 | BE-2 |
| Managerial reports (min/max/avg, revenue, occupancy) | FE-2 | BE-2 |
| Detailed reports (group-by, sort, e.g. revenue per court) | FE-2 | BE-2 |

## Database — everyone
Four people share the DB. Rules:
1. **Schema changes:** one person at a time. Post in the team chat "I'm changing the schema", open a short `db/` branch, get one reviewer.
2. **Each person owns the DB parts for their area** (suggested):
   - BE-1 owns `schema/` for users, courts, bookings, wallet, membership.
   - BE-2 owns `schema/` for training, attendance, ratings, admin tables.
   - FE-1 and FE-2 write the **seed data** for their own screens (members/bookings for FE-1; coaches/programs for FE-2).
   - All four write the **procedures** and **reports** in turn — each person takes at least one complex procedure and one report.
3. **Course minimum checklist** (must be done by the end):
   - [ ] ≥ 5 stored procedures (3 simple, 2 complex)
   - [ ] ≥ 8 managerial reports
   - [ ] ≥ 3 detailed reports
   - [ ] ≥ 20 meaningful rows in each major table
   - [ ] First admin created by seed; admins create admins via app

## Milestones
| Week | Target | Who |
|---|---|---|
| 1 | Stack decided, `docs/DECISIONS.md`, repo set up, names filled in this file | All |
| 1 | Schema v1 merged (users, courts, sports, bookings, wallet, transactions, membership) | BE-1 + DB team |
| 2 | Auth working end to end (sign up / login) | BE-1, FE-1, FE-2 |
| 2 | Core booking flow: search → book → view → cancel | BE-1, FE-1 |
| 3 | Training programs, enrollment, attendance, ratings | BE-2, FE-1, FE-2 |
| 3 | Admin panel + managerial and detailed reports | BE-2, FE-2 |
| 4 | Stored procedures complete, seed data complete, bug fixes | DB team |
| 4 | Demo rehearsal, schema report, workload document | All |

## Weekly rhythm
- **Monday:** 15-min sync. Each person says what they will merge this week and what they are blocked on.
- **Daily:** push small commits; update your branch from `develop` at least every 2 days.
- **Friday:** merge what is ready into `develop`; update the milestone table.

## Course deliverables tracker
- [ ] Project proposal (Analysis)
- [ ] ER diagram report (Design, 15%)
- [ ] Schema report (Design, 5%) — submit with final delivery
- [ ] Final delivery: code, `ID.txt`, workload document, schema report
- [ ] Workload document lists **exactly** what each person implemented

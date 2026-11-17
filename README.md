# ClubHub

A web application to search, book, and manage sports courts.

**Users:** Members (players), Coaches, and Admins.

**Stack:** React (frontend), Node.js with Express.js (backend), SQL Server (database).

**Features:** court search and booking with membership discounts, an internal wallet, training programs with enrollment and attendance, ratings, and admin reports.

## Setup for developers
- Read `AGENTS.md` before writing code.
- Work on a `feature/<area>-<topic>` branch from `develop`. Never commit to `main` or `develop` directly.
- Copy `.env.example` to `.env` and fill in your local values. Never commit `.env`.

## Run locally
The frontend and backend run in separate terminals from the repository root:

1. Start the backend:
   ```sh
   cd backend
   npm install
   npm run dev
   ```
   It listens at `http://localhost:3000`.
2. Start the frontend in another terminal:
   ```sh
   cd frontend
   npm install
   npm run dev
   ```
   Open the local URL printed by Vite (usually `http://localhost:5173`).

The backend currently only starts an empty Express app; no API routes or database connection are set up yet.

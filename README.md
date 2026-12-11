# ClubHub 🏆

A comprehensive web platform for sports clubs to manage court bookings, memberships, coaching programs, tournaments, and digital wallets.

- **University**: Cairo University — Faculty of Engineering (Computer Engineering Department)
- **Course**: Introduction to Database Systems
- **Team**: Team 1 (Omar Moharam Hosny, Ahmed Mohamed AbdElazez, Abdullah Hussein Sayed, Shehab Akram Noaman)
- **Stack**: React (Frontend) + Node.js Express (Backend) + Microsoft SQL Server 2025 (Database)

---

## 📖 Team Development Guide
> 👉 **For all team members:** Please check the full setup and onboarding guide in [TEAM_GUIDE.md](TEAM_GUIDE.md).

---

## ⚡ Quick Start

### 1. Clone & Install Dependencies
```sh
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `backend/.env`:
```sh
cp .env.example backend/.env
```
*(The pre-configured shared cloud database credentials are included in `.env.example`).*

### 3. Apply Database Feature Updates
Run this once to apply booking, teams, tournament, and referee schema and stored procedure updates to the configured SQL Server. This does not seed or reset demo account balances:
```sh
npm run deploy-features
```

### 4. Run Frontend & Backend Together
```sh
npm run dev
```
- **Frontend App**: `http://localhost:5173`
- **Backend API**: `http://localhost:4000`

### 5. Run Automated Auth Tests
```sh
cd backend
npm test
```

---

## 🗄️ Database Information (SQL Server)
The project is connected to a shared cloud Microsoft SQL Server 2025 database so all 4 team members share real-time data:
- **Server:** `db81110.public.databaseasp.net`
- **Port:** `1433`
- **Database:** `db81110`
- **User:** `db81110`
- **Password:** `cT+4Q7t-dP@5`
- **SSMS Access:** Connect using SQL Server Authentication with the credentials above.

---

## 🔑 Pre-Seeded Accounts

| Role | Username / Identifier | Password | Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Head Admin** | `admin@clubhub.com` / `headadmin` | `Admin@2026` | Active | Created via seed script. Can accept coaches & add admins. |
| **Demo Coach** | `coach@clubhub.com` / `coach` | `Coach2026` | Active | Pre-approved tennis coach. |
| **Demo Member** | `alex@clubhub.com` / `alex` | `ClubHub2026` | Active | Pre-funded with \$500 wallet balance. |
| **Pending Coach** | *(Any coach registered via UI)* | *(User password)* | Pending | Awaits admin acceptance before login is permitted. |

# 🏆 ClubHub — Team Onboarding & Development Guide
**Cairo University — Faculty of Engineering — Computer Engineering Department**  
**Course:** Introduction to Database Systems  
**Team 1:** Omar Moharam Hosny, Ahmed Mohamed AbdElazez, Abdullah Hussein Sayed, Shehab Akram Noaman  

---

## ⚡ Quick Start in 3 Steps (دليل التشغيل السريع في 3 خطوات)

You do **NOT** need to install or run Microsoft SQL Server on your laptop! We have configured a shared live cloud database for the entire team.

### Step 1: Install Dependencies
Open your terminal in the project root:
```bash
npm install
```

### Step 2: Configure Environment Variables (.env)
Create a `.env` file inside the `backend/` folder (or copy it from `.env.example`):
```bash
cp .env.example backend/.env
```
Make sure `backend/.env` contains the exact shared team database configuration:

```env
# Shared Cloud Database (Microsoft SQL Server 2025)
DB_HOST=db81110.public.databaseasp.net
DB_PORT=1433
DB_NAME=db81110
DB_USER=db81110
DB_PASSWORD=cT+4Q7t-dP@5

# Backend Server Config
PORT=4000
SESSION_SECRET=clubhub_super_secret_jwt_key_2026
PASSWORD_SALT_ROUNDS=10

# Frontend Config
VITE_API_BASE_URL=http://localhost:4000/api
```

### Step 3: Run the Project
From the repository root, run:
```bash
npm run dev
```
* **Frontend App:** [http://localhost:5173](http://localhost:5173)
* **Backend API:** [http://localhost:4000](http://localhost:4000)
* **API Health Check:** [http://localhost:4000/api/health](http://localhost:4000/api/health)

---

## 🗄️ Shared Cloud Database (بيانات الداتابيز المشتركة للفريق)

All 4 team members are connected to the exact same live SQL Server instance. Any changes, sign-ups, or bookings created from one laptop are immediately visible to everyone!

### Connecting via SSMS (SQL Server Management Studio):
You can inspect tables, stored procedures, and test queries in SSMS:
* **Server name:** `db81110.public.databaseasp.net`
* **Authentication:** SQL Server Authentication
* **Login:** `db81110`
* **Password:** `cT+4Q7t-dP@5`
* **Database:** `db81110`

---

## 🔑 Pre-Seeded Accounts for Testing (الحسابات الجاهزة للتجربة)

| Role | Email / Username | Password | Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Head Admin** | `admin@clubhub.com` (`headadmin`) | `Admin@2026` | Active | Root administrator. Can approve coaches and create other admins. |
| **Demo Coach** | `coach@clubhub.com` (`coach`) | `Coach2026` | Active | Pre-approved tennis coach. |
| **Demo Member** | `alex@clubhub.com` (`alex`) | `ClubHub2026` | Active | Player account pre-funded with \$500 wallet balance. |
| **New Coach** | *(Registered via Sign Up screen)* | *(User password)* | **Pending** | Needs acceptance by an Admin before login is allowed. |

---

## 📋 How Authentication Works (آلية التسجيل والدخول)

1. **Member (Player)**:
   - Signs up via the Sign Up screen.
   - Account is active immediately.
   - Automatically gets an internal wallet balance initialized to \$0.00.
2. **Coach**:
   - Signs up and selects their coaching sport specialization.
   - Account starts in **`pending`** status (`is_accepted = 0`).
   - If the coach attempts to log in before approval, the app alerts them: *"Account pending approval by administrator"*.
   - Once the Head Admin (or any admin) approves the coach, the coach can log in immediately.
3. **Admin**:
   - Hard Course Rule: Admins cannot sign up publicly!
   - Only the **Head Admin** is created via seed.
   - Any further Admin must be created through the app by an existing Admin (`POST /api/admin/create-admin`), which records who hired them (`hired_by_admin_id`).

---

## 🧪 Automated Testing (فحص النظام)

To verify that the database connection, Stored Procedures, and API endpoints are working properly:
```bash
cd backend
npm test
```
This runs 12 automated test cases verifying:
* Healthcheck API
* Member signup & login
* Prevention of duplicate usernames/emails
* Coach signup (pending state)
* Blocking pending coaches from logging in
* Head Admin login
* Admin viewing pending coaches
* Admin accepting a coach
* Coach login after approval
* Admin creating a second Admin
* Second Admin logging in

---

## 📜 Team & Course Rules (قواعد الكورس المهمة)

1. **No Direct SQL in UI or Controllers**:
   - The frontend communicates only with the backend Express API.
   - The backend calls **Stored Procedures** in `database/procedures/` through `src/data/userDao.js`. No raw SQL queries inside route controllers.
2. **Security & Passwords**:
   - Never store plain text passwords. Always use `bcrypt` hashing (salt rounds: 10).
3. **Git Workflow**:
   - Never commit directly to `main` or `develop`.
   - Work on feature branches named `feature/<area>-<topic>` (e.g. `feature/court-booking`, `feature/coach-training`).
   - Never commit `.env` containing sensitive credentials.
4. **No Raw IDs Shown to Users**:
   - Users should see human-readable names (court name, sport name, coach name) in the GUI, not numeric database IDs.

---

## 🛠️ Need Help or Found an Issue?
If you get connection issues:
1. Verify `backend/.env` has the exact credentials listed above.
2. Make sure your internet connection is active (port 1433 outbound open).
3. If internet is down, the backend includes an automatic **Dev Fallback** so you can continue testing UI without interruptions.

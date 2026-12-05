# Phase 2 – Windows Setup, Verification & Troubleshooting Guide

## 1. Software Verification Checklist (Run in PowerShell or CMD)

| Software | Verification Command | Expected Output |
| :--- | :--- | :--- |
| Python (3.10+) | `python --version` | `Python 3.11.x` or newer |
| pip | `pip --version` | `pip 23.x` or newer |
| Node.js (18+/20+) | `node --version` | `v20.x.x` or newer |
| npm | `npm --version` | `10.x.x` or newer |
| Git | `git --version` | `git version 2.x.x` |
| VS Code | `code --version` | Version number & commit hash |
| SQL Server Service | `sc query MSSQLSERVER` (or `MSSQL$SQLEXPRESS`) | `STATE : 4 RUNNING` |
| SQL Server CLI | `sqlcmd -?` | Usage help text (if SQLCMD tools installed) |
| ODBC Driver 17/18 | `odbcad32.exe` (Drivers tab) | `ODBC Driver 17` or `18 for SQL Server` |
| Java / Android Studio | `java -version` | `openjdk version "17.x"` + Android Studio installed |

---

## 2. Create the SQL Server Database (`ResumeAnalyzerDB`)

Open **SQL Server Management Studio (SSMS)**, connect to your SQL Server instance (e.g., `localhost` or `localhost\SQLEXPRESS`), and execute these scripts **in order**:

1. `database/schema/01_create_database.sql`
2. `database/schema/02_create_tables.sql`
3. `database/schema/03_create_indexes.sql`
4. `database/seeds/01_seed_initial_data.sql`

Or via `sqlcmd` (Windows Authentication):
```powershell
sqlcmd -S localhost\SQLEXPRESS -E -i database\schema\01_create_database.sql
sqlcmd -S localhost\SQLEXPRESS -E -i database\schema\02_create_tables.sql
sqlcmd -S localhost\SQLEXPRESS -E -i database\schema\03_create_indexes.sql
sqlcmd -S localhost\SQLEXPRESS -E -i database\seeds\01_seed_initial_data.sql
```

---

## 3. Set Up and Run the Python Flask Backend

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

Edit `backend\.env` with your local SQL Server details (do **not** commit `.env` to Git):
- For **Windows Authentication**:
  - `DB_SERVER=localhost\SQLEXPRESS`
  - `DB_NAME=ResumeAnalyzerDB`
  - `DB_DRIVER=ODBC Driver 17 for SQL Server` (or `ODBC Driver 18 for SQL Server`)
  - `DB_TRUSTED_CONNECTION=yes`
- For **SQL Server Authentication**:
  - `DB_TRUSTED_CONNECTION=no`
  - `DB_USERNAME=your_sql_username`
  - `DB_PASSWORD=your_sql_password`

Start Flask:
```powershell
python run.py
```
Verify health check in browser or PowerShell:
```powershell
Invoke-RestMethod http://127.0.0.1:5000/api/v1/health
```

---

## 4. Set Up and Run the React.js Frontend

Open a **second** PowerShell terminal:
```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. The Home Page automatically checks `GET /api/v1/health` and displays both Flask API and SQL Server status.

---

## 5. Common Windows Troubleshooting

1. **PowerShell execution policy blocks `Activate.ps1`:**
   Run: `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`
2. **`IM002` Data source name not found / ODBC driver error:**
   Install **Microsoft ODBC Driver 17 or 18 for SQL Server** and match `DB_DRIVER` in `backend\.env` to the exact driver name shown in `odbcad32.exe`.
3. **SSL Certificate verify failed on ODBC Driver 18:**
   Ensure `DB_TRUST_SERVER_CERTIFICATE=yes` is set in `backend\.env` for local development.
4. **Cannot connect to `localhost\SQLEXPRESS`:**
   Open **SQL Server Configuration Manager** -> Enable **TCP/IP** under SQL Server Network Configuration -> Restart SQL Server service.
5. **CORS error in browser:**
   Confirm `CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173` is set in `backend\.env`.

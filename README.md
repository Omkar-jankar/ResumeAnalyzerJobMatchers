# Resume Analyzer and Job Matching System

A full-stack **Resume Analyzer and Job Matching System** built with **React.js + Bootstrap 5**, **Python Flask REST API**, **Microsoft SQL Server**, and **Android WebView**, with automated APK builds via **GitHub Actions**.

## Approved Technology Stack
- **Frontend:** HTML5, CSS3, JavaScript, React.js (Vite), Bootstrap 5, Bootstrap Icons, React Router DOM, Axios
- **Backend:** Python 3, Flask, Flask-CORS, Flask-SQLAlchemy, Flask-Migrate, PyJWT, Werkzeug, PyODBC
- **Database:** Microsoft SQL Server (`ResumeAnalyzerDB`)
- **Mobile:** Android Studio, Android WebView (Kotlin)
- **CI/CD:** GitHub & GitHub Actions

## Current Development Status
- **Phase 1:** Project Planning, Requirements & System Architecture – Completed
- **Phase 2:** Environment Setup, Project Structure & SQL Server Database – Completed
- **Phase 3:** Python Flask Backend, REST APIs, Authentication & User Management – Completed
- **Phase 4:** React.js Web Application, Bootstrap UI, User and Admin Dashboards – Completed
- **Phase 5:** Resume Upload, PDF/DOCX Parsing, Analysis, Skills Extraction & Manual Review – Completed
- **Phase 6:** Job Management, Job Matching, Matching Percentage, Skill Gap & Job Recommendations – Completed
- **Phase 7:** Android WebView, GitHub Integration & Automatic APK Build Workflows – Completed

## Quick Start (Windows)
1. **Database:** Execute scripts in `database/schema/`, `database/migrations/` (`002_phase5_resume_extensions.sql`, `003_phase6_job_matching.sql`), and `database/seeds/` (`01_seed_initial_data.sql`, `02_seed_skills_taxonomy.sql`, `03_seed_job_categories_phase6.sql`) against SQL Server (`ResumeAnalyzerDB`).
2. **Backend:**
   ```powershell
   cd backend
   .\venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   copy .env.example .env
   flask --app run seed-roles
   flask --app run create-admin
   python run.py
   ```
3. **Frontend & Android Asset Sync:**
   ```powershell
   cd frontend
   copy .env.example .env
   npm install
   npm run dev
   ```
   To rebuild the React production bundle and sync assets into `app/src/main/assets/webapp/` for Android WebView:
   ```powershell
   npm --prefix frontend run sync-android-preview
   ```
4. Open `http://localhost:5173` in your browser.

## Documentation
- `docs/PHASE_2_WINDOWS_SETUP.md` – Windows installation & SQL Server setup guide
- `docs/api/PHASE_3_API_DOCUMENTATION.md` – Phase 3 REST API documentation
- `docs/api/PHASE_5_API_DOCUMENTATION.md` – Phase 5 Resume Upload, Analysis & Review API documentation
- `docs/api/PHASE_6_API_DOCUMENTATION.md` – Phase 6 Job Management, Matching Engine, Skill Gap & Application API documentation
- `docs/PHASE_7_GITHUB_AND_APK_GUIDE.md` – Android WebView modes, GitHub setup, signing secrets, CI/CD workflows & APK install guide
- `frontend/README.md` – Frontend setup, Vitest tests, and JWT security notes

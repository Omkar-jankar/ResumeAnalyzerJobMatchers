# Frontend – Resume Analyzer and Job Matching System

React.js + Vite + Bootstrap 5 web client integrated with the Phase 3 Python Flask REST API.

## Setup (Windows / Local)
```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```

## Available Scripts
- `npm run dev` – Start Vite development server (`http://localhost:5173`)
- `npm run build` – Build optimized production bundle (`dist/`)
- `npm test` – Run Vitest unit & routing tests

## JWT Token Storage & Security Note
The Phase 3 Flask backend returns a signed JWT access token in the login JSON response (`data.token`).
- When **Remember Me** is checked, the token is stored in `localStorage`.
- When **Remember Me** is unchecked, the token is stored in `sessionStorage`.
- Browser storage (`localStorage` / `sessionStorage`) is accessible to JavaScript on the origin, so production deployments should enforce strict CSP/XSS protections or migrate to `HttpOnly; Secure; SameSite=Lax` cookies in a future hardening pass.
- Frontend route guards (`ProtectedRoute`) improve UX only; all authorization is enforced server-side by Flask (`@jwt_required`, `@role_required`).

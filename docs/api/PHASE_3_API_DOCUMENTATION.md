# Phase 3 – REST API Documentation

Base URL (Local Development): `http://127.0.0.1:5000`
Standard Headers:
- `Content-Type: application/json`
- `Authorization: Bearer <jwt_token>` (for authenticated endpoints)

---

## 1. Health Check

### `GET /api/v1/health`
- **Auth Required:** No
- **Role:** Public
- **Response (`200 OK` / `503 Service Unavailable`):**
```json
{
  "success": true,
  "status": "ok",
  "api": "up",
  "timestamp_utc": "2026-12-04T12:00:00+00:00",
  "database": {
    "connected": true,
    "database": "ResumeAnalyzerDB",
    "table_count": 17,
    "driver": "ODBC Driver 17 for SQL Server",
    "error": null
  }
}
```

---

## 2. Authentication APIs

### `POST /api/v1/auth/register`
- **Auth Required:** No
- **Role:** Public (Always assigns `JobSeeker` role)
- **Request JSON:**
```json
{
  "full_name": "Jane Doe",
  "email": "jane@example.com",
  "mobile_number": "+919876543210",
  "password": "Password@123",
  "confirm_password": "Password@123"
}
```
- **Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Registration successful.",
  "data": {
    "user_id": 2,
    "full_name": "Jane Doe",
    "email": "jane@example.com",
    "role": "JobSeeker",
    "role_id": 2,
    "is_active": true,
    "profile": {
      "profile_id": 2,
      "user_id": 2,
      "mobile_number": "+919876543210",
      "total_experience_years": 0.0
    }
  }
}
```

### `POST /api/v1/auth/login`
- **Auth Required:** No
- **Role:** Public (Admin or JobSeeker)
- **Request JSON:**
```json
{
  "email": "jane@example.com",
  "password": "Password@123"
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "token": "<jwt_access_token>",
    "token_type": "Bearer",
    "user": {
      "user_id": 2,
      "full_name": "Jane Doe",
      "email": "jane@example.com",
      "role": "JobSeeker",
      "is_active": true
    }
  }
}
```
- **Error (`401 Unauthorized`):** Generic `"Invalid email or password."` without revealing email existence.
- **Error (`403 Forbidden`):** `"Your account is inactive. Please contact an administrator."`

### `GET /api/v1/auth/me`
- **Auth Required:** Yes (`Authorization: Bearer <token>`)
- **Role:** `Admin` or `JobSeeker`
- **Response (`200 OK`):** Returns current user and profile JSON.

---

## 3. User Profile APIs

### `GET /api/v1/profile`
- **Auth Required:** Yes
- **Role:** `JobSeeker` or `Admin` (own profile)
- **Response (`200 OK`):** Returns user account and `UserProfile` data.

### `PUT /api/v1/profile`
- **Auth Required:** Yes
- **Role:** `JobSeeker` or `Admin` (own profile)
- **Request JSON:**
```json
{
  "full_name": "Jane Doe",
  "mobile_number": "+919876543210",
  "location": "Pune, India",
  "headline": "Python & SQL Developer",
  "summary": "Backend engineer with Flask and SQL Server experience.",
  "total_experience_years": 2.5,
  "preferred_category_id": 1
}
```
- **Response (`200 OK`):** Updated user + profile object. Attempting to send `role`, `role_id`, or `is_active` returns `403 Forbidden`.

### `GET /api/v1/profile/account`
- **Auth Required:** Yes
- **Role:** `JobSeeker` or `Admin`
- **Response (`200 OK`):** Returns `user_id`, `full_name`, `email`, `role`, `is_active`, `account_status`, `mobile_number`, `last_login_at`, `created_at`.

### `PATCH /api/v1/profile/mobile`
- **Auth Required:** Yes
- **Role:** `JobSeeker` or `Admin`
- **Request JSON:**
```json
{
  "mobile_number": "+919988776655"
}
```

### `PUT /api/v1/profile/password`
- **Auth Required:** Yes
- **Role:** `JobSeeker` or `Admin`
- **Request JSON:**
```json
{
  "current_password": "Password@123",
  "new_password": "NewPassword@456",
  "confirm_password": "NewPassword@456"
}
```

---

## 4. Admin User Management APIs

All endpoints below require `Authorization: Bearer <admin_token>` and **Role = `Admin`** (Job Seekers receive `403 Forbidden`).

### `GET /api/v1/admin/users?page=1&per_page=10&search=&status=all&role=`
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Users retrieved successfully.",
  "data": {
    "users": [],
    "pagination": {
      "page": 1,
      "per_page": 10,
      "total_items": 2,
      "total_pages": 1,
      "has_next": false,
      "has_prev": false
    }
  }
}
```

### `GET /api/v1/admin/users/stats`
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "User statistics retrieved successfully.",
  "data": {
    "total_users": 10,
    "active_users": 9,
    "inactive_users": 1,
    "roles": {
      "Admin": 1,
      "JobSeeker": 9
    }
  }
}
```

### `GET /api/v1/admin/users/{user_id}`
- **Response (`200 OK`):** Full user and profile details (`404` if not found).

### `PATCH /api/v1/admin/users/{user_id}/activate`
- **Response (`200 OK`):** Sets `IsActive = true` and records an `AdminActivityLogs` entry.

### `PATCH /api/v1/admin/users/{user_id}/deactivate`
- **Response (`200 OK`):** Sets `IsActive = false` (blocks self-deactivation) and records an `AdminActivityLogs` entry.

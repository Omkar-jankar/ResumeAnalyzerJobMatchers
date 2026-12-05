# Phase 6 API Documentation – Job Management, Matching Engine, Skill Gap & Applications

All Phase 6 endpoints follow the standardized response envelope established in Phase 3:

```json
{
  "success": true,
  "message": "...",
  "data": {}
}
```

Error format:

```json
{
  "success": false,
  "message": "...",
  "errors": []
}
```

> **Role Authorization:**
> - `/api/v1/admin/*` endpoints require a valid Bearer JWT with role `Admin` (`403 Forbidden` for `JobSeeker`).
> - Matching, skill gap, recommendation, and job application actions (`/api/v1/jobs/{job_id}/match`, `/skill-gap`, `/recommendations`, `/apply`, `/api/v1/applications/*`) require role `JobSeeker`.
> - Job Seekers can view only active, published jobs (`IsActive = true` and `JobStatus = 'Published'`).

---

## 1. Job Categories

### Public / Shared Read
`GET /api/v1/categories?active_only=true`
- Ensures the 10 standard IT job categories (`Software Developer`, `.NET Developer`, `Python Developer`, `Java Developer`, `Full Stack Developer`, `Frontend Developer`, `Backend Developer`, `Data Analyst`, `Database Developer`, `Software Tester`) exist without duplicates.

### Admin Category Management
- `GET /api/v1/admin/categories`
- `POST /api/v1/admin/categories` (`409` on duplicate category name, case-insensitive)
- `PUT /api/v1/admin/categories/{category_id}`

---

## 2. Admin Job Management

- `POST /api/v1/admin/jobs` — Create job with required & preferred skills (`skill_id` or `skill_name`), `work_mode` (`Remote`, `Hybrid`, `On-site`), `employment_type`, `min_salary`, `max_salary`, `min_experience_years`, `max_experience_years`, `required_education`, `application_deadline`, `job_status` (`Draft`, `Published`, `Closed`, `Archived`), `is_active`.
- `GET /api/v1/admin/jobs?page=1&per_page=10&search=&category_id=&status=all&job_status=&work_mode=&employment_type=` — Paginated job list with application counts.
- `GET /api/v1/admin/jobs/{job_id}` — Full job details.
- `PUT /api/v1/admin/jobs/{job_id}` — Update job metadata and skill lists.
- `PATCH /api/v1/admin/jobs/{job_id}/activate` — Marks `IsActive = true` and `JobStatus = 'Published'`.
- `PATCH /api/v1/admin/jobs/{job_id}/deactivate` — Marks `IsActive = false`.
- `DELETE /api/v1/admin/jobs/{job_id}` — Deletes job and cascades match/application records; writes audit entry to `AdminActivityLogs`.

---

## 3. Job Seeker Search & Details

- `GET /api/v1/jobs?page=1&per_page=10&search=&category_id=&location=&experience=&employment_type=&work_mode=&min_salary=&max_salary=`
  - Returns only active, published jobs matching the query filters.
- `GET /api/v1/jobs/{job_id}`
  - Returns `{ job, is_deadline_passed, my_application }` for active, published jobs (`404` if inactive or unpublished).

---

## 4. Explainable Job Matching Engine & Skill Gap Analysis

### Weighted Deterministic Scoring Formula (`backend/app/config.py`)
Configured via `MATCH_WEIGHTS`:
- **Required Skills:** `50%` (`MATCH_WEIGHT_REQUIRED_SKILLS`)
- **Preferred Skills:** `20%` (`MATCH_WEIGHT_PREFERRED_SKILLS`)
- **Experience:** `15%` (`MATCH_WEIGHT_EXPERIENCE`)
- **Education:** `10%` (`MATCH_WEIGHT_EDUCATION`)
- **Additional Info:** `5%` (`MATCH_WEIGHT_ADDITIONAL_INFO`)

Safety rules:
- Compares against the user's reviewed Phase 5 `ResumeAnalysis` (`ExtractedSkills`, `TotalExperienceYears`, `ResumeEducation`, `ResumeProjects`, `ResumeCertifications`).
- Deduplicates resume and job skills via canonical `SkillId` & lowercase name matching.
- Handles jobs with `0` required or preferred skills without division-by-zero errors (`100%` safe satisfaction).
- Evaluates education only when `RequiredEducation` is specified.
- Never penalizes missing optional resume fields as hard mismatches, never invents skills, never uses random values, and includes an explicit disclaimer (`score_breakdown.matching_disclaimer`).

### Endpoints
- `POST /api/v1/jobs/{job_id}/match` (JSON body `{ "resume_id": 1 }` optional; defaults to primary analyzed resume) or `GET /api/v1/jobs/{job_id}/match?resume_id=1`
  - Computes & persists match score in `JobMatches` (`UQ_JobMatches_Resume_Job`) and returns `{ job, resume, match }`.
- `GET /api/v1/jobs/{job_id}/skill-gap?resume_id=1`
  - Returns `{ job, resume, overall_match_percent, score_breakdown, skill_gap }` including `matched_skills`, `missing_required_skills`, `missing_preferred_skills`, `additional_resume_skills`, `experience_gap`, `education_gap`, and `learning_suggestions`.
- `GET /api/v1/jobs/recommendations?resume_id=&page=1&per_page=10&min_score=`
  - Evaluates active published jobs against the selected (or primary) analyzed resume and returns recommendations sorted by `overall_match_percent` descending. Returns `has_resume: false` with guidance if the user has no analyzed resume yet.

---

## 5. Job Applications

### Job Seeker Endpoints
- `POST /api/v1/jobs/{job_id}/apply` — Body: `{ "resume_id": 1, "cover_note": "..." }`
  - Prevents duplicate active applications (`409 Conflict`).
  - Reapplication is permitted if an earlier application was `Withdrawn`.
  - Persists `MatchPercentAtApply` and initial `ApplicationStatusHistory` record.
- `GET /api/v1/applications?page=1&per_page=10&status=` — Lists job seeker's applications with status history.
- `PATCH /api/v1/applications/{application_id}/withdraw` — Withdraws an application in `Applied`, `Under Review`, or `Shortlisted` status and records `ApplicationStatusHistory`.

### Admin Application Management
- `GET /api/v1/admin/applications?page=1&per_page=10&search=&status=&job_id=` — Lists applications with applicant profile details and match scores.
- `GET /api/v1/admin/applications/{application_id}` — Detailed applicant profile, resume analysis summary, live match breakdown, and status history.
- `PATCH /api/v1/admin/applications/{application_id}/status` — Updates status (`Applied`, `Under Review`, `Shortlisted`, `Rejected`, `Selected`) with optional remarks; records `ApplicationStatusHistory` and `AdminActivityLogs`.

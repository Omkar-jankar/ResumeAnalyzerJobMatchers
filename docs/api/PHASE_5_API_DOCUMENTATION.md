# Phase 5 API Documentation – Resume Upload, Parsing, Analysis & Review

All Phase 5 endpoints follow the standardized response envelope established in Phase 3:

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

> **Authorization:** All `/api/v1/resumes/*` and `/api/v1/analysis/history` endpoints require a valid Bearer JWT (`Authorization: Bearer <token>`) with role `JobSeeker` and enforce `Resume.UserId == current_user.UserId` ownership checks. Returning users attempting to access another user's resume receive `403`. `GET /api/v1/skills` is available to any authenticated user.

---

## 1. Upload & Analyze Resume
`POST /api/v1/resumes/upload`

- **Content-Type:** `multipart/form-data`
- **Form Fields:**
  - `file` (required): `.pdf` or `.docx` (max 5 MB; verified by extension, MIME type, binary `%PDF-` / `PK\x03\x04` + `word/document.xml` archive inspection)
  - `is_primary` (optional, default `"true"`)
- **Responses:**
  - `201 Created`: Returns `{ resume, analysis, page_count }`
  - `400 Bad Request` / `413 Payload Too Large`: Validation, corrupted document, empty text, or size limit errors.
  - Note: Scanned/image-only PDFs are stored with `analysis.extraction_status = "Unavailable"` and an explicit message noting OCR is not enabled so the user can enter details manually.

---

## 2. List User Resumes
`GET /api/v1/resumes?page=1&per_page=10`

- **Response (`200 OK`):** `{ resumes: [...], pagination: { page, per_page, total_items, total_pages } }`
- Never exposes internal server `FilePath` or `StoredFileName`.

---

## 3. Get Resume Details & Raw Extracted Text
`GET /api/v1/resumes/{resume_id}?include_raw_text=true`

- **Response (`200 OK`):** `{ resume, analysis }`

---

## 4. Download Original Uploaded Resume
`GET /api/v1/resumes/{resume_id}/download`

- **Response (`200 OK`):** Binary file stream with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.

---

## 5. Set Primary Resume
`PATCH /api/v1/resumes/{resume_id}/primary`

- **Response (`200 OK`):** `{ resume }`

---

## 6. Extract Raw Text Only (Diagnostics)
`POST /api/v1/resumes/{resume_id}/extract-text`

- **Response (`200 OK`):** `{ resume_id, file_type, page_count, extraction_status, extraction_message, raw_text }`

---

## 7. Reprocess Original Uploaded Resume
`POST /api/v1/resumes/{resume_id}/reprocess`

- Re-runs PDF/DOCX extraction, structured section extraction, skills normalization, and completeness scoring from the preserved original file on disk, refreshes `original_extracted`, and records a new `AnalysisHistory` snapshot.
- **Response (`200 OK`):** `{ resume, analysis, page_count }`

---

## 8. Delete Resume
`DELETE /api/v1/resumes/{resume_id}`

- Deletes the DB record (`Resume`, `ResumeAnalysis`, extracted sections, and `AnalysisHistory`) and removes the stored file from disk.
- **Response (`200 OK`):** `{}`

---

## 9. View Resume Analysis
`GET /api/v1/resumes/{resume_id}/analysis`

- **Response (`200 OK`):** `{ resume, analysis }`
- `analysis` contains:
  - `personal_info` (`full_name`, `email`, `mobile_number`, `location`, `linkedin_url`, `github_url`, `portfolio_url`)
  - `resume_score` (`0`–`100` section completeness score)
  - `score_breakdown` (`personal_info`, `education`, `skills`, `experience`, `projects`, `certifications`, `scoring_note`)
  - `suggestions`, `uncertain_fields`, `extraction_status`, `extraction_message`
  - `original_extracted` (preserved automated snapshot)
  - `is_manually_edited`
  - `skills`, `education`, `experience`, `projects`, `certifications`, `raw_text`

---

## 10. Save Corrected Resume Data (Manual Review)
- **Full or partial section update:** `PUT /api/v1/resumes/{resume_id}/analysis`
- **Dedicated section endpoints:**
  - `PUT /api/v1/resumes/{resume_id}/personal-info`
  - `PUT /api/v1/resumes/{resume_id}/education`
  - `PUT /api/v1/resumes/{resume_id}/experience`
  - `PUT /api/v1/resumes/{resume_id}/skills`
  - `PUT /api/v1/resumes/{resume_id}/projects`
  - `PUT /api/v1/resumes/{resume_id}/certifications`
- Updates editable structured fields, sets `is_manually_edited = true`, preserves `original_extracted` and the original uploaded file intact, recalculates `resume_score` and `suggestions`, and inserts a new `AnalysisHistory` snapshot.

---

## 11. Analysis History
- `GET /api/v1/analysis/history?page=1&per_page=10&resume_id={optional}`
- `GET /api/v1/resumes/history?page=1&per_page=10&resume_id={optional}`
- **Response (`200 OK`):** `{ history: [...], pagination: {...} }`

---

## 12. Master Skills Catalog
`GET /api/v1/skills?category=&search=`

- **Response (`200 OK`):** `{ skills: [...], count }`

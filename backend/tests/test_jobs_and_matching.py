import io
import fitz

from app.extensions import db
from app.models.job_application import ApplicationStatusHistory, JobApplication
from app.models.job_category import JobCategory
from tests.conftest import login_admin, register_and_login_seeker


def _upload_custom_resume(
    client,
    token: str,
    filename: str,
    skills_line: str,
    experience_line: str,
    education_line: str = "B.Tech Computer Science | State University | 2016 - 2020",
    projects_line: str = "REST API Platform | Python, Flask, SQL Server",
    certs_line: str = "Microsoft Certified Azure Developer (2024)",
    is_primary: bool = True,
) -> int:
    doc = fitz.open()
    page = doc.new_page()
    lines = [
        "Candidate Name",
        "candidate@example.com | +1 555 222 3333 | Bengaluru, India",
        "",
        "SKILLS",
        skills_line,
        "",
        "EDUCATION",
        education_line,
        "",
        "EXPERIENCE",
        experience_line,
        "",
        "PROJECTS",
        projects_line,
        "",
        "CERTIFICATIONS",
        certs_line,
    ]
    page.insert_text((50, 50), "\n".join(lines), fontsize=10)
    pdf_bytes = doc.tobytes()
    doc.close()

    res = client.post(
        "/api/v1/resumes/upload",
        headers={"Authorization": f"Bearer {token}"},
        data={
            "file": (io.BytesIO(pdf_bytes), filename, "application/pdf"),
            "is_primary": "true" if is_primary else "false",
        },
        content_type="multipart/form-data",
    )
    assert res.status_code == 201
    return res.get_json()["data"]["resume"]["resume_id"]


def _create_admin_job(client, admin_token: str, category_id: int, **overrides) -> dict:
    payload = {
        "title": "Senior Python Developer",
        "company_name": "CloudWorks Pvt Ltd",
        "category_id": category_id,
        "location": "Bengaluru, India",
        "employment_type": "Full-Time",
        "work_mode": "Hybrid",
        "description": "Design and maintain scalable Python Flask REST APIs and SQL Server backends.",
        "required_education": "Bachelor's degree in Computer Science or equivalent",
        "min_experience_years": 2.0,
        "max_experience_years": 6.0,
        "min_salary": 800000,
        "max_salary": 1500000,
        "salary_range": "8 - 15 LPA",
        "application_deadline": "2099-12-31",
        "job_status": "Published",
        "is_active": True,
        "required_skills": [
            {"skill_name": "Python"},
            {"skill_name": "Flask"},
            {"skill_name": "Docker"},
        ],
        "preferred_skills": [
            {"skill_name": "React.js"},
            {"skill_name": "Git"},
        ],
    }
    payload.update(overrides)
    res = client.post(
        "/api/v1/admin/jobs",
        headers={"Authorization": f"Bearer {admin_token}"},
        json=payload,
    )
    assert res.status_code == 201, res.get_json()
    return res.get_json()["data"]["job"]


def test_admin_job_crud_categories_and_role_guards(client, app):
    admin_token = login_admin(client)
    seeker_token, _ = register_and_login_seeker(client, "seeker1@example.com")

    # Fetch seeded categories
    cat_res = client.get("/api/v1/categories")
    assert cat_res.status_code == 200
    categories = cat_res.get_json()["data"]["categories"]
    cat_names = {c["category_name"] for c in categories}
    assert {"Software Developer", "Python Developer", ".NET Developer"}.issubset(cat_names)
    python_cat_id = next(c["category_id"] for c in categories if c["category_name"] == "Python Developer")

    # Duplicate category creation returns 409
    dup_cat = client.post(
        "/api/v1/admin/categories",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"category_name": "python developer"},
    )
    assert dup_cat.status_code == 409

    # Job Seeker is blocked from Admin job/category endpoints
    assert (
        client.post(
            "/api/v1/admin/jobs",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"title": "Hack Job"},
        ).status_code
        == 403
    )

    # Admin creates job
    created = _create_admin_job(client, admin_token, python_cat_id)
    job_id = created["job_id"]
    assert created["work_mode"] == "Hybrid"
    assert len(created["required_skills"]) == 3

    # Admin edits job
    edit_res = client.put(
        f"/api/v1/admin/jobs/{job_id}",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"location": "Remote - India", "work_mode": "Remote"},
    )
    assert edit_res.status_code == 200
    assert edit_res.get_json()["data"]["job"]["work_mode"] == "Remote"

    # Admin deactivates -> hidden from public search & details
    deact_res = client.patch(
        f"/api/v1/admin/jobs/{job_id}/deactivate",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert deact_res.status_code == 200
    assert deact_res.get_json()["data"]["job"]["is_active"] is False

    search_hidden = client.get(
        "/api/v1/jobs", headers={"Authorization": f"Bearer {seeker_token}"}
    )
    assert search_hidden.status_code == 200
    assert search_hidden.get_json()["data"]["pagination"]["total_items"] == 0
    assert (
        client.get(
            f"/api/v1/jobs/{job_id}", headers={"Authorization": f"Bearer {seeker_token}"}
        ).status_code
        == 404
    )

    # Reactivate -> visible in search filters
    act_res = client.patch(
        f"/api/v1/admin/jobs/{job_id}/activate",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert act_res.status_code == 200
    search_visible = client.get(
        f"/api/v1/jobs?search=Python&work_mode=Remote&category_id={python_cat_id}",
        headers={"Authorization": f"Bearer {seeker_token}"},
    )
    assert search_visible.status_code == 200
    assert search_visible.get_json()["data"]["pagination"]["total_items"] == 1

    # Admin deletes job
    del_res = client.delete(
        f"/api/v1/admin/jobs/{job_id}",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert del_res.status_code == 200


def test_deterministic_matching_skill_gap_edge_cases_and_recommendations(client, app):
    admin_token = login_admin(client)
    seeker_token, _ = register_and_login_seeker(client, "matcher@example.com")

    with app.app_context():
        cat_id = JobCategory.query.first().CategoryId

    # Upload 2 distinct resumes for the same user
    backend_resume_id = _upload_custom_resume(
        client,
        seeker_token,
        "backend_cv.pdf",
        skills_line="Python, Flask, Microsoft SQL Server, Git",
        experience_line="Backend Developer | Apex Corp | Jan 2021 - Jan 2024",
        is_primary=True,
    )
    frontend_resume_id = _upload_custom_resume(
        client,
        seeker_token,
        "frontend_cv.pdf",
        skills_line="React.js, JavaScript, Bootstrap, HTML5, CSS3",
        experience_line="UI Intern | Studio Labs | Jan 2024 - Jun 2024",
        is_primary=False,
    )

    # Create 2 active jobs + 1 job with zero required skills
    python_job = _create_admin_job(
        client,
        admin_token,
        cat_id,
        title="Python Flask Engineer",
        required_skills=[{"skill_name": "Python"}, {"skill_name": "Flask"}, {"skill_name": "Docker"}],
        preferred_skills=[{"skill_name": "Git"}],
        min_experience_years=2.0,
    )
    react_job = _create_admin_job(
        client,
        admin_token,
        cat_id,
        title="Frontend React Developer",
        required_skills=[{"skill_name": "React.js"}, {"skill_name": "JavaScript"}],
        preferred_skills=[{"skill_name": "Bootstrap"}],
        min_experience_years=0.0,
    )
    no_req_job = _create_admin_job(
        client,
        admin_token,
        cat_id,
        title="Junior Trainee Engineer",
        required_skills=[],
        preferred_skills=[{"skill_name": "Python"}],
        required_education=None,
        min_experience_years=0.0,
    )

    # Check deterministic matching & skill gap for backend resume on python_job
    match_res = client.post(
        f"/api/v1/jobs/{python_job['job_id']}/match",
        headers={"Authorization": f"Bearer {seeker_token}"},
        json={"resume_id": backend_resume_id},
    )
    assert match_res.status_code == 200
    m = match_res.get_json()["data"]["match"]
    # Matched 2 of 3 required skills (Python, Flask) -> 66.67%, 1 of 1 preferred (Git) -> 100%
    assert round(m["required_skill_match_percent"], 1) == 66.7
    assert m["preferred_skill_match_percent"] == 100.0
    assert m["experience_match_percent"] == 100.0
    assert m["education_match_percent"] == 100.0
    assert "does not guarantee" in (m["score_breakdown"]["matching_disclaimer"] or "").lower()

    # Skill gap lists Docker as missing required, Microsoft SQL Server as additional skill
    gap_res = client.get(
        f"/api/v1/jobs/{python_job['job_id']}/skill-gap?resume_id={backend_resume_id}",
        headers={"Authorization": f"Bearer {seeker_token}"},
    )
    assert gap_res.status_code == 200
    sg = gap_res.get_json()["data"]["skill_gap"]
    assert {s["skill_name"] for s in sg["missing_required_skills"]} == {"Docker"}
    assert "Microsoft SQL Server" in {s["skill_name"] for s in sg["additional_resume_skills"]}

    # Job with zero required skills handles division safely and evaluates education safely when omitted
    zero_req_res = client.post(
        f"/api/v1/jobs/{no_req_job['job_id']}/match",
        headers={"Authorization": f"Bearer {seeker_token}"},
        json={"resume_id": backend_resume_id},
    )
    assert zero_req_res.status_code == 200
    zm = zero_req_res.get_json()["data"]["match"]
    assert zm["required_skill_match_percent"] == 100.0
    assert zm["education_match_percent"] == 100.0

    # Recommendations sorted descending; switching resume flips best fit toward React role
    rec_frontend = client.get(
        f"/api/v1/jobs/recommendations?resume_id={frontend_resume_id}",
        headers={"Authorization": f"Bearer {seeker_token}"},
    )
    assert rec_frontend.status_code == 200
    items = rec_frontend.get_json()["data"]["recommendations"]
    scores = [x["match"]["overall_match_percent"] for x in items]
    assert scores == sorted(scores, reverse=True)
    assert items[0]["job"]["job_id"] == react_job["job_id"]


def test_job_application_duplicate_withdraw_reapply_and_admin_status_audit(client, app):
    admin_token = login_admin(client)
    seeker_token, _ = register_and_login_seeker(client, "applicant@example.com")

    with app.app_context():
        cat_id = JobCategory.query.first().CategoryId

    resume_id = _upload_custom_resume(
        client,
        seeker_token,
        "apply_cv.pdf",
        skills_line="Python, Flask, Docker",
        experience_line="Engineer | DevHub | 2021 - 2024",
    )
    job = _create_admin_job(client, admin_token, cat_id)
    job_id = job["job_id"]

    # First apply succeeds (201)
    apply_res = client.post(
        f"/api/v1/jobs/{job_id}/apply",
        headers={"Authorization": f"Bearer {seeker_token}"},
        json={"resume_id": resume_id, "cover_note": "Excited to contribute to Flask APIs."},
    )
    assert apply_res.status_code == 201
    app_id = apply_res.get_json()["data"]["application"]["application_id"]

    # Duplicate active application is blocked (409)
    dup_res = client.post(
        f"/api/v1/jobs/{job_id}/apply",
        headers={"Authorization": f"Bearer {seeker_token}"},
        json={"resume_id": resume_id},
    )
    assert dup_res.status_code == 409

    # Withdraw application -> succeeds (200)
    w_res = client.patch(
        f"/api/v1/applications/{app_id}/withdraw",
        headers={"Authorization": f"Bearer {seeker_token}"},
        json={"remarks": "Withdrawing to update resume first."},
    )
    assert w_res.status_code == 200
    assert w_res.get_json()["data"]["application"]["status"] == "Withdrawn"

    # Reapply after withdraw -> allowed (201)
    reapply_res = client.post(
        f"/api/v1/jobs/{job_id}/apply",
        headers={"Authorization": f"Bearer {seeker_token}"},
        json={"resume_id": resume_id, "cover_note": "Updated application."},
    )
    assert reapply_res.status_code == 201
    new_app_id = reapply_res.get_json()["data"]["application"]["application_id"]

    # Job seeker cannot use admin status update endpoint
    assert (
        client.patch(
            f"/api/v1/admin/applications/{new_app_id}/status",
            headers={"Authorization": f"Bearer {seeker_token}"},
            json={"status": "Shortlisted"},
        ).status_code
        == 403
    )

    # Admin updates status to Shortlisted -> creates ApplicationStatusHistory entry
    upd_res = client.patch(
        f"/api/v1/admin/applications/{new_app_id}/status",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"status": "Shortlisted", "remarks": "Strong Flask & Docker match."},
    )
    assert upd_res.status_code == 200
    updated_app = upd_res.get_json()["data"]["application"]
    assert updated_app["status"] == "Shortlisted"
    assert updated_app["applicant"]["email"] == "applicant@example.com"

    with app.app_context():
        hist_count = ApplicationStatusHistory.query.filter_by(ApplicationId=new_app_id).count()
        assert hist_count == 2
        assert JobApplication.query.filter_by(JobId=job_id).count() == 2

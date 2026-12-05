import io
import os
import zipfile

import docx
import fitz

from app.models.analysis_history import AnalysisHistory
from app.models.resume import Resume
from tests.conftest import login_admin, register_and_login_seeker


def _build_sample_pdf_bytes() -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    resume_text = "\n".join(
        [
            "Alex Morgan",
            "alex.morgan@example.com | +1 555 234 5678 | Seattle, Washington",
            "https://linkedin.com/in/alexmorgan | https://github.com/alexmorgan",
            "",
            "EDUCATION",
            "B.Sc Computer Science | University of Washington | 2017 - 2021 | GPA: 3.8",
            "",
            "SKILLS",
            "Python, JS, React, Flask, MS SQL, SQL Server, Git, Docker",
            "",
            "EXPERIENCE",
            "Software Engineer | CloudScale Inc | Jan 2022 - Present",
            "- Built Flask REST APIs and React dashboards backed by SQL Server.",
            "",
            "PROJECTS",
            "Resume Analyzer System | Python, Flask, React.js",
            "- Automated PDF/DOCX extraction and skill matching pipeline.",
            "",
            "CERTIFICATIONS",
            "AWS Certified Developer - Amazon Web Services (2023)",
        ]
    )
    page.insert_text((50, 50), resume_text, fontsize=10)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def _build_image_only_pdf_bytes() -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    # Embed a tiny 2x2 PNG image with zero text to simulate a scanned PDF
    png_bytes = (
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x02\x00\x00\x00\x02"
        b"\x08\x02\x00\x00\x00\xfd\xd4\x9as\x00\x00\x00\x14IDATx\x9cc`\xf8\xff"
        b"\xff?\x03\x03\x03\x00\x07\x85\x01\xfd\x85\x91\xf9\xe2\x00\x00\x00\x00IEND\xaeB`\x82"
    )
    page.insert_image(fitz.Rect(20, 20, 120, 120), stream=png_bytes)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def _build_sample_docx_bytes() -> bytes:
    document = docx.Document()
    document.add_paragraph("Priya Sharma")
    document.add_paragraph("priya.sharma@example.com | +91 9876543210 | Bengaluru, India")
    document.add_paragraph("SKILLS")
    table = document.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "Python, Flask, PostgreSQL"
    table.cell(0, 1).text = "React.js, Bootstrap 5, Git"
    document.add_paragraph("EDUCATION")
    document.add_paragraph("B.Tech Information Technology, National Institute of Technology, 2018 - 2022, CGPA: 8.6")
    buf = io.BytesIO()
    document.save(buf)
    return buf.getvalue()


def test_pdf_upload_extraction_skills_dedup_and_scoring(client, app):
    token, user_id = register_and_login_seeker(client, "alex@example.com")
    pdf_bytes = _build_sample_pdf_bytes()

    res = client.post(
        "/api/v1/resumes/upload",
        headers={"Authorization": f"Bearer {token}"},
        data={
            "file": (io.BytesIO(pdf_bytes), "alex_resume.pdf", "application/pdf"),
            "is_primary": "true",
        },
        content_type="multipart/form-data",
    )
    assert res.status_code == 201
    data = res.get_json()["data"]
    resume_data = data["resume"]
    analysis = data["analysis"]

    assert resume_data["file_type"] == "PDF"
    assert resume_data["is_primary"] is True
    assert "file_path" not in resume_data
    assert "stored_file_name" not in resume_data

    assert analysis["extraction_status"] == "Completed"
    assert analysis["personal_info"]["email"] == "alex.morgan@example.com"
    assert "github.com/alexmorgan" in (analysis["personal_info"]["github_url"] or "").lower()

    # Check normalized & deduplicated skills (JS -> JavaScript; MS SQL + SQL Server -> single Microsoft SQL Server)
    skill_names = [s["skill_name"] for s in analysis["skills"]]
    assert "Python" in skill_names
    assert "JavaScript" in skill_names
    assert "Microsoft SQL Server" in skill_names
    assert len(skill_names) == len(set(skill_names))

    assert len(analysis["education"]) >= 1
    assert len(analysis["experience"]) >= 1
    assert len(analysis["projects"]) >= 1
    assert len(analysis["certifications"]) >= 1
    assert analysis["resume_score"] > 50
    assert analysis["original_extracted"] is not None

    with app.app_context():
        assert AnalysisHistory.query.filter_by(UserId=user_id).count() == 1


def test_docx_upload_extracts_paragraphs_and_tables(client):
    token, _ = register_and_login_seeker(client, "priya@example.com")
    docx_bytes = _build_sample_docx_bytes()

    res = client.post(
        "/api/v1/resumes/upload",
        headers={"Authorization": f"Bearer {token}"},
        data={
            "file": (
                io.BytesIO(docx_bytes),
                "priya_cv.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            ),
            "is_primary": "true",
        },
        content_type="multipart/form-data",
    )
    assert res.status_code == 201
    analysis = res.get_json()["data"]["analysis"]
    assert analysis["personal_info"]["email"] == "priya.sharma@example.com"
    skill_names = {s["skill_name"] for s in analysis["skills"]}
    assert {"Python", "Flask", "PostgreSQL", "React.js", "Bootstrap", "Git"}.issubset(
        skill_names
    )


def test_scanned_image_only_pdf_reports_unavailable_without_claiming_ocr(client):
    token, _ = register_and_login_seeker(client, "scanned@example.com")
    pdf_bytes = _build_image_only_pdf_bytes()

    res = client.post(
        "/api/v1/resumes/upload",
        headers={"Authorization": f"Bearer {token}"},
        data={
            "file": (io.BytesIO(pdf_bytes), "scanned.pdf", "application/pdf"),
        },
        content_type="multipart/form-data",
    )
    assert res.status_code == 201
    analysis = res.get_json()["data"]["analysis"]
    assert analysis["extraction_status"] == "Unavailable"
    assert "ocr is not enabled" in (analysis["extraction_message"] or "").lower()


def test_upload_rejects_invalid_spoofed_empty_and_oversized_files(client):
    token, _ = register_and_login_seeker(client, "sec@example.com")

    # 1. Disallowed extension
    res_exe = client.post(
        "/api/v1/resumes/upload",
        headers={"Authorization": f"Bearer {token}"},
        data={"file": (io.BytesIO(b"MZ..."), "payload.exe", "application/octet-stream")},
        content_type="multipart/form-data",
    )
    assert res_exe.status_code == 400

    # 2. Spoofed PDF extension with non-PDF binary bytes
    res_spoof = client.post(
        "/api/v1/resumes/upload",
        headers={"Authorization": f"Bearer {token}"},
        data={"file": (io.BytesIO(b"not a real pdf"), "fake.pdf", "application/pdf")},
        content_type="multipart/form-data",
    )
    assert res_spoof.status_code == 400

    # 3. Empty file
    res_empty = client.post(
        "/api/v1/resumes/upload",
        headers={"Authorization": f"Bearer {token}"},
        data={"file": (io.BytesIO(b""), "empty.pdf", "application/pdf")},
        content_type="multipart/form-data",
    )
    assert res_empty.status_code == 400

    # 4. Corrupted DOCX zip header
    bad_zip = io.BytesIO()
    with zipfile.ZipFile(bad_zip, "w") as zf:
        zf.writestr("hello.txt", "not a docx")
    res_bad_docx = client.post(
        "/api/v1/resumes/upload",
        headers={"Authorization": f"Bearer {token}"},
        data={
            "file": (
                io.BytesIO(bad_zip.getvalue()),
                "bad.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
        content_type="multipart/form-data",
    )
    assert res_bad_docx.status_code == 400

    # 5. Oversized > 5MB
    oversized = b"%PDF-1.4\n" + (b"0" * (5 * 1024 * 1024 + 100))
    res_big = client.post(
        "/api/v1/resumes/upload",
        headers={"Authorization": f"Bearer {token}"},
        data={"file": (io.BytesIO(oversized), "huge.pdf", "application/pdf")},
        content_type="multipart/form-data",
    )
    assert res_big.status_code in (400, 413)


def test_ownership_enforcement_manual_review_reprocess_and_delete(client, app):
    owner_token, owner_id = register_and_login_seeker(client, "owner@example.com")
    other_token, _ = register_and_login_seeker(client, "other@example.com")
    admin_token = login_admin(client)

    pdf_bytes = _build_sample_pdf_bytes()
    upload_res = client.post(
        "/api/v1/resumes/upload",
        headers={"Authorization": f"Bearer {owner_token}"},
        data={"file": (io.BytesIO(pdf_bytes), "owner_cv.pdf", "application/pdf")},
        content_type="multipart/form-data",
    )
    assert upload_res.status_code == 201
    resume_id = upload_res.get_json()["data"]["resume"]["resume_id"]

    # Unauthorized other JobSeeker must receive 403
    for method, url in (
        ("get", f"/api/v1/resumes/{resume_id}"),
        ("get", f"/api/v1/resumes/{resume_id}/download"),
        ("get", f"/api/v1/resumes/{resume_id}/analysis"),
        ("delete", f"/api/v1/resumes/{resume_id}"),
    ):
        resp = getattr(client, method)(
            url, headers={"Authorization": f"Bearer {other_token}"}
        )
        assert resp.status_code == 403

    # Admin cannot use JobSeeker resume endpoints
    admin_resp = client.get(
        f"/api/v1/resumes/{resume_id}",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert admin_resp.status_code == 403

    # Owner can download original file intact
    dl_res = client.get(
        f"/api/v1/resumes/{resume_id}/download",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert dl_res.status_code == 200
    assert dl_res.data.startswith(b"%PDF-")

    # Owner saves manual correction -> preserves original_extracted snapshot & creates new AnalysisHistory
    edit_res = client.put(
        f"/api/v1/resumes/{resume_id}/analysis",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={
            "personal_info": {
                "full_name": "Alex M. Morgan",
                "email": "alex.morgan@example.com",
                "mobile_number": "+15552345678",
                "location": "Austin, TX",
                "linkedin_url": "https://linkedin.com/in/alexmorgan",
            },
            "skills": [
                {"skill_name": "Python"},
                {"skill_name": "GraphQL", "skill_category": "Backend"},
            ],
            "total_experience_years": 4.5,
        },
    )
    assert edit_res.status_code == 200
    edited = edit_res.get_json()["data"]["analysis"]
    assert edited["is_manually_edited"] is True
    assert edited["personal_info"]["full_name"] == "Alex M. Morgan"
    assert edited["total_experience_years"] == 4.5
    assert edited["original_extracted"]["personal_info"]["full_name"] == "Alex Morgan"
    assert {s["skill_name"] for s in edited["skills"]} == {"Python", "GraphQL"}

    # Check history count is now 2
    hist_res = client.get(
        "/api/v1/analysis/history",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert hist_res.status_code == 200
    assert hist_res.get_json()["data"]["pagination"]["total_items"] == 2

    # Check stored file path exists before delete, and is removed after delete
    with app.app_context():
        rec = Resume.query.filter_by(ResumeId=resume_id, UserId=owner_id).first()
        disk_path = rec.FilePath
        assert os.path.isfile(disk_path)

    del_res = client.delete(
        f"/api/v1/resumes/{resume_id}",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert del_res.status_code == 200
    assert not os.path.isfile(disk_path)

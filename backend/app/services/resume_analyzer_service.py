from typing import Any, Dict, List


def analyze_resume_completeness(
    personal_info: Dict[str, Any],
    skills: List[Dict[str, Any]],
    education: List[Dict[str, Any]],
    experience: List[Dict[str, Any]],
    projects: List[Dict[str, Any]],
    certifications: List[Dict[str, Any]],
    total_experience_years: float = 0.0,
) -> Dict[str, Any]:
    """
    Calculate a transparent 0-100 resume section completeness score and generate
    actionable improvement suggestions.

    Formula:
      - Personal & Contact Information: 20 pts
      - Education: 15 pts
      - Technical Skills: 25 pts
      - Work Experience: 20 pts
      - Projects: 12 pts
      - Certifications: 8 pts
    """
    suggestions: List[str] = []

    # 1. Personal Info (20 pts)
    personal_pts = 0
    if personal_info.get("full_name"):
        personal_pts += 5
    else:
        suggestions.append("Add or verify your full name in the Personal Info section.")

    if personal_info.get("email"):
        personal_pts += 5
    else:
        suggestions.append("Add a valid email address so employers can contact you.")

    if personal_info.get("mobile_number"):
        personal_pts += 5
    else:
        suggestions.append("Add a mobile/phone number to your contact details.")

    if (
        personal_info.get("location")
        or personal_info.get("linkedin_url")
        or personal_info.get("github_url")
    ):
        personal_pts += 5
    else:
        suggestions.append(
            "Include your city/location and LinkedIn or GitHub profile URL."
        )

    # 2. Education (15 pts)
    education_pts = 0
    if education:
        education_pts += 10
        has_details = any(
            e.get("institution") and (e.get("end_year") or e.get("grade_or_gpa"))
            for e in education
        )
        if has_details:
            education_pts += 5
        else:
            suggestions.append(
                "Add institution names, passing years, and CGPA/percentage to your education entries."
            )
    else:
        suggestions.append("Add at least one formal education or degree entry.")

    # 3. Technical Skills (25 pts)
    skill_count = len(skills)
    categories = {s.get("skill_category") for s in skills if s.get("skill_category")}
    skills_count_pts = min(17, round((min(skill_count, 8) / 8.0) * 17))
    skills_diversity_pts = min(8, round((min(len(categories), 3) / 3.0) * 8))
    skills_pts = skills_count_pts + skills_diversity_pts

    if skill_count == 0:
        suggestions.append(
            "Add your relevant technical skills (programming languages, frameworks, databases, and tools)."
        )
    elif skill_count < 5:
        suggestions.append(
            "Include additional relevant technical skills across frontend, backend, database, or tools."
        )

    # 4. Work Experience (20 pts)
    experience_pts = 0
    if experience:
        experience_pts += 10
        if any(e.get("description") for e in experience):
            experience_pts += 6
        else:
            suggestions.append(
                "Improve experience entries by adding concrete responsibilities and achievements."
            )
        if total_experience_years > 0 or any(e.get("start_date") for e in experience):
            experience_pts += 4
        else:
            suggestions.append("Specify employment start and end dates for your work roles.")
    else:
        suggestions.append(
            "Add work experience or internship details if available."
        )

    # 5. Projects (12 pts)
    projects_pts = 0
    if projects:
        projects_pts += 6
        if any(p.get("description") or p.get("technologies_used") for p in projects):
            projects_pts += 6
        else:
            suggestions.append(
                "Add project descriptions and technologies used for each project."
            )
    else:
        suggestions.append(
            "Add academic or personal projects with descriptions and technologies used."
        )

    # 6. Certifications (8 pts)
    certifications_pts = 8 if certifications else 0
    if not certifications:
        suggestions.append("Add relevant technical certifications if available.")

    total_score = float(
        personal_pts
        + education_pts
        + skills_pts
        + experience_pts
        + projects_pts
        + certifications_pts
    )

    breakdown = {
        "personal_info": {"earned": personal_pts, "max": 20},
        "education": {"earned": education_pts, "max": 15},
        "skills": {"earned": skills_pts, "max": 25},
        "experience": {"earned": experience_pts, "max": 20},
        "projects": {"earned": projects_pts, "max": 12},
        "certifications": {"earned": certifications_pts, "max": 8},
        "scoring_note": (
            "This score measures resume section completeness only and does not "
            "predict employability or hiring probability."
        ),
    }

    return {
        "resume_score": round(total_score, 2),
        "score_breakdown": breakdown,
        "suggestions": suggestions,
    }

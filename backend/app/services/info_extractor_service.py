import re
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

EMAIL_PATTERN = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_PATTERN = re.compile(
    r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}"
)
LINKEDIN_PATTERN = re.compile(
    r"(?:https?://)?(?:www\.)?linkedin\.com/in/[A-Za-z0-9_-]+/?", re.IGNORECASE
)
GITHUB_PATTERN = re.compile(
    r"(?:https?://)?(?:www\.)?github\.com/[A-Za-z0-9_.-]+/?", re.IGNORECASE
)
URL_PATTERN = re.compile(
    r"(?:https?://)?(?:www\.)?[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?:/[^\s,|;]*)?",
    re.IGNORECASE,
)
YEAR_PATTERN = re.compile(r"\b(19[7-9]\d|20[0-3]\d)\b")
GPA_PATTERN = re.compile(
    r"(?:CGPA|GPA)\s*[:\-]?\s*(\d+(?:\.\d+)?(?:\s*/\s*\d+(?:\.\d+)?)?)|(\d{2,3}(?:\.\d+)?\s*%)",
    re.IGNORECASE,
)

SECTION_HEADERS = {
    "summary": {
        "summary",
        "professional summary",
        "profile",
        "objective",
        "career objective",
        "about me",
    },
    "education": {
        "education",
        "academic background",
        "academic qualification",
        "academic qualifications",
        "educational qualification",
        "qualifications",
    },
    "skills": {
        "skills",
        "technical skills",
        "core competencies",
        "technologies",
        "skill set",
        "key skills",
    },
    "experience": {
        "experience",
        "work experience",
        "professional experience",
        "employment history",
        "work history",
        "internships",
    },
    "projects": {
        "projects",
        "academic projects",
        "key projects",
        "personal projects",
    },
    "certifications": {
        "certifications",
        "certificates",
        "licenses & certifications",
        "courses & certifications",
    },
}

DEGREE_KEYWORDS = (
    "b.tech",
    "b.e",
    "be ",
    "b.sc",
    "bsc",
    "bca",
    "b.com",
    "bachelor",
    "m.tech",
    "m.e",
    "m.sc",
    "msc",
    "mca",
    "mba",
    "master",
    "ph.d",
    "phd",
    "diploma",
    "high school",
    "higher secondary",
)

MONTH_MAP = {
    "jan": 1,
    "january": 1,
    "feb": 2,
    "february": 2,
    "mar": 3,
    "march": 3,
    "apr": 4,
    "april": 4,
    "may": 5,
    "jun": 6,
    "june": 6,
    "jul": 7,
    "july": 7,
    "aug": 8,
    "august": 8,
    "sep": 9,
    "sept": 9,
    "september": 9,
    "oct": 10,
    "october": 10,
    "nov": 11,
    "november": 11,
    "dec": 12,
    "december": 12,
}

DATE_RANGE_PATTERN = re.compile(
    r"((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\b(?:19|20)\d{2}\b)"
    r"\s*(?:-|–|—|to)\s*"
    r"((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\b(?:19|20)\d{2}\b|Present|Current|Till Date)",
    re.IGNORECASE,
)


def _normalize_url(url: str) -> str:
    clean = url.strip().rstrip(".,;)")
    if not clean.lower().startswith(("http://", "https://")):
        return f"https://{clean}"
    return clean


def _detect_section(line: str) -> Optional[str]:
    stripped = re.sub(r"[:\-_|#*•]+", " ", line).strip().lower()
    if len(stripped) > 45:
        return None
    for section_key, aliases in SECTION_HEADERS.items():
        if stripped in aliases:
            return section_key
    return None


def split_sections(raw_text: str) -> Dict[str, List[str]]:
    sections: Dict[str, List[str]] = {
        "header": [],
        "summary": [],
        "education": [],
        "skills": [],
        "experience": [],
        "projects": [],
        "certifications": [],
    }
    current = "header"
    for raw_line in raw_text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        detected = _detect_section(line)
        if detected:
            current = detected
            continue
        sections[current].append(line)
    return sections


def _parse_date_to_months(date_str: str) -> Optional[int]:
    val = date_str.strip().lower().replace(".", "")
    if val in {"present", "current", "till date"}:
        now = datetime.utcnow()
        return now.year * 12 + now.month
    year_match = YEAR_PATTERN.search(val)
    if not year_match:
        return None
    year = int(year_match.group(1))
    month = 1
    for m_name, m_num in MONTH_MAP.items():
        if re.search(rf"\b{m_name}\b", val):
            month = m_num
            break
    return year * 12 + month


def extract_personal_info(
    raw_text: str, header_lines: List[str]
) -> Tuple[Dict[str, Optional[str]], List[str]]:
    uncertain: List[str] = []

    email_match = EMAIL_PATTERN.search(raw_text)
    email = email_match.group(0).lower() if email_match else None
    if not email:
        uncertain.append("email")

    phone = None
    for m in PHONE_PATTERN.finditer(raw_text):
        digits = re.sub(r"\D", "", m.group(0))
        if 10 <= len(digits) <= 15:
            phone = m.group(0).strip()
            break
    if not phone:
        uncertain.append("mobile_number")

    linkedin_match = LINKEDIN_PATTERN.search(raw_text)
    linkedin_url = _normalize_url(linkedin_match.group(0)) if linkedin_match else None

    github_match = GITHUB_PATTERN.search(raw_text)
    github_url = _normalize_url(github_match.group(0)) if github_match else None

    portfolio_url = None
    for url_m in URL_PATTERN.finditer(raw_text):
        candidate = url_m.group(0)
        low = candidate.lower()
        if any(
            skip in low
            for skip in (
                "linkedin.com",
                "github.com",
                "gmail.com",
                "yahoo.com",
                "outlook.com",
                "hotmail.com",
                "@",
            )
        ):
            continue
        if "@" in raw_text[max(0, url_m.start() - 2) : url_m.start()]:
            continue
        if low.startswith(("http://", "https://", "www.")):
            portfolio_url = _normalize_url(candidate)
            break

    full_name = None
    candidate_lines = header_lines[:5] if header_lines else raw_text.splitlines()[:5]
    for line in candidate_lines:
        clean = line.strip()
        if not clean:
            continue
        if EMAIL_PATTERN.search(clean) or "http" in clean.lower() or "linkedin" in clean.lower():
            continue
        if any(ch.isdigit() for ch in clean) and len(re.findall(r"\d", clean)) >= 4:
            continue
        words = [w for w in re.split(r"\s+", clean) if w]
        if 1 <= len(words) <= 5 and all(re.match(r"^[A-Za-z.\-']+$", w) for w in words):
            full_name = clean[:150]
            break

    if not full_name:
        uncertain.append("full_name")

    location = None
    for line in (header_lines[:8] if header_lines else raw_text.splitlines()[:8]):
        loc_label = re.search(r"(?:Location|Address|City)\s*[:\-]\s*(.+)", line, re.IGNORECASE)
        if loc_label:
            location = loc_label.group(1).strip()[:150]
            break
        city_match = re.search(
            r"\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?,\s*[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)\b",
            line,
        )
        if city_match and not EMAIL_PATTERN.search(line):
            location = city_match.group(1).strip()[:150]
            break

    if not location:
        uncertain.append("location")

    return (
        {
            "full_name": full_name,
            "email": email,
            "mobile_number": phone,
            "location": location,
            "linkedin_url": linkedin_url,
            "github_url": github_url,
            "portfolio_url": portfolio_url,
        },
        uncertain,
    )


def extract_education(lines: List[str]) -> List[Dict[str, Any]]:
    entries: List[Dict[str, Any]] = []
    if not lines:
        return entries

    current: Optional[Dict[str, Any]] = None
    for line in lines:
        low = line.lower()
        has_degree = any(kw in low for kw in DEGREE_KEYWORDS)
        years = [int(y) for y in YEAR_PATTERN.findall(line)]
        gpa_match = GPA_PATTERN.search(line)

        if has_degree:
            if current:
                entries.append(current)
            parts = [p.strip() for p in re.split(r"\||–|—|,", line) if p.strip()]
            degree = parts[0][:150] if parts else line[:150]
            institution = None
            field_of_study = None
            for part in parts[1:]:
                p_low = part.lower()
                if any(w in p_low for w in ("university", "college", "institute", "school")):
                    institution = part[:200]
                elif not YEAR_PATTERN.search(part) and not GPA_PATTERN.search(part) and not field_of_study:
                    field_of_study = part[:150]

            current = {
                "degree": degree,
                "field_of_study": field_of_study,
                "institution": institution,
                "start_year": years[0] if len(years) >= 2 else None,
                "end_year": years[-1] if years else None,
                "grade_or_gpa": (
                    (gpa_match.group(1) or gpa_match.group(2)).strip()[:30]
                    if gpa_match
                    else None
                ),
            }
        elif current:
            if not current["institution"] and any(
                w in low for w in ("university", "college", "institute", "school")
            ):
                current["institution"] = re.split(r"\||,", line)[0].strip()[:200]
            if years and not current["end_year"]:
                current["start_year"] = years[0] if len(years) >= 2 else current["start_year"]
                current["end_year"] = years[-1]
            if gpa_match and not current["grade_or_gpa"]:
                current["grade_or_gpa"] = (
                    (gpa_match.group(1) or gpa_match.group(2)).strip()[:30]
                )

    if current:
        entries.append(current)
    return entries


def extract_experience(
    lines: List[str], full_text: str
) -> Tuple[List[Dict[str, Any]], float]:
    entries: List[Dict[str, Any]] = []
    total_months = 0

    if lines:
        current: Optional[Dict[str, Any]] = None
        for line in lines:
            date_match = DATE_RANGE_PATTERN.search(line)
            is_bullet = line.startswith(("•", "-", "*", "▪"))
            if date_match and not is_bullet:
                if current:
                    entries.append(current)
                start_str = date_match.group(1).strip()
                end_str = date_match.group(2).strip()
                s_m = _parse_date_to_months(start_str)
                e_m = _parse_date_to_months(end_str)
                dur = max(1, e_m - s_m) if (s_m and e_m and e_m >= s_m) else None
                if dur:
                    total_months += dur

                header_text = DATE_RANGE_PATTERN.sub("", line).strip(" |-–—,")
                parts = [p.strip() for p in re.split(r"\||@| at | - |,", header_text) if p.strip()]
                job_title = parts[0][:150] if parts else "Role (Review Required)"
                company = parts[1][:150] if len(parts) > 1 else None

                current = {
                    "job_title": job_title,
                    "company_name": company,
                    "start_date": start_str[:50],
                    "end_date": end_str[:50],
                    "duration_months": dur,
                    "description": "",
                }
            elif current:
                cleaned_line = line.lstrip("•-*▪ ").strip()
                if (
                    not current["company_name"]
                    and not is_bullet
                    and len(cleaned_line.split()) <= 6
                ):
                    current["company_name"] = cleaned_line[:150]
                else:
                    current["description"] = (
                        f"{current['description']}\n{cleaned_line}".strip()
                        if current["description"]
                        else cleaned_line
                    )
            else:
                cleaned_line = line.lstrip("•-*▪ ").strip()
                if len(cleaned_line.split()) <= 10 and not is_bullet:
                    parts = [p.strip() for p in re.split(r"\||@| at | - ", cleaned_line) if p.strip()]
                    current = {
                        "job_title": parts[0][:150],
                        "company_name": parts[1][:150] if len(parts) > 1 else None,
                        "start_date": None,
                        "end_date": None,
                        "duration_months": None,
                        "description": "",
                    }

        if current:
            entries.append(current)

    if total_months > 0:
        total_years = round(total_months / 12.0, 1)
    else:
        exp_mention = re.search(
            r"(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience",
            full_text,
            re.IGNORECASE,
        )
        total_years = round(float(exp_mention.group(1)), 1) if exp_mention else 0.0

    return entries, total_years


def extract_projects(lines: List[str]) -> List[Dict[str, Any]]:
    projects: List[Dict[str, Any]] = []
    if not lines:
        return projects

    current: Optional[Dict[str, Any]] = None
    for line in lines:
        is_bullet = line.startswith(("•", "-", "*", "▪"))
        tech_match = re.search(
            r"(?:Technologies|Tech Stack|Tools|Built with)\s*[:\-]\s*(.+)",
            line,
            re.IGNORECASE,
        )
        if tech_match and current:
            current["technologies_used"] = tech_match.group(1).strip()[:500]
            continue

        if not is_bullet and len(line) <= 120:
            if current:
                projects.append(current)
            name_part = line
            tech_part = None
            if "|" in line:
                pieces = [p.strip() for p in line.split("|", 1)]
                name_part = pieces[0]
                tech_part = pieces[1][:500] if len(pieces) > 1 else None
            current = {
                "project_name": name_part.strip()[:200],
                "description": "",
                "technologies_used": tech_part,
            }
        elif current:
            cleaned = line.lstrip("•-*▪ ").strip()
            current["description"] = (
                f"{current['description']} {cleaned}".strip()
                if current["description"]
                else cleaned
            )

    if current:
        projects.append(current)
    return projects


def extract_certifications(lines: List[str]) -> List[Dict[str, Any]]:
    certs: List[Dict[str, Any]] = []
    for line in lines:
        cleaned = line.lstrip("•-*▪ ").strip()
        if not cleaned or len(cleaned) < 3:
            continue
        year_match = YEAR_PATTERN.search(cleaned)
        completion_year = int(year_match.group(1)) if year_match else None
        without_year = YEAR_PATTERN.sub("", cleaned).strip(" ()-–|")

        issuer = None
        name = without_year
        if " - " in without_year:
            parts = [p.strip() for p in without_year.split(" - ", 1)]
            name, issuer = parts[0], parts[1]
        elif " by " in without_year.lower():
            idx = without_year.lower().index(" by ")
            name = without_year[:idx].strip()
            issuer = without_year[idx + 4 :].strip()
        elif "|" in without_year:
            parts = [p.strip() for p in without_year.split("|", 1)]
            name, issuer = parts[0], parts[1]

        certs.append(
            {
                "certification_name": name[:200],
                "issuing_organization": issuer[:200] if issuer else None,
                "completion_year": completion_year,
            }
        )
    return certs


def extract_structured_resume_info(raw_text: str) -> Dict[str, Any]:
    """Extract structured candidate sections from resume text without inventing missing fields."""
    if not raw_text or not raw_text.strip():
        return {
            "personal_info": {
                "full_name": None,
                "email": None,
                "mobile_number": None,
                "location": None,
                "linkedin_url": None,
                "github_url": None,
                "portfolio_url": None,
            },
            "education": [],
            "experience": [],
            "projects": [],
            "certifications": [],
            "total_experience_years": 0.0,
            "uncertain_fields": ["full_name", "email", "mobile_number", "location"],
            "sections": {},
        }

    sections = split_sections(raw_text)
    personal_info, uncertain_fields = extract_personal_info(
        raw_text, sections.get("header", [])
    )
    education = extract_education(sections.get("education", []))
    experience, total_experience_years = extract_experience(
        sections.get("experience", []), raw_text
    )
    projects = extract_projects(sections.get("projects", []))
    certifications = extract_certifications(sections.get("certifications", []))

    if not education:
        uncertain_fields.append("education")
    if not experience:
        uncertain_fields.append("experience")

    return {
        "personal_info": personal_info,
        "education": education,
        "experience": experience,
        "projects": projects,
        "certifications": certifications,
        "total_experience_years": total_experience_years,
        "uncertain_fields": sorted(set(uncertain_fields)),
        "sections": sections,
    }

import re
from typing import Any, Dict, List, Tuple

from sqlalchemy import func

from app.extensions import db
from app.models.skill import Skill

DEFAULT_TAXONOMY: List[Tuple[str, str, str]] = [
    ("Python", "Programming Language", "py,python3"),
    ("JavaScript", "Programming Language", "js,ecmascript"),
    ("TypeScript", "Programming Language", "ts"),
    ("Java", "Programming Language", "jdk,core java"),
    ("Kotlin", "Programming Language", "kt"),
    ("C#", "Programming Language", "csharp,c sharp"),
    ("C++", "Programming Language", "cpp"),
    ("Go", "Programming Language", "golang"),
    ("PHP", "Programming Language", "php8"),
    ("HTML5", "Frontend", "html"),
    ("CSS3", "Frontend", "css"),
    ("React.js", "Framework", "react,reactjs"),
    ("Bootstrap", "Framework", "bootstrap 5,bootstrap5"),
    ("Tailwind CSS", "Frontend", "tailwind,tailwindcss"),
    ("Angular", "Frontend", "angularjs"),
    ("Vue.js", "Frontend", "vue,vuejs"),
    ("Next.js", "Frontend", "nextjs"),
    ("Flask", "Framework", "python flask"),
    ("Django", "Backend", "python django"),
    ("FastAPI", "Backend", "fast api"),
    ("Node.js", "Backend", "nodejs,node"),
    ("Express.js", "Backend", "express,expressjs"),
    ("Spring Boot", "Framework", "springboot"),
    ("ASP.NET Core MVC", "Framework", "asp.net core,aspnet core,asp.net mvc"),
    (".NET", "Framework", "dotnet,.net core"),
    ("SQLAlchemy", "Framework", "flask-sqlalchemy"),
    ("SQL", "Database", "t-sql,tsql,structured query language"),
    ("Microsoft SQL Server", "Database", "mssql,sql server,ms sql,ssms"),
    ("PostgreSQL", "Database", "postgres,psql"),
    ("MySQL", "Database", "mysql8"),
    ("MongoDB", "Database", "mongo"),
    ("SQLite", "Database", "sqlite3"),
    ("Redis", "Database", "redis cache"),
    ("REST API", "Backend", "restful api,rest apis,web api"),
    ("AWS", "Cloud", "amazon web services"),
    ("Microsoft Azure", "Cloud", "azure,azure sql"),
    ("Google Cloud Platform", "Cloud", "gcp,google cloud"),
    ("Docker", "DevOps", "dockerfile,docker compose"),
    ("Kubernetes", "DevOps", "k8s"),
    ("Linux", "DevOps", "ubuntu,bash"),
    ("CI/CD", "DevOps", "continuous integration,continuous deployment"),
    ("Git", "Tool", "github,git cli"),
    ("GitHub Actions", "Tool", "github ci"),
    ("Postman", "Tool", "postman api"),
    ("VS Code", "Tool", "visual studio code"),
    ("Android Studio", "Tool", "gradle"),
    ("Android WebView", "Technical", "webview"),
]


def _build_term_regex(term: str) -> re.Pattern:
    escaped = re.escape(term.strip())
    return re.compile(rf"(?<![A-Za-z0-9_+#]){escaped}(?![A-Za-z0-9_+#])", re.IGNORECASE)


def ensure_skills_catalog_loaded() -> List[Skill]:
    """Load active Skill rows from DB; seed baseline taxonomy if table is empty."""
    skills = Skill.query.filter(Skill.IsActive.is_(True)).all()
    if skills:
        return skills

    for skill_name, category, aliases in DEFAULT_TAXONOMY:
        existing = Skill.query.filter(
            func.lower(Skill.SkillName) == skill_name.lower()
        ).first()
        if not existing:
            db.session.add(
                Skill(
                    SkillName=skill_name,
                    SkillCategory=category,
                    Aliases=aliases,
                    IsActive=True,
                )
            )
    db.session.flush()
    return Skill.query.filter(Skill.IsActive.is_(True)).all()


def extract_skills_from_text(
    raw_text: str,
    skills_section_lines: List[str] = None,
) -> List[Dict[str, Any]]:
    """
    Match resume text against canonical Skills & Aliases without inventing skills
    or creating duplicate extracted skill records.
    """
    if not raw_text or not raw_text.strip():
        return []

    skills_section_text = "\n".join(skills_section_lines or [])
    catalog = ensure_skills_catalog_loaded()

    matched_by_skill_id: Dict[int, Dict[str, Any]] = {}
    for skill in catalog:
        terms = [skill.SkillName]
        if skill.Aliases:
            terms.extend(a.strip() for a in skill.Aliases.split(",") if a.strip())

        matched_in_skills_section = False
        matched_in_full_text = False

        for term in terms:
            pattern = _build_term_regex(term)
            if skills_section_text and pattern.search(skills_section_text):
                matched_in_skills_section = True
                matched_in_full_text = True
                break
            if pattern.search(raw_text):
                matched_in_full_text = True

        if matched_in_full_text and skill.SkillId not in matched_by_skill_id:
            matched_by_skill_id[skill.SkillId] = {
                "skill_id": skill.SkillId,
                "skill_name": skill.SkillName,
                "skill_category": skill.SkillCategory,
                "source_section": (
                    "Skills Section" if matched_in_skills_section else "Full Resume"
                ),
                "is_manual_entry": False,
            }

    return sorted(
        matched_by_skill_id.values(),
        key=lambda item: (item["skill_category"] or "", item["skill_name"] or ""),
    )

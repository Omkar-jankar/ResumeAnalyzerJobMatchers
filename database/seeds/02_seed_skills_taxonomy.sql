-- ============================================================================
-- Phase 5 Seed Data: Expanded Master Skills & Aliases Taxonomy
-- Run after 002_phase5_resume_extensions.sql (Idempotent)
-- ============================================================================

USE [ResumeAnalyzerDB];
GO

INSERT INTO dbo.Skills (SkillName, SkillCategory, Aliases)
SELECT v.SkillName, v.SkillCategory, v.Aliases
FROM (VALUES
    -- Programming Languages
    (N'TypeScript', N'Programming Language', N'ts'),
    (N'C#', N'Programming Language', N'csharp,c sharp'),
    (N'C++', N'Programming Language', N'cpp'),
    (N'Go', N'Programming Language', N'golang'),
    (N'PHP', N'Programming Language', N'php8'),

    -- Frontend
    (N'HTML5', N'Frontend', N'html'),
    (N'CSS3', N'Frontend', N'css'),
    (N'Tailwind CSS', N'Frontend', N'tailwind,tailwindcss'),
    (N'Angular', N'Frontend', N'angularjs'),
    (N'Vue.js', N'Frontend', N'vue,vuejs'),
    (N'Next.js', N'Frontend', N'nextjs'),

    -- Backend & Frameworks
    (N'Django', N'Backend', N'python django'),
    (N'FastAPI', N'Backend', N'fast api'),
    (N'Node.js', N'Backend', N'nodejs,node'),
    (N'Express.js', N'Backend', N'express,expressjs'),
    (N'Spring Boot', N'Framework', N'springboot'),
    (N'ASP.NET Core MVC', N'Framework', N'asp.net core,aspnet core,asp.net mvc'),
    (N'.NET', N'Framework', N'dotnet,.net core'),
    (N'SQLAlchemy', N'Framework', N'flask-sqlalchemy'),

    -- Databases
    (N'PostgreSQL', N'Database', N'postgres,psql'),
    (N'MySQL', N'Database', N'mysql8'),
    (N'MongoDB', N'Database', N'mongo'),
    (N'SQLite', N'Database', N'sqlite3'),
    (N'Redis', N'Database', N'redis cache'),

    -- Cloud & DevOps
    (N'AWS', N'Cloud', N'amazon web services'),
    (N'Microsoft Azure', N'Cloud', N'azure,azure sql'),
    (N'Google Cloud Platform', N'Cloud', N'gcp,google cloud'),
    (N'Docker', N'DevOps', N'dockerfile,docker compose'),
    (N'Kubernetes', N'DevOps', N'k8s'),
    (N'Linux', N'DevOps', N'ubuntu,bash'),
    (N'CI/CD', N'DevOps', N'continuous integration,continuous deployment'),

    -- Tools
    (N'Postman', N'Tool', N'postman api'),
    (N'VS Code', N'Tool', N'visual studio code'),
    (N'Android Studio', N'Tool', N'gradle'),
    (N'Jira', N'Tool', N'atlassian jira')
) AS v(SkillName, SkillCategory, Aliases)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.Skills s WHERE s.SkillName = v.SkillName
);
GO

PRINT 'Expanded Phase 5 skills taxonomy applied successfully.';
GO

-- ============================================================================
-- Phase 2: Initial Reference Seed Data (Roles, Categories, Starter Skills)
-- Safe and idempotent: checks existence before inserting.
-- ============================================================================

USE [ResumeAnalyzerDB];
GO

-- 1. Seed Roles
IF NOT EXISTS (SELECT 1 FROM dbo.Roles WHERE RoleName = N'Admin')
    INSERT INTO dbo.Roles (RoleName, Description)
    VALUES (N'Admin', N'System administrator with full management access');

IF NOT EXISTS (SELECT 1 FROM dbo.Roles WHERE RoleName = N'JobSeeker')
    INSERT INTO dbo.Roles (RoleName, Description)
    VALUES (N'JobSeeker', N'Candidate uploading resumes, checking matches, and applying for jobs');
GO

-- 2. Seed Default Job Categories
INSERT INTO dbo.JobCategories (CategoryName, Description)
SELECT v.CategoryName, v.Description
FROM (VALUES
    (N'Software Engineering', N'Backend, frontend, full-stack, and mobile software roles'),
    (N'Data & Analytics', N'Data analysts, BI engineers, and SQL specialists'),
    (N'Cloud & DevOps', N'Cloud infrastructure, CI/CD, and site reliability engineering'),
    (N'Quality Assurance', N'Manual testing, test automation, and QA engineering'),
    (N'UI/UX & Product', N'Product design, user experience, and business analysis')
) AS v(CategoryName, Description)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.JobCategories jc WHERE jc.CategoryName = v.CategoryName
);
GO

-- 3. Seed Starter Skills Taxonomy
INSERT INTO dbo.Skills (SkillName, SkillCategory, Aliases)
SELECT v.SkillName, v.SkillCategory, v.Aliases
FROM (VALUES
    (N'Python', N'Programming Language', N'py,python3'),
    (N'JavaScript', N'Programming Language', N'js,ecmascript'),
    (N'Java', N'Programming Language', N'jdk,core java'),
    (N'Kotlin', N'Programming Language', N'kt'),
    (N'SQL', N'Database', N't-sql,tsql,structured query language'),
    (N'Microsoft SQL Server', N'Database', N'mssql,sql server,ssms'),
    (N'Flask', N'Framework', N'python flask'),
    (N'React.js', N'Framework', N'react,reactjs'),
    (N'Bootstrap', N'Framework', N'bootstrap 5,bootstrap5'),
    (N'HTML5', N'Technical', N'html'),
    (N'CSS3', N'Technical', N'css'),
    (N'REST API', N'Technical', N'restful api,rest apis,web api'),
    (N'Git', N'Tool', N'github,git cli'),
    (N'GitHub Actions', N'Tool', N'ci/cd,github ci'),
    (N'Android WebView', N'Technical', N'android,webview')
) AS v(SkillName, SkillCategory, Aliases)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.Skills s WHERE s.SkillName = v.SkillName
);
GO

PRINT 'Initial seed data applied successfully.';
GO

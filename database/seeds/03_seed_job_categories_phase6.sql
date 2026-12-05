-- ============================================================================
-- Phase 6 Seed: Standard Job Categories
-- Safe and idempotent: checks CategoryName before inserting.
-- ============================================================================

USE [ResumeAnalyzerDB];
GO

INSERT INTO dbo.JobCategories (CategoryName, Description, IsActive)
SELECT v.CategoryName, v.Description, 1
FROM (VALUES
    (N'Software Developer', N'General software engineering and application development roles'),
    (N'.NET Developer', N'C#, ASP.NET Core, .NET Framework, and Microsoft stack roles'),
    (N'Python Developer', N'Python, Flask, Django, FastAPI, and automation engineering roles'),
    (N'Java Developer', N'Java, Spring Boot, Hibernate, and enterprise backend roles'),
    (N'Full Stack Developer', N'End-to-end frontend, backend API, and database engineering roles'),
    (N'Frontend Developer', N'React.js, JavaScript, TypeScript, HTML5, CSS3, and UI roles'),
    (N'Backend Developer', N'Server-side REST API, microservices, and database architecture roles'),
    (N'Data Analyst', N'SQL analytics, BI reporting, data visualization, and Python analysis'),
    (N'Database Developer', N'SQL Server, T-SQL, PostgreSQL, schema design, and query optimization'),
    (N'Software Tester', N'Manual QA, test automation, API testing, and quality assurance roles')
) AS v(CategoryName, Description)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.JobCategories jc WHERE LOWER(jc.CategoryName) = LOWER(v.CategoryName)
);
GO

PRINT 'Phase 6 job categories seed applied successfully.';
GO

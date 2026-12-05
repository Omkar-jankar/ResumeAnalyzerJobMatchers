-- ============================================================================
-- Phase 5 Migration: Resume Extraction Extensions, Projects & Certifications
-- Target Database: ResumeAnalyzerDB (Additive & Idempotent - No Data Loss)
-- ============================================================================

USE [ResumeAnalyzerDB];
GO

-- 1. Extend dbo.ResumeAnalysis with structured personal links & review metadata
IF COL_LENGTH(N'dbo.ResumeAnalysis', N'ExtractedLocation') IS NULL
    ALTER TABLE dbo.ResumeAnalysis ADD ExtractedLocation NVARCHAR(150) NULL;
GO

IF COL_LENGTH(N'dbo.ResumeAnalysis', N'LinkedInUrl') IS NULL
    ALTER TABLE dbo.ResumeAnalysis ADD LinkedInUrl NVARCHAR(300) NULL;
GO

IF COL_LENGTH(N'dbo.ResumeAnalysis', N'GitHubUrl') IS NULL
    ALTER TABLE dbo.ResumeAnalysis ADD GitHubUrl NVARCHAR(300) NULL;
GO

IF COL_LENGTH(N'dbo.ResumeAnalysis', N'PortfolioUrl') IS NULL
    ALTER TABLE dbo.ResumeAnalysis ADD PortfolioUrl NVARCHAR(300) NULL;
GO

IF COL_LENGTH(N'dbo.ResumeAnalysis', N'OriginalExtractedJson') IS NULL
    ALTER TABLE dbo.ResumeAnalysis ADD OriginalExtractedJson NVARCHAR(MAX) NULL;
GO

IF COL_LENGTH(N'dbo.ResumeAnalysis', N'UncertainFieldsJson') IS NULL
    ALTER TABLE dbo.ResumeAnalysis ADD UncertainFieldsJson NVARCHAR(MAX) NULL;
GO

IF COL_LENGTH(N'dbo.ResumeAnalysis', N'SuggestionsJson') IS NULL
    ALTER TABLE dbo.ResumeAnalysis ADD SuggestionsJson NVARCHAR(MAX) NULL;
GO

IF COL_LENGTH(N'dbo.ResumeAnalysis', N'ExtractionStatus') IS NULL
    ALTER TABLE dbo.ResumeAnalysis ADD ExtractionStatus NVARCHAR(30) NOT NULL
        CONSTRAINT DF_ResumeAnalysis_ExtractionStatus DEFAULT (N'Completed');
GO

IF COL_LENGTH(N'dbo.ResumeAnalysis', N'ExtractionMessage') IS NULL
    ALTER TABLE dbo.ResumeAnalysis ADD ExtractionMessage NVARCHAR(500) NULL;
GO

-- 2. Expand dbo.Skills category check constraint to support Frontend, Backend, Cloud, DevOps
IF OBJECT_ID(N'dbo.CK_Skills_Category', N'C') IS NOT NULL
    ALTER TABLE dbo.Skills DROP CONSTRAINT CK_Skills_Category;
GO

ALTER TABLE dbo.Skills
ADD CONSTRAINT CK_Skills_Category CHECK (
    SkillCategory IN (
        N'Programming Language',
        N'Frontend',
        N'Backend',
        N'Framework',
        N'Database',
        N'Cloud',
        N'DevOps',
        N'Tool',
        N'Technical',
        N'Soft Skill'
    )
);
GO

-- 3. Create dbo.ResumeProjects
IF OBJECT_ID(N'dbo.ResumeProjects', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ResumeProjects (
        ProjectId        INT IDENTITY(1,1) NOT NULL,
        AnalysisId       INT               NOT NULL,
        ProjectName      NVARCHAR(200)     NOT NULL,
        Description      NVARCHAR(MAX)     NULL,
        TechnologiesUsed NVARCHAR(500)     NULL,
        IsManualEntry    BIT               NOT NULL CONSTRAINT DF_ResumeProjects_Manual DEFAULT (0),
        CONSTRAINT PK_ResumeProjects PRIMARY KEY CLUSTERED (ProjectId),
        CONSTRAINT FK_ResumeProjects_ResumeAnalysis FOREIGN KEY (AnalysisId)
            REFERENCES dbo.ResumeAnalysis(AnalysisId) ON DELETE CASCADE
    );
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_ResumeProjects_AnalysisId'
      AND object_id = OBJECT_ID(N'dbo.ResumeProjects')
)
    CREATE NONCLUSTERED INDEX IX_ResumeProjects_AnalysisId
        ON dbo.ResumeProjects (AnalysisId);
GO

-- 4. Create dbo.ResumeCertifications
IF OBJECT_ID(N'dbo.ResumeCertifications', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ResumeCertifications (
        CertificationId     INT IDENTITY(1,1) NOT NULL,
        AnalysisId          INT               NOT NULL,
        CertificationName   NVARCHAR(200)     NOT NULL,
        IssuingOrganization NVARCHAR(200)     NULL,
        CompletionYear      INT               NULL,
        IsManualEntry       BIT               NOT NULL CONSTRAINT DF_ResumeCertifications_Manual DEFAULT (0),
        CONSTRAINT PK_ResumeCertifications PRIMARY KEY CLUSTERED (CertificationId),
        CONSTRAINT FK_ResumeCertifications_ResumeAnalysis FOREIGN KEY (AnalysisId)
            REFERENCES dbo.ResumeAnalysis(AnalysisId) ON DELETE CASCADE
    );
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_ResumeCertifications_AnalysisId'
      AND object_id = OBJECT_ID(N'dbo.ResumeCertifications')
)
    CREATE NONCLUSTERED INDEX IX_ResumeCertifications_AnalysisId
        ON dbo.ResumeCertifications (AnalysisId);
GO

PRINT 'Phase 5 migration applied successfully.';
GO

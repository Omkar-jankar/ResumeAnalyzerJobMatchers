-- ============================================================================
-- Phase 6 Migration: Job Management, Matching Breakdown, Applications & History
-- Idempotent migration for ResumeAnalyzerDB (preserves all Phase 1-5 data)
-- ============================================================================

USE [ResumeAnalyzerDB];
GO

-- 1. Extend dbo.Jobs with WorkMode, MinSalary, MaxSalary, ApplicationDeadline, JobStatus
IF COL_LENGTH(N'dbo.Jobs', N'WorkMode') IS NULL
    ALTER TABLE dbo.Jobs ADD WorkMode NVARCHAR(30) NOT NULL CONSTRAINT DF_Jobs_WorkMode DEFAULT (N'On-site');
GO

IF COL_LENGTH(N'dbo.Jobs', N'MinSalary') IS NULL
    ALTER TABLE dbo.Jobs ADD MinSalary DECIMAL(12,2) NULL;
GO

IF COL_LENGTH(N'dbo.Jobs', N'MaxSalary') IS NULL
    ALTER TABLE dbo.Jobs ADD MaxSalary DECIMAL(12,2) NULL;
GO

IF COL_LENGTH(N'dbo.Jobs', N'ApplicationDeadline') IS NULL
    ALTER TABLE dbo.Jobs ADD ApplicationDeadline DATE NULL;
GO

IF COL_LENGTH(N'dbo.Jobs', N'JobStatus') IS NULL
    ALTER TABLE dbo.Jobs ADD JobStatus NVARCHAR(30) NOT NULL CONSTRAINT DF_Jobs_JobStatus DEFAULT (N'Published');
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_Jobs_WorkMode' AND parent_object_id = OBJECT_ID(N'dbo.Jobs'))
    ALTER TABLE dbo.Jobs ADD CONSTRAINT CK_Jobs_WorkMode CHECK (WorkMode IN (N'Remote', N'Hybrid', N'On-site'));
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_Jobs_JobStatus' AND parent_object_id = OBJECT_ID(N'dbo.Jobs'))
    ALTER TABLE dbo.Jobs ADD CONSTRAINT CK_Jobs_JobStatus CHECK (JobStatus IN (N'Draft', N'Published', N'Closed', N'Archived'));
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_Jobs_SalaryRange' AND parent_object_id = OBJECT_ID(N'dbo.Jobs'))
    ALTER TABLE dbo.Jobs ADD CONSTRAINT CK_Jobs_SalaryRange CHECK (
        (MinSalary IS NULL OR MinSalary >= 0)
        AND (MaxSalary IS NULL OR MaxSalary >= 0)
        AND (MinSalary IS NULL OR MaxSalary IS NULL OR MaxSalary >= MinSalary)
    );
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Jobs_Status_WorkMode' AND object_id = OBJECT_ID(N'dbo.Jobs'))
    CREATE NONCLUSTERED INDEX IX_Jobs_Status_WorkMode ON dbo.Jobs (IsActive, JobStatus, WorkMode, EmploymentType);
GO

-- 2. Extend dbo.JobMatches with Phase 6 weighted breakdown & skill-gap columns
IF COL_LENGTH(N'dbo.JobMatches', N'RequiredSkillMatchPercent') IS NULL
    ALTER TABLE dbo.JobMatches ADD RequiredSkillMatchPercent DECIMAL(5,2) NOT NULL CONSTRAINT DF_JobMatches_ReqSkill DEFAULT (0);
GO

IF COL_LENGTH(N'dbo.JobMatches', N'PreferredSkillMatchPercent') IS NULL
    ALTER TABLE dbo.JobMatches ADD PreferredSkillMatchPercent DECIMAL(5,2) NOT NULL CONSTRAINT DF_JobMatches_PrefSkill DEFAULT (0);
GO

IF COL_LENGTH(N'dbo.JobMatches', N'AdditionalInfoMatchPercent') IS NULL
    ALTER TABLE dbo.JobMatches ADD AdditionalInfoMatchPercent DECIMAL(5,2) NOT NULL CONSTRAINT DF_JobMatches_AddInfo DEFAULT (0);
GO

IF COL_LENGTH(N'dbo.JobMatches', N'ScoreBreakdownJson') IS NULL
    ALTER TABLE dbo.JobMatches ADD ScoreBreakdownJson NVARCHAR(MAX) NULL;
GO

IF COL_LENGTH(N'dbo.JobMatches', N'SkillGapJson') IS NULL
    ALTER TABLE dbo.JobMatches ADD SkillGapJson NVARCHAR(MAX) NULL;
GO

-- 3. Update dbo.JobApplications status constraint & reapplication-safe unique index
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_JobApplications_Status' AND parent_object_id = OBJECT_ID(N'dbo.JobApplications'))
    ALTER TABLE dbo.JobApplications DROP CONSTRAINT CK_JobApplications_Status;
GO

ALTER TABLE dbo.JobApplications
ADD CONSTRAINT CK_JobApplications_Status CHECK (
    Status IN (N'Applied', N'Under Review', N'Shortlisted', N'Rejected', N'Selected', N'Hired', N'Withdrawn')
);
GO

-- Allow reapplication when previous application was withdrawn, while still blocking active duplicates
IF EXISTS (SELECT 1 FROM sys.key_constraints WHERE name = N'UQ_JobApplications_Job_User' AND parent_object_id = OBJECT_ID(N'dbo.JobApplications'))
    ALTER TABLE dbo.JobApplications DROP CONSTRAINT UQ_JobApplications_Job_User;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_UQ_JobApplications_Active_Job_User' AND object_id = OBJECT_ID(N'dbo.JobApplications'))
    CREATE UNIQUE NONCLUSTERED INDEX IX_UQ_JobApplications_Active_Job_User
    ON dbo.JobApplications (JobId, UserId)
    WHERE Status <> N'Withdrawn';
GO

-- 4. Create dbo.ApplicationStatusHistory audit table
IF OBJECT_ID(N'dbo.ApplicationStatusHistory', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ApplicationStatusHistory (
        HistoryId       INT IDENTITY(1,1) NOT NULL,
        ApplicationId   INT               NOT NULL,
        PreviousStatus  NVARCHAR(30)      NULL,
        NewStatus       NVARCHAR(30)      NOT NULL,
        ChangedByUserId INT               NOT NULL,
        Remarks         NVARCHAR(500)     NULL,
        ChangedAt       DATETIME2(0)      NOT NULL CONSTRAINT DF_AppStatusHistory_ChangedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_ApplicationStatusHistory PRIMARY KEY CLUSTERED (HistoryId),
        CONSTRAINT FK_AppStatusHistory_Apps FOREIGN KEY (ApplicationId) REFERENCES dbo.JobApplications(ApplicationId) ON DELETE CASCADE,
        CONSTRAINT FK_AppStatusHistory_Users FOREIGN KEY (ChangedByUserId) REFERENCES dbo.Users(UserId)
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_ApplicationStatusHistory_AppId' AND object_id = OBJECT_ID(N'dbo.ApplicationStatusHistory'))
    CREATE NONCLUSTERED INDEX IX_ApplicationStatusHistory_AppId ON dbo.ApplicationStatusHistory (ApplicationId, ChangedAt DESC);
GO

PRINT 'Phase 6 migration 003_phase6_job_matching applied successfully.';
GO

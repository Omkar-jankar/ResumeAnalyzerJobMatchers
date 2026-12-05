-- ============================================================================
-- Phase 2: Create Performance & Query Indexes for ResumeAnalyzerDB
-- ============================================================================

USE [ResumeAnalyzerDB];
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Users_RoleId' AND object_id = OBJECT_ID(N'dbo.Users'))
    CREATE NONCLUSTERED INDEX IX_Users_RoleId ON dbo.Users (RoleId);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Resumes_UserId' AND object_id = OBJECT_ID(N'dbo.Resumes'))
    CREATE NONCLUSTERED INDEX IX_Resumes_UserId ON dbo.Resumes (UserId, IsPrimary);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Skills_Category' AND object_id = OBJECT_ID(N'dbo.Skills'))
    CREATE NONCLUSTERED INDEX IX_Skills_Category ON dbo.Skills (SkillCategory, IsActive);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_ExtractedSkills_SkillId' AND object_id = OBJECT_ID(N'dbo.ExtractedSkills'))
    CREATE NONCLUSTERED INDEX IX_ExtractedSkills_SkillId ON dbo.ExtractedSkills (SkillId);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Education_AnalysisId' AND object_id = OBJECT_ID(N'dbo.Education'))
    CREATE NONCLUSTERED INDEX IX_Education_AnalysisId ON dbo.Education (AnalysisId);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Experience_AnalysisId' AND object_id = OBJECT_ID(N'dbo.Experience'))
    CREATE NONCLUSTERED INDEX IX_Experience_AnalysisId ON dbo.Experience (AnalysisId);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Jobs_CategoryId' AND object_id = OBJECT_ID(N'dbo.Jobs'))
    CREATE NONCLUSTERED INDEX IX_Jobs_CategoryId ON dbo.Jobs (CategoryId);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Jobs_IsActive_CreatedAt' AND object_id = OBJECT_ID(N'dbo.Jobs'))
    CREATE NONCLUSTERED INDEX IX_Jobs_IsActive_CreatedAt ON dbo.Jobs (IsActive, CreatedAt DESC);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_JobSkills_SkillId' AND object_id = OBJECT_ID(N'dbo.JobSkills'))
    CREATE NONCLUSTERED INDEX IX_JobSkills_SkillId ON dbo.JobSkills (SkillId);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_JobMatches_UserId_Percent' AND object_id = OBJECT_ID(N'dbo.JobMatches'))
    CREATE NONCLUSTERED INDEX IX_JobMatches_UserId_Percent ON dbo.JobMatches (UserId, OverallMatchPercent DESC);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_JobApplications_UserId_Status' AND object_id = OBJECT_ID(N'dbo.JobApplications'))
    CREATE NONCLUSTERED INDEX IX_JobApplications_UserId_Status ON dbo.JobApplications (UserId, Status, AppliedAt DESC);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_AnalysisHistory_UserId_RecordedAt' AND object_id = OBJECT_ID(N'dbo.AnalysisHistory'))
    CREATE NONCLUSTERED INDEX IX_AnalysisHistory_UserId_RecordedAt ON dbo.AnalysisHistory (UserId, RecordedAt DESC);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Notifications_UserId_IsRead' AND object_id = OBJECT_ID(N'dbo.Notifications'))
    CREATE NONCLUSTERED INDEX IX_Notifications_UserId_IsRead ON dbo.Notifications (UserId, IsRead, CreatedAt DESC);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_AdminActivityLogs_AdminUserId_CreatedAt' AND object_id = OBJECT_ID(N'dbo.AdminActivityLogs'))
    CREATE NONCLUSTERED INDEX IX_AdminActivityLogs_AdminUserId_CreatedAt ON dbo.AdminActivityLogs (AdminUserId, CreatedAt DESC);
GO

PRINT 'All nonclustered indexes verified/created successfully.';
GO

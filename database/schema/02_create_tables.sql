-- ============================================================================
-- Phase 2: Create Normalized Tables (3NF) for ResumeAnalyzerDB
-- Total Tables: 17 (Aligned with Phase 1 Database Schema Plan)
-- ============================================================================

USE [ResumeAnalyzerDB];
GO

-- 1. Roles
IF OBJECT_ID(N'dbo.Roles', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Roles (
        RoleId      INT IDENTITY(1,1) NOT NULL,
        RoleName    NVARCHAR(50)      NOT NULL,
        Description NVARCHAR(255)     NULL,
        CreatedAt   DATETIME2(0)      NOT NULL CONSTRAINT DF_Roles_CreatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_Roles PRIMARY KEY CLUSTERED (RoleId),
        CONSTRAINT UQ_Roles_RoleName UNIQUE (RoleName)
    );
END
GO

-- 2. Users
IF OBJECT_ID(N'dbo.Users', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Users (
        UserId       INT IDENTITY(1,1) NOT NULL,
        RoleId       INT               NOT NULL,
        FullName     NVARCHAR(150)     NOT NULL,
        Email        NVARCHAR(255)     NOT NULL,
        PasswordHash NVARCHAR(255)     NOT NULL,
        IsActive     BIT               NOT NULL CONSTRAINT DF_Users_IsActive DEFAULT (1),
        LastLoginAt  DATETIME2(0)      NULL,
        CreatedAt    DATETIME2(0)      NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT SYSUTCDATETIME(),
        UpdatedAt    DATETIME2(0)      NOT NULL CONSTRAINT DF_Users_UpdatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_Users PRIMARY KEY CLUSTERED (UserId),
        CONSTRAINT UQ_Users_Email UNIQUE (Email),
        CONSTRAINT FK_Users_Roles FOREIGN KEY (RoleId) REFERENCES dbo.Roles(RoleId)
    );
END
GO

-- 3. JobCategories
IF OBJECT_ID(N'dbo.JobCategories', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.JobCategories (
        CategoryId   INT IDENTITY(1,1) NOT NULL,
        CategoryName NVARCHAR(100)     NOT NULL,
        Description  NVARCHAR(500)     NULL,
        IsActive     BIT               NOT NULL CONSTRAINT DF_JobCategories_IsActive DEFAULT (1),
        CreatedAt    DATETIME2(0)      NOT NULL CONSTRAINT DF_JobCategories_CreatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_JobCategories PRIMARY KEY CLUSTERED (CategoryId),
        CONSTRAINT UQ_JobCategories_CategoryName UNIQUE (CategoryName)
    );
END
GO

-- 4. UserProfiles (1-to-1 with Users)
IF OBJECT_ID(N'dbo.UserProfiles', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.UserProfiles (
        ProfileId            INT IDENTITY(1,1) NOT NULL,
        UserId               INT               NOT NULL,
        Phone                NVARCHAR(30)      NULL,
        Location             NVARCHAR(150)     NULL,
        Headline             NVARCHAR(200)     NULL,
        Summary              NVARCHAR(MAX)     NULL,
        TotalExperienceYears DECIMAL(4,1)      NOT NULL CONSTRAINT DF_UserProfiles_Exp DEFAULT (0),
        PreferredCategoryId  INT               NULL,
        UpdatedAt            DATETIME2(0)      NOT NULL CONSTRAINT DF_UserProfiles_UpdatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_UserProfiles PRIMARY KEY CLUSTERED (ProfileId),
        CONSTRAINT UQ_UserProfiles_UserId UNIQUE (UserId),
        CONSTRAINT CK_UserProfiles_Exp CHECK (TotalExperienceYears >= 0),
        CONSTRAINT FK_UserProfiles_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId) ON DELETE CASCADE,
        CONSTRAINT FK_UserProfiles_JobCategories FOREIGN KEY (PreferredCategoryId) REFERENCES dbo.JobCategories(CategoryId)
    );
END
GO

-- 5. Skills (Master Skills Taxonomy)
IF OBJECT_ID(N'dbo.Skills', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Skills (
        SkillId       INT IDENTITY(1,1) NOT NULL,
        SkillName     NVARCHAR(100)     NOT NULL,
        SkillCategory NVARCHAR(50)      NOT NULL,
        Aliases       NVARCHAR(500)     NULL,
        IsActive      BIT               NOT NULL CONSTRAINT DF_Skills_IsActive DEFAULT (1),
        CreatedAt     DATETIME2(0)      NOT NULL CONSTRAINT DF_Skills_CreatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_Skills PRIMARY KEY CLUSTERED (SkillId),
        CONSTRAINT UQ_Skills_SkillName UNIQUE (SkillName),
        CONSTRAINT CK_Skills_Category CHECK (
            SkillCategory IN (
                N'Programming Language',
                N'Framework',
                N'Database',
                N'Technical',
                N'Tool',
                N'Soft Skill'
            )
        )
    );
END
GO

-- 6. Resumes
IF OBJECT_ID(N'dbo.Resumes', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Resumes (
        ResumeId         INT IDENTITY(1,1) NOT NULL,
        UserId           INT               NOT NULL,
        OriginalFileName NVARCHAR(255)     NOT NULL,
        StoredFileName   NVARCHAR(255)     NOT NULL,
        FilePath         NVARCHAR(500)     NOT NULL,
        FileType         NVARCHAR(10)      NOT NULL,
        FileSizeBytes    BIGINT            NOT NULL,
        IsPrimary        BIT               NOT NULL CONSTRAINT DF_Resumes_IsPrimary DEFAULT (1),
        UploadedAt       DATETIME2(0)      NOT NULL CONSTRAINT DF_Resumes_UploadedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_Resumes PRIMARY KEY CLUSTERED (ResumeId),
        CONSTRAINT UQ_Resumes_StoredFileName UNIQUE (StoredFileName),
        CONSTRAINT CK_Resumes_FileType CHECK (FileType IN (N'PDF', N'DOCX')),
        CONSTRAINT CK_Resumes_FileSize CHECK (FileSizeBytes > 0),
        CONSTRAINT FK_Resumes_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId) ON DELETE CASCADE
    );
END
GO

-- 7. ResumeAnalysis (1-to-1 with Resumes)
IF OBJECT_ID(N'dbo.ResumeAnalysis', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ResumeAnalysis (
        AnalysisId            INT IDENTITY(1,1) NOT NULL,
        ResumeId              INT               NOT NULL,
        ExtractedName         NVARCHAR(150)     NULL,
        ExtractedEmail        NVARCHAR(255)     NULL,
        ExtractedPhone        NVARCHAR(30)      NULL,
        RawText               NVARCHAR(MAX)     NULL,
        ProjectsSummary       NVARCHAR(MAX)     NULL,
        CertificationsSummary NVARCHAR(MAX)     NULL,
        TotalExperienceYears  DECIMAL(4,1)      NULL,
        ResumeScore           DECIMAL(5,2)      NOT NULL CONSTRAINT DF_ResumeAnalysis_Score DEFAULT (0),
        ScoreBreakdownJson    NVARCHAR(MAX)     NULL,
        IsManuallyEdited      BIT               NOT NULL CONSTRAINT DF_ResumeAnalysis_Manual DEFAULT (0),
        AnalyzedAt            DATETIME2(0)      NOT NULL CONSTRAINT DF_ResumeAnalysis_AnalyzedAt DEFAULT SYSUTCDATETIME(),
        UpdatedAt             DATETIME2(0)      NOT NULL CONSTRAINT DF_ResumeAnalysis_UpdatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_ResumeAnalysis PRIMARY KEY CLUSTERED (AnalysisId),
        CONSTRAINT UQ_ResumeAnalysis_ResumeId UNIQUE (ResumeId),
        CONSTRAINT CK_ResumeAnalysis_Score CHECK (ResumeScore BETWEEN 0 AND 100),
        CONSTRAINT CK_ResumeAnalysis_Exp CHECK (TotalExperienceYears IS NULL OR TotalExperienceYears >= 0),
        CONSTRAINT FK_ResumeAnalysis_Resumes FOREIGN KEY (ResumeId) REFERENCES dbo.Resumes(ResumeId) ON DELETE CASCADE
    );
END
GO

-- 8. ExtractedSkills
IF OBJECT_ID(N'dbo.ExtractedSkills', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ExtractedSkills (
        ExtractedSkillId INT IDENTITY(1,1) NOT NULL,
        AnalysisId       INT               NOT NULL,
        SkillId          INT               NOT NULL,
        SourceSection    NVARCHAR(50)      NULL,
        ProficiencyLevel NVARCHAR(30)      NULL,
        IsManualEntry    BIT               NOT NULL CONSTRAINT DF_ExtractedSkills_Manual DEFAULT (0),
        CONSTRAINT PK_ExtractedSkills PRIMARY KEY CLUSTERED (ExtractedSkillId),
        CONSTRAINT UQ_ExtractedSkills_Analysis_Skill UNIQUE (AnalysisId, SkillId),
        CONSTRAINT FK_ExtractedSkills_ResumeAnalysis FOREIGN KEY (AnalysisId) REFERENCES dbo.ResumeAnalysis(AnalysisId) ON DELETE CASCADE,
        CONSTRAINT FK_ExtractedSkills_Skills FOREIGN KEY (SkillId) REFERENCES dbo.Skills(SkillId)
    );
END
GO

-- 9. Education
IF OBJECT_ID(N'dbo.Education', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Education (
        EducationId   INT IDENTITY(1,1) NOT NULL,
        AnalysisId    INT               NOT NULL,
        Degree        NVARCHAR(150)     NOT NULL,
        FieldOfStudy  NVARCHAR(150)     NULL,
        Institution   NVARCHAR(200)     NULL,
        StartYear     INT               NULL,
        EndYear       INT               NULL,
        GradeOrGpa    NVARCHAR(30)      NULL,
        IsManualEntry BIT               NOT NULL CONSTRAINT DF_Education_Manual DEFAULT (0),
        CONSTRAINT PK_Education PRIMARY KEY CLUSTERED (EducationId),
        CONSTRAINT CK_Education_Years CHECK (StartYear IS NULL OR EndYear IS NULL OR EndYear >= StartYear),
        CONSTRAINT FK_Education_ResumeAnalysis FOREIGN KEY (AnalysisId) REFERENCES dbo.ResumeAnalysis(AnalysisId) ON DELETE CASCADE
    );
END
GO

-- 10. Experience
IF OBJECT_ID(N'dbo.Experience', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Experience (
        ExperienceId   INT IDENTITY(1,1) NOT NULL,
        AnalysisId     INT               NOT NULL,
        JobTitle       NVARCHAR(150)     NOT NULL,
        CompanyName    NVARCHAR(150)     NULL,
        StartDate      NVARCHAR(50)      NULL,
        EndDate        NVARCHAR(50)      NULL,
        DurationMonths INT               NULL,
        Description    NVARCHAR(MAX)     NULL,
        IsManualEntry  BIT               NOT NULL CONSTRAINT DF_Experience_Manual DEFAULT (0),
        CONSTRAINT PK_Experience PRIMARY KEY CLUSTERED (ExperienceId),
        CONSTRAINT CK_Experience_Duration CHECK (DurationMonths IS NULL OR DurationMonths >= 0),
        CONSTRAINT FK_Experience_ResumeAnalysis FOREIGN KEY (AnalysisId) REFERENCES dbo.ResumeAnalysis(AnalysisId) ON DELETE CASCADE
    );
END
GO

-- 11. Jobs
IF OBJECT_ID(N'dbo.Jobs', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Jobs (
        JobId                    INT IDENTITY(1,1) NOT NULL,
        CategoryId               INT               NOT NULL,
        CreatedByAdminId         INT               NOT NULL,
        Title                    NVARCHAR(150)     NOT NULL,
        CompanyName              NVARCHAR(150)     NOT NULL,
        Location                 NVARCHAR(150)     NOT NULL,
        EmploymentType           NVARCHAR(50)      NOT NULL,
        Description              NVARCHAR(MAX)     NOT NULL,
        RequiredEducation        NVARCHAR(150)     NULL,
        MinExperienceYears       DECIMAL(4,1)      NOT NULL CONSTRAINT DF_Jobs_MinExp DEFAULT (0),
        MaxExperienceYears       DECIMAL(4,1)      NULL,
        AdditionalQualifications NVARCHAR(MAX)     NULL,
        SalaryRange              NVARCHAR(100)     NULL,
        IsActive                 BIT               NOT NULL CONSTRAINT DF_Jobs_IsActive DEFAULT (1),
        CreatedAt                DATETIME2(0)      NOT NULL CONSTRAINT DF_Jobs_CreatedAt DEFAULT SYSUTCDATETIME(),
        UpdatedAt                DATETIME2(0)      NOT NULL CONSTRAINT DF_Jobs_UpdatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_Jobs PRIMARY KEY CLUSTERED (JobId),
        CONSTRAINT CK_Jobs_ExpRange CHECK (
            MinExperienceYears >= 0
            AND (MaxExperienceYears IS NULL OR MaxExperienceYears >= MinExperienceYears)
        ),
        CONSTRAINT FK_Jobs_Categories FOREIGN KEY (CategoryId) REFERENCES dbo.JobCategories(CategoryId),
        CONSTRAINT FK_Jobs_Users FOREIGN KEY (CreatedByAdminId) REFERENCES dbo.Users(UserId)
    );
END
GO

-- 12. JobSkills
IF OBJECT_ID(N'dbo.JobSkills', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.JobSkills (
        JobSkillId  INT IDENTITY(1,1) NOT NULL,
        JobId       INT               NOT NULL,
        SkillId     INT               NOT NULL,
        IsMandatory BIT               NOT NULL CONSTRAINT DF_JobSkills_Mandatory DEFAULT (1),
        Weight      DECIMAL(4,2)      NOT NULL CONSTRAINT DF_JobSkills_Weight DEFAULT (1.00),
        CONSTRAINT PK_JobSkills PRIMARY KEY CLUSTERED (JobSkillId),
        CONSTRAINT UQ_JobSkills_Job_Skill UNIQUE (JobId, SkillId),
        CONSTRAINT CK_JobSkills_Weight CHECK (Weight > 0),
        CONSTRAINT FK_JobSkills_Jobs FOREIGN KEY (JobId) REFERENCES dbo.Jobs(JobId) ON DELETE CASCADE,
        CONSTRAINT FK_JobSkills_Skills FOREIGN KEY (SkillId) REFERENCES dbo.Skills(SkillId)
    );
END
GO

-- 13. JobMatches
IF OBJECT_ID(N'dbo.JobMatches', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.JobMatches (
        MatchId               INT IDENTITY(1,1) NOT NULL,
        UserId                INT               NOT NULL,
        ResumeId              INT               NOT NULL,
        JobId                 INT               NOT NULL,
        OverallMatchPercent   DECIMAL(5,2)      NOT NULL,
        SkillMatchPercent     DECIMAL(5,2)      NOT NULL,
        EducationMatchPercent DECIMAL(5,2)      NOT NULL,
        ExperienceMatchPercent DECIMAL(5,2)     NOT NULL,
        MatchedSkillsJson     NVARCHAR(MAX)     NOT NULL,
        MissingSkillsJson     NVARCHAR(MAX)     NOT NULL,
        SuggestionsJson       NVARCHAR(MAX)     NOT NULL,
        CalculatedAt          DATETIME2(0)      NOT NULL CONSTRAINT DF_JobMatches_CalculatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_JobMatches PRIMARY KEY CLUSTERED (MatchId),
        CONSTRAINT UQ_JobMatches_Resume_Job UNIQUE (ResumeId, JobId),
        CONSTRAINT CK_JobMatches_Overall CHECK (OverallMatchPercent BETWEEN 0 AND 100),
        CONSTRAINT CK_JobMatches_Skill CHECK (SkillMatchPercent BETWEEN 0 AND 100),
        CONSTRAINT CK_JobMatches_Education CHECK (EducationMatchPercent BETWEEN 0 AND 100),
        CONSTRAINT CK_JobMatches_Experience CHECK (ExperienceMatchPercent BETWEEN 0 AND 100),
        CONSTRAINT FK_JobMatches_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId),
        CONSTRAINT FK_JobMatches_Resumes FOREIGN KEY (ResumeId) REFERENCES dbo.Resumes(ResumeId) ON DELETE CASCADE,
        CONSTRAINT FK_JobMatches_Jobs FOREIGN KEY (JobId) REFERENCES dbo.Jobs(JobId) ON DELETE CASCADE
    );
END
GO

-- 14. JobApplications
IF OBJECT_ID(N'dbo.JobApplications', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.JobApplications (
        ApplicationId      INT IDENTITY(1,1) NOT NULL,
        JobId              INT               NOT NULL,
        UserId             INT               NOT NULL,
        ResumeId           INT               NOT NULL,
        MatchPercentAtApply DECIMAL(5,2)     NULL,
        CoverNote          NVARCHAR(1000)    NULL,
        Status             NVARCHAR(30)      NOT NULL CONSTRAINT DF_JobApplications_Status DEFAULT (N'Applied'),
        AppliedAt          DATETIME2(0)      NOT NULL CONSTRAINT DF_JobApplications_AppliedAt DEFAULT SYSUTCDATETIME(),
        UpdatedAt          DATETIME2(0)      NOT NULL CONSTRAINT DF_JobApplications_UpdatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_JobApplications PRIMARY KEY CLUSTERED (ApplicationId),
        CONSTRAINT UQ_JobApplications_Job_User UNIQUE (JobId, UserId),
        CONSTRAINT CK_JobApplications_Status CHECK (
            Status IN (N'Applied', N'Under Review', N'Shortlisted', N'Rejected', N'Hired')
        ),
        CONSTRAINT CK_JobApplications_Match CHECK (
            MatchPercentAtApply IS NULL OR (MatchPercentAtApply BETWEEN 0 AND 100)
        ),
        CONSTRAINT FK_JobApplications_Jobs FOREIGN KEY (JobId) REFERENCES dbo.Jobs(JobId) ON DELETE CASCADE,
        CONSTRAINT FK_JobApplications_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId),
        CONSTRAINT FK_JobApplications_Resumes FOREIGN KEY (ResumeId) REFERENCES dbo.Resumes(ResumeId)
    );
END
GO

-- 15. AnalysisHistory
IF OBJECT_ID(N'dbo.AnalysisHistory', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.AnalysisHistory (
        HistoryId       INT IDENTITY(1,1) NOT NULL,
        UserId          INT               NOT NULL,
        ResumeId        INT               NOT NULL,
        ResumeScore     DECIMAL(5,2)      NOT NULL,
        SkillsCount     INT               NOT NULL,
        ExperienceYears DECIMAL(4,1)      NOT NULL,
        SnapshotJson    NVARCHAR(MAX)     NOT NULL,
        RecordedAt      DATETIME2(0)      NOT NULL CONSTRAINT DF_AnalysisHistory_RecordedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_AnalysisHistory PRIMARY KEY CLUSTERED (HistoryId),
        CONSTRAINT CK_AnalysisHistory_Score CHECK (ResumeScore BETWEEN 0 AND 100),
        CONSTRAINT CK_AnalysisHistory_SkillsCount CHECK (SkillsCount >= 0),
        CONSTRAINT CK_AnalysisHistory_Exp CHECK (ExperienceYears >= 0),
        CONSTRAINT FK_AnalysisHistory_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId),
        CONSTRAINT FK_AnalysisHistory_Resumes FOREIGN KEY (ResumeId) REFERENCES dbo.Resumes(ResumeId) ON DELETE CASCADE
    );
END
GO

-- 16. Notifications
IF OBJECT_ID(N'dbo.Notifications', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Notifications (
        NotificationId   INT IDENTITY(1,1) NOT NULL,
        UserId           INT               NOT NULL,
        Title            NVARCHAR(150)     NOT NULL,
        Message          NVARCHAR(500)     NOT NULL,
        NotificationType NVARCHAR(50)      NOT NULL,
        IsRead           BIT               NOT NULL CONSTRAINT DF_Notifications_IsRead DEFAULT (0),
        CreatedAt        DATETIME2(0)      NOT NULL CONSTRAINT DF_Notifications_CreatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_Notifications PRIMARY KEY CLUSTERED (NotificationId),
        CONSTRAINT FK_Notifications_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId) ON DELETE CASCADE
    );
END
GO

-- 17. AdminActivityLogs
IF OBJECT_ID(N'dbo.AdminActivityLogs', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.AdminActivityLogs (
        LogId          INT IDENTITY(1,1) NOT NULL,
        AdminUserId    INT               NOT NULL,
        ActionType     NVARCHAR(50)      NOT NULL,
        TargetEntity   NVARCHAR(50)      NOT NULL,
        TargetEntityId INT               NULL,
        Details        NVARCHAR(1000)    NULL,
        IpAddress      NVARCHAR(45)      NULL,
        CreatedAt      DATETIME2(0)      NOT NULL CONSTRAINT DF_AdminActivityLogs_CreatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_AdminActivityLogs PRIMARY KEY CLUSTERED (LogId),
        CONSTRAINT FK_AdminActivityLogs_Users FOREIGN KEY (AdminUserId) REFERENCES dbo.Users(UserId)
    );
END
GO

PRINT 'All 17 tables verified/created successfully in ResumeAnalyzerDB.';
GO

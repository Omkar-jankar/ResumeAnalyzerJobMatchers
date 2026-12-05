-- ============================================================================
-- Phase 2: Create ResumeAnalyzerDB Database
-- Target Engine: Microsoft SQL Server (2019 / 2022 / Express / Azure SQL)
-- ============================================================================

IF DB_ID(N'ResumeAnalyzerDB') IS NULL
BEGIN
    CREATE DATABASE [ResumeAnalyzerDB];
    PRINT 'Database [ResumeAnalyzerDB] created successfully.';
END
ELSE
BEGIN
    PRINT 'Database [ResumeAnalyzerDB] already exists.';
END
GO

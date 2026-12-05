# Database Scripts (`ResumeAnalyzerDB`)

Execute the SQL scripts in Microsoft SQL Server Management Studio (SSMS) or `sqlcmd` in the following order:

1. `schema/01_create_database.sql` – Creates `ResumeAnalyzerDB`
2. `schema/02_create_tables.sql` – Creates all 17 normalized tables, keys, and constraints
3. `schema/03_create_indexes.sql` – Creates nonclustered indexes
4. `seeds/01_seed_initial_data.sql` – Inserts `Roles`, default `JobCategories`, and starter `Skills`
5. `migrations/002_phase5_resume_extensions.sql` – Phase 5 additive extensions (`ResumeAnalysis` links/metadata, `ResumeProjects`, `ResumeCertifications`, expanded `Skills` categories)
6. `seeds/02_seed_skills_taxonomy.sql` – Phase 5 expanded skills taxonomy & aliases
7. `migrations/003_phase6_job_matching.sql` – Phase 6 extensions (`Jobs` WorkMode/Salary/Deadline/Status, `JobMatches` breakdown/skill-gap, `JobApplications` statuses & active-application index, `ApplicationStatusHistory`)
8. `seeds/03_seed_job_categories_phase6.sql` – Phase 6 standard job categories (Software Developer, Python Developer, .NET Developer, etc.)

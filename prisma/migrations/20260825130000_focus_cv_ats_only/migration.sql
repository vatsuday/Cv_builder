-- Focus pivot: drop out-of-scope modules (master profile, linkedin, github, portfolio,
-- cover letters, applications, job matches). CV/Resume ATS scope only.
PRAGMA foreign_keys=OFF;
DROP TABLE IF EXISTS "Education";
DROP TABLE IF EXISTS "Experience";
DROP TABLE IF EXISTS "Project";
DROP TABLE IF EXISTS "Skill";
DROP TABLE IF EXISTS "Certification";
DROP TABLE IF EXISTS "Achievement";
DROP TABLE IF EXISTS "Language";
DROP TABLE IF EXISTS "SocialLink";
DROP TABLE IF EXISTS "Volunteer";
DROP TABLE IF EXISTS "Publication";
DROP TABLE IF EXISTS "Portfolio";
DROP TABLE IF EXISTS "Application";
DROP TABLE IF EXISTS "CoverLetter";
DROP TABLE IF EXISTS "JobMatch";
DROP TABLE IF EXISTS "LinkedinProfile";
DROP TABLE IF EXISTS "GithubProfile";
DROP TABLE IF EXISTS "Profile";
PRAGMA foreign_keys=ON;

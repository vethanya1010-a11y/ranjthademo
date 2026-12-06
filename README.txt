KAAVAL JOBS v2 - Naukri-style job portal with ATS resume matching
FRONTEND : plain HTML + CSS + JavaScript   (responsive: desktop + mobile app-style)
BACKEND  : PHP + MySQL JSON API            (api/api.php, api/ats.php, api/config.php)

SETUP (XAMPP / WAMP, PHP 8+)
1. Copy this folder into htdocs (any folder name works).
2. Start Apache + MySQL.
3. NEW DATABASE : phpMyAdmin -> Import -> sql/database.sql
   OLD DATABASE (already imported v1): phpMyAdmin -> SQL tab -> run sql/upgrade_ats.sql ONCE
4. Check DB user/password in api/config.php
5. Open http://localhost/<folder>/index.html   (do not double-click the html files)

ADMIN LOGIN  admin@jobportal.com / Admin@123  (change after first login)

WHAT IS NEW
- ATS match score (0-100) for every job, for every logged-in student:
  60% job skills found in profile + resume, 20% other keywords from the job description,
  10% experience level fit, 10% profile completeness. Matched and missing skills are shown.
- student/resume-check.html : ATS resume check. Pick a job, use saved resume / upload / paste text.
  Shows match %, missing skills, and resume health (email, phone, headings, length, bullets, links, numbers).
- Jobs page: "Best match" sort, match ring on every job card. Job page: full match breakdown.
- Admin > Applicants: ranked by ATS match, filter by status and minimum match, quick Shortlist / Reject.
- Resume text is read in the browser (PDF.js + mammoth from cdnjs) when a resume is uploaded.
  DOCX is also read on the server (needs PHP zip extension) as a fallback. Scanned/image PDFs cannot be read -
  the profile page warns the student.
- Mobile: bottom tab bar, filter bottom sheet, sticky Apply bar, tables become cards.

NOTE: employers should list real skills in "Skills" when posting a job - the ATS score is built from that list.

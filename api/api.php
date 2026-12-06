<?php
require __DIR__ . '/config.php';
require __DIR__ . '/ats.php';
$act = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

/* Resume download (admin only) - streams a file, so handled before JSON header */
if ($act === 'resume') {
    need('admin');
    $s = db()->prepare('SELECT resume, resume_name FROM profiles WHERE user_id=?'); $s->execute([(int)($_GET['id'] ?? 0)]); $r = $s->fetch();
    $path = $r ? realpath(UPLOAD_DIR . basename((string)$r['resume'])) : false;
    if (!$r || !$path || !is_file($path)) { http_response_code(404); die('Resume not found.'); }
    header('Content-Type: application/octet-stream');
    header('Content-Disposition: attachment; filename="' . str_replace('"', '', $r['resume_name']) . '"');
    header('Content-Length: ' . filesize($path));
    readfile($path); exit;
}

header('Content-Type: application/json; charset=utf-8');
if ($method === 'POST' && ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'fetch') fail('Bad request.', 400);
$in = json_decode(file_get_contents('php://input'), true);
if (!is_array($in)) $in = $_POST;
$t = fn($k) => trim((string)($in[$k] ?? ''));

/* Student profile row used for ATS scoring (null when the viewer is not a student). */
function ats_profile(?array $u): ?array {
    if (!$u || $u['role'] !== 'student') return null;
    $s = db()->prepare('SELECT headline, education, experience, skills, about, resume, resume_text FROM profiles WHERE user_id=?');
    $s->execute([$u['id']]);
    return $s->fetch() ?: ['headline' => '', 'education' => '', 'experience' => 'Fresher', 'skills' => '', 'about' => '', 'resume' => null, 'resume_text' => ''];
}
function ats_attach(array $jobs, ?array $p): array {
    if (!$p) return $jobs;
    $corpus = ats_corpus($p);
    foreach ($jobs as &$j) { $m = ats_score($j, $p, $corpus); $j['match'] = $m['score']; $j['tier'] = $m['tier']; }
    unset($j);
    return $jobs;
}

const CATEGORIES = ['IT & Software', 'Design', 'Data & Analytics', 'Marketing', 'Customer Support', 'Finance & Accounts', 'Sales', 'HR', 'Engineering', 'Education'];
const JOB_TYPES = ['Full-time', 'Internship', 'Part-time', 'Contract'];

switch ($act) {

/* ---------------- AUTH ---------------- */
case 'me': out(['user' => me()]);

case 'register':
    $name = $t('name'); $email = strtolower($t('email')); $phone = $t('phone'); $pass = (string)($in['password'] ?? '');
    if (strlen($name) < 2) fail('Enter your full name.');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Enter a valid email address.');
    if ($phone !== '' && !preg_match('/^[0-9+\- ]{8,15}$/', $phone)) fail('Enter a valid mobile number.');
    if (strlen($pass) < 8) fail('Password must be at least 8 characters.');
    if ($pass !== (string)($in['confirm'] ?? '')) fail('Passwords do not match.');
    $q = db()->prepare('SELECT id FROM users WHERE email=?'); $q->execute([$email]);
    if ($q->fetch()) fail('This email is already registered. Try logging in.');
    db()->prepare('INSERT INTO users (name,email,phone,password,role) VALUES (?,?,?,?,"student")')->execute([$name, $email, $phone, password_hash($pass, PASSWORD_DEFAULT)]);
    $id = (int)db()->lastInsertId();
    db()->prepare('INSERT INTO profiles (user_id) VALUES (?)')->execute([$id]);
    session_regenerate_id(true);
    $_SESSION['user'] = ['id' => $id, 'name' => $name, 'email' => $email, 'role' => 'student'];
    out(['user' => $_SESSION['user']]);

case 'login':
    $q = db()->prepare('SELECT * FROM users WHERE email=?'); $q->execute([strtolower($t('email'))]); $u = $q->fetch();
    if (!$u || !password_verify((string)($in['password'] ?? ''), $u['password'])) fail('Email or password is incorrect.', 401);
    session_regenerate_id(true);
    $_SESSION['user'] = ['id' => (int)$u['id'], 'name' => $u['name'], 'email' => $u['email'], 'role' => $u['role']];
    out(['user' => $_SESSION['user']]);

case 'logout': $_SESSION = []; session_destroy(); out();

/* ---------------- PUBLIC ---------------- */
case 'home':
    $stats = db()->query('SELECT (SELECT COUNT(*) FROM jobs WHERE status="open") jobs, (SELECT COUNT(DISTINCT company) FROM jobs WHERE status="open") companies')->fetch();
    out(['stats' => $stats,
         'categories' => db()->query('SELECT category, COUNT(*) n FROM jobs WHERE status="open" GROUP BY category ORDER BY n DESC LIMIT 8')->fetchAll(),
         'latest' => ats_attach(db()->query('SELECT * FROM jobs WHERE status="open" ORDER BY created_at DESC LIMIT 6')->fetchAll(), ats_profile(me()))]);

case 'jobs':
    $g = fn($k) => trim((string)($_GET[$k] ?? ''));
    $where = ['status="open"']; $p = [];
    if ($g('q') !== '') { $where[] = '(title LIKE ? OR company LIKE ? OR skills LIKE ?)'; $l = '%' . $g('q') . '%'; array_push($p, $l, $l, $l); }
    if ($g('location') !== '') { $where[] = 'location LIKE ?'; $p[] = '%' . $g('location') . '%'; }
    if ($g('category') !== '') { $where[] = 'category=?'; $p[] = $g('category'); }
    if ($g('type') !== '') { $where[] = 'job_type=?'; $p[] = $g('type'); }
    if ($g('exp') !== '') { $where[] = 'experience=?'; $p[] = $g('exp'); }
    $w = implode(' AND ', $where); $per = 8; $page = max(1, (int)($_GET['page'] ?? 1));
    $c = db()->prepare("SELECT COUNT(*) FROM jobs WHERE $w"); $c->execute($p); $total = (int)$c->fetchColumn();
    $pages = max(1, (int)ceil($total / $per)); $page = min($page, $pages);
    $prof = ats_profile(me());
    if ($prof && $g('sort') === 'match') {
        /* Best match first: score every matching job, sort, then take this page. */
        $s = db()->prepare("SELECT * FROM jobs WHERE $w ORDER BY created_at DESC LIMIT 300"); $s->execute($p);
        $all = ats_attach($s->fetchAll(), $prof);
        usort($all, fn($a, $b) => $b['match'] <=> $a['match']);
        $rows = array_slice($all, ($page - 1) * $per, $per);
    } else {
        $s = db()->prepare("SELECT * FROM jobs WHERE $w ORDER BY created_at DESC LIMIT $per OFFSET " . (($page - 1) * $per)); $s->execute($p);
        $rows = ats_attach($s->fetchAll(), $prof);
    }
    out(['jobs' => $rows, 'total' => $total, 'pages' => $pages, 'page' => $page, 'can_match' => (bool)$prof]);

case 'job':
    $id = (int)($_GET['id'] ?? 0);
    $s = db()->prepare('SELECT * FROM jobs WHERE id=?'); $s->execute([$id]); $j = $s->fetch();
    if (!$j) fail('That job was not found.', 404);
    $c = db()->prepare('SELECT COUNT(*) FROM applications WHERE job_id=?'); $c->execute([$id]);
    $applied = null; $u = me();
    if ($u && $u['role'] === 'student') { $a = db()->prepare('SELECT status, created_at FROM applications WHERE job_id=? AND user_id=?'); $a->execute([$id, $u['id']]); $applied = $a->fetch() ?: null; }
    $prof = ats_profile($u); $match = $prof ? ats_score($j, $prof) : null;
    if ($match && $prof) { $match['has_resume'] = !empty($prof['resume']); $match['has_text'] = trim((string)$prof['resume_text']) !== ''; }
    out(['job' => $j, 'applicants' => (int)$c->fetchColumn(), 'applied' => $applied, 'match' => $match]);

/* ---------------- STUDENT ---------------- */
case 'apply':
    $u = need('student'); $job = (int)($in['job_id'] ?? 0);
    $j = db()->prepare('SELECT * FROM jobs WHERE id=?'); $j->execute([$job]); $row = $j->fetch();
    if (!$row || $row['status'] !== 'open') fail('This job is not open for applications.');
    $p = db()->prepare('SELECT resume FROM profiles WHERE user_id=?'); $p->execute([$u['id']]); $pr = $p->fetch();
    if (!$pr || !$pr['resume']) fail('Upload your resume in your profile before applying.', 422);
    $score = ats_score($row, ats_profile($u))['score'];
    try { db()->prepare('INSERT INTO applications (job_id,user_id,cover_note,match_score) VALUES (?,?,?,?)')->execute([$job, $u['id'], mb_substr($t('cover_note'), 0, 600), $score]); }
    catch (PDOException $e) { fail('You have already applied to this job.'); }
    out();

case 'profile':
    $u = need('student');
    db()->prepare('INSERT IGNORE INTO profiles (user_id) VALUES (?)')->execute([$u['id']]);
    $s = db()->prepare('SELECT u.name,u.email,u.phone,p.headline,p.location,p.college,p.education,p.grad_year,p.experience,p.skills,p.about,p.resume_name FROM users u JOIN profiles p ON p.user_id=u.id WHERE u.id=?');
    $s->execute([$u['id']]); $d = $s->fetch();
    $filled = 0; foreach (['phone','headline','location','college','education','grad_year','skills','about','resume_name'] as $k) if (!empty($d[$k])) $filled++;
    $rt = db()->prepare('SELECT CHAR_LENGTH(COALESCE(resume_text,"")) FROM profiles WHERE user_id=?'); $rt->execute([$u['id']]);
    out(['profile' => $d, 'pct' => (int)round($filled / 9 * 100), 'resume_chars' => (int)$rt->fetchColumn()]);

case 'profile_save':
    $u = need('student'); $uid = $u['id'];
    $name = $t('name'); $phone = $t('phone'); $year = (int)$t('grad_year');
    if (strlen($name) < 2) fail('Name is required.');
    if ($phone !== '' && !preg_match('/^[0-9+\- ]{8,15}$/', $phone)) fail('Enter a valid mobile number.');
    if ($year && ($year < 1990 || $year > 2040)) fail('Enter a valid graduation year.');
    $cur = db()->prepare('SELECT resume, resume_name FROM profiles WHERE user_id=?'); $cur->execute([$uid]); $c = $cur->fetch() ?: ['resume' => null, 'resume_name' => null];
    $resume = $c['resume']; $rname = $c['resume_name']; $rtext = null; /* null = keep stored text */
    if (!empty($_FILES['resume']['name'])) {
        $f = $_FILES['resume']; $ext = strtolower(pathinfo($f['name'], PATHINFO_EXTENSION));
        if ($f['error'] !== UPLOAD_ERR_OK) fail('Resume upload failed. Try again.');
        if (!in_array($ext, ['pdf', 'doc', 'docx'], true)) fail('Resume must be a PDF, DOC or DOCX file.');
        if ($f['size'] > 2 * 1024 * 1024) fail('Resume must be smaller than 2 MB.');
        if (!is_dir(UPLOAD_DIR)) mkdir(UPLOAD_DIR, 0755, true);
        $new = bin2hex(random_bytes(12)) . '.' . $ext;
        if (!move_uploaded_file($f['tmp_name'], UPLOAD_DIR . $new)) fail('Could not save the resume. Check permissions on uploads/resumes.', 500);
        if ($resume && is_file(UPLOAD_DIR . basename($resume))) @unlink(UPLOAD_DIR . basename($resume));
        $resume = $new; $rname = mb_substr($f['name'], 0, 200);
        /* Text read in the browser (PDF.js / mammoth). If it is empty and the file is a DOCX, read it here. */
        $rtext = mb_substr(trim((string)($in['resume_text'] ?? '')), 0, 60000);
        if (mb_strlen($rtext) < 80 && $ext === 'docx') $rtext = mb_substr(ats_docx_text(UPLOAD_DIR . $new), 0, 60000);
    }
    db()->prepare('UPDATE users SET name=?, phone=? WHERE id=?')->execute([$name, $phone, $uid]);
    db()->prepare('UPDATE profiles SET headline=?,location=?,college=?,education=?,grad_year=?,experience=?,skills=?,about=?,resume=?,resume_name=?,resume_text=COALESCE(?,resume_text) WHERE user_id=?')
        ->execute([$t('headline'), $t('location'), $t('college'), $t('education'), $year ?: null, $t('experience') ?: 'Fresher', $t('skills'), mb_substr($t('about'), 0, 800), $resume, $rname, $rtext, $uid]);
    $_SESSION['user']['name'] = $name;
    out(['user' => $_SESSION['user']]);

case 'my_applications':
    $u = need('student');
    $s = db()->prepare('SELECT a.status, a.created_at, a.match_score, j.id job_id, j.title, j.company, j.location FROM applications a JOIN jobs j ON j.id=a.job_id WHERE a.user_id=? ORDER BY a.created_at DESC');
    $s->execute([$u['id']]); out(['applications' => $s->fetchAll()]);

case 'job_options':
    need('student');
    out(['jobs' => db()->query('SELECT id, title, company, location FROM jobs WHERE status="open" ORDER BY created_at DESC LIMIT 200')->fetchAll()]);

/* ATS resume check: structure checks + match against one job. Uses pasted/extracted text or the saved resume. */
case 'ats_check':
    $u = need('student'); $prof = ats_profile($u);
    $text = mb_substr($t('text'), 0, 60000);
    if ($text === '') $text = (string)$prof['resume_text'];
    if (trim($text) === '') fail('Upload your resume first or paste its text.', 422);
    $prof['resume_text'] = $text; $prof['resume'] = $prof['resume'] ?: 'pasted';
    $res = ['checks' => ats_checks($text), 'words' => str_word_count(preg_replace('/[^A-Za-z0-9 ]+/', ' ', $text)), 'match' => null];
    $jid = (int)($in['job_id'] ?? 0);
    if ($jid) {
        $q = db()->prepare('SELECT * FROM jobs WHERE id=?'); $q->execute([$jid]); $job = $q->fetch();
        if (!$job) fail('That job was not found.', 404);
        $res['match'] = ats_score($job, $prof);
        $res['job'] = ['id' => (int)$job['id'], 'title' => $job['title'], 'company' => $job['company']];
    }
    out($res);

/* ---------------- ADMIN ---------------- */
case 'admin_stats':
    need('admin');
    $st = db()->query('SELECT (SELECT COUNT(*) FROM jobs) jobs, (SELECT COUNT(*) FROM jobs WHERE status="open") open_jobs, (SELECT COUNT(*) FROM users WHERE role="student") students, (SELECT COUNT(*) FROM applications) apps')->fetch();
    $recent = db()->query('SELECT a.status, a.created_at, u.name, j.title, j.company FROM applications a JOIN users u ON u.id=a.user_id JOIN jobs j ON j.id=a.job_id ORDER BY a.created_at DESC LIMIT 8')->fetchAll();
    out(['stats' => $st, 'recent' => $recent]);

case 'admin_jobs':
    need('admin');
    out(['jobs' => db()->query('SELECT j.*, (SELECT COUNT(*) FROM applications a WHERE a.job_id=j.id) apps FROM jobs j ORDER BY j.created_at DESC')->fetchAll()]);

case 'save_job':
    $u = need('admin'); $id = (int)($in['id'] ?? 0);
    foreach (['title' => 'Job title', 'company' => 'Company', 'location' => 'Location', 'description' => 'Description'] as $k => $l) if ($t($k) === '') fail("$l is required.");
    if (!in_array($t('job_type'), JOB_TYPES, true)) fail('Choose a valid job type.');
    $v = [$t('title'), $t('company'), $t('location'), $t('job_type'), $t('category') ?: CATEGORIES[0], $t('experience') ?: 'Fresher', $t('salary'), $t('skills'), $t('description'), max(1, (int)($in['openings'] ?? 1))];
    if ($id) db()->prepare('UPDATE jobs SET title=?,company=?,location=?,job_type=?,category=?,experience=?,salary=?,skills=?,description=?,openings=? WHERE id=?')->execute([...$v, $id]);
    else db()->prepare('INSERT INTO jobs (title,company,location,job_type,category,experience,salary,skills,description,openings,posted_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)')->execute([...$v, $u['id']]);
    out();

case 'get_job_admin':
    need('admin'); $s = db()->prepare('SELECT * FROM jobs WHERE id=?'); $s->execute([(int)($_GET['id'] ?? 0)]);
    $j = $s->fetch(); if (!$j) fail('Job not found.', 404); out(['job' => $j]);

case 'toggle_job': need('admin'); db()->prepare('UPDATE jobs SET status=IF(status="open","closed","open") WHERE id=?')->execute([(int)($in['id'] ?? 0)]); out();
case 'delete_job': need('admin'); db()->prepare('DELETE FROM jobs WHERE id=?')->execute([(int)($in['id'] ?? 0)]); out();

case 'applicants':
    need('admin'); $job = (int)($_GET['job'] ?? 0);
    $sql = 'SELECT a.id, a.status, a.cover_note, a.created_at, u.id user_id, u.name, u.email, u.phone, p.headline, p.about, p.college, p.education, p.grad_year, p.experience, p.skills, p.resume, p.resume_text, j.title, j.company, j.skills job_skills, j.description, j.experience job_experience
            FROM applications a JOIN users u ON u.id=a.user_id LEFT JOIN profiles p ON p.user_id=u.id JOIN jobs j ON j.id=a.job_id' . ($job ? ' WHERE a.job_id=?' : '') . ' ORDER BY a.created_at DESC';
    $s = db()->prepare($sql); $s->execute($job ? [$job] : []);
    $rows = $s->fetchAll();
    foreach ($rows as &$r) {
        $r['has_resume'] = !empty($r['resume']);
        $m = ats_score(['title' => $r['title'], 'description' => $r['description'], 'skills' => $r['job_skills'], 'experience' => $r['job_experience']], $r);
        $r['match'] = $m['score']; $r['tier'] = $m['tier']; $r['label'] = $m['label']; $r['matched'] = $m['matched']; $r['missing'] = $m['missing'];
        unset($r['resume'], $r['resume_text'], $r['about'], $r['description'], $r['job_skills'], $r['job_experience'], $r['experience']);
    }
    unset($r);
    if (($_GET['sort'] ?? 'match') === 'match') usort($rows, fn($a, $b) => $b['match'] <=> $a['match']);
    out(['applicants' => $rows]);

case 'set_status':
    need('admin'); $st = $t('status');
    if (!in_array($st, ['applied', 'shortlisted', 'rejected', 'hired'], true)) fail('Invalid status.');
    db()->prepare('UPDATE applications SET status=? WHERE id=?')->execute([$st, (int)($in['id'] ?? 0)]); out();

case 'contact':
    $name = $t('name'); $email = strtolower($t('email')); $phone = $t('phone'); $topic = $t('topic'); $msg = $t('message'); if ($t('company') !== '' || $t('role') !== '') $msg = 'Company: ' . $t('company') . ' | Role: ' . $t('role') . "\n" . $msg;
    if (strlen($name) < 2) fail('Enter your name.');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Enter a valid email address.');
    if (strlen($msg) < 10) fail('Write a few words about how we can help.');
    db()->exec('CREATE TABLE IF NOT EXISTS enquiries (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(120), email VARCHAR(160), phone VARCHAR(20), topic VARCHAR(40), message TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)');
    db()->prepare('INSERT INTO enquiries (name,email,phone,topic,message) VALUES (?,?,?,?,?)')->execute([$name, $email, $phone, $topic, mb_substr($msg, 0, 2000)]);
    out();

default: fail('Unknown action.', 404);
}

<?php
/* ATS match engine for Kaaval Jobs.
   Keyword based and fully explainable: every point of the score comes from a skill or keyword
   that is either found or missing in the candidate's profile + resume text.

   Score = 60% job skills found  +  20% other keywords in the job description
         + 10% experience level fit  +  10% profile completeness (resume, skills, headline)
   If a job lists no skills or no keywords, that weight moves to the other part. */

const ATS_EXP = ['Fresher', '0-1 years', '1-3 years', '3-5 years', '5+ years'];

/* Words that count as keywords when they appear in a job title or description. */
const ATS_DICT = [
    'php','mysql','sql','javascript','typescript','python','java','c++','c#','html','css','react','angular','vue','node.js','express',
    'laravel','codeigniter','wordpress','bootstrap','tailwind','jquery','ajax','json','rest api','api','git','github','linux','docker',
    'aws','azure','firebase','mongodb','postgresql','oracle','excel','power bi','tableau','pandas','numpy','machine learning','data analysis',
    'data structures','algorithms','oop','figma','photoshop','illustrator','canva','ui','ux','seo','social media','content writing',
    'email marketing','google analytics','tally','gst','accounting','communication','teamwork','leadership','problem solving',
    'time management','english','typing','crm','selenium','manual testing','automation testing','test cases','jira','agile','scrum',
    'android','kotlin','flutter','swift','ios','networking','cyber security','sales','lead generation','customer service','negotiation',
];

/* Different ways people write the same skill. alias => canonical word used in job posts. */
const ATS_ALIAS = [
    'js' => 'javascript', 'ecmascript' => 'javascript', 'nodejs' => 'node.js', 'node' => 'node.js', 'reactjs' => 'react', 'react.js' => 'react',
    'vuejs' => 'vue', 'vue.js' => 'vue', 'angularjs' => 'angular', 'html5' => 'html', 'css3' => 'css', 'ms excel' => 'excel',
    'microsoft excel' => 'excel', 'advanced excel' => 'excel', 'postgres' => 'postgresql', 'mongo' => 'mongodb', 'py' => 'python',
    'tailwindcss' => 'tailwind', 'communication skills' => 'communication', 'team work' => 'teamwork', 'team player' => 'teamwork',
    'problem-solving' => 'problem solving', 'restful api' => 'rest api', 'restful apis' => 'rest api', 'apis' => 'api', 'ml' => 'machine learning',
    'dsa' => 'data structures', 'object oriented programming' => 'oop', 'object-oriented' => 'oop', 'powerbi' => 'power bi', 'ui/ux' => 'ux',
    'ui design' => 'ui', 'ux design' => 'ux', 'search engine optimization' => 'seo', 'smm' => 'social media', 'testing' => 'manual testing',
];

const ATS_ACTION_VERBS = ['built','developed','designed','created','implemented','managed','led','improved','analysed','analyzed','tested','deployed',
    'optimised','optimized','organised','organized','presented','automated','reduced','increased','launched','maintained','wrote','delivered'];

function ats_norm(string $s): string {
    $s = mb_strtolower($s, 'UTF-8');
    $s = preg_replace('/[^a-z0-9+#.\/ \-]+/u', ' ', $s);
    $s = preg_replace('/(?<=\s)[.\/\-]+|[.\/\-]+(?=\s)/', ' ', ' ' . $s . ' ');
    return trim(preg_replace('/\s+/', ' ', $s));
}

/* Adds canonical names to the text whenever an alias is used, so "ReactJS" also counts as "react". */
function ats_expand(string $norm): string {
    $extra = [];
    foreach (ATS_ALIAS as $alias => $canon) {
        if (ats_has($norm, ats_norm($alias))) $extra[] = $canon;
    }
    return $extra ? $norm . ' ' . implode(' ', $extra) : $norm;
}

function ats_has(string $hay, string $needle): bool {
    if ($needle === '') return false;
    return (bool)preg_match('/(?<![a-z0-9+#.])' . preg_quote($needle, '/') . '(?![a-z0-9+#])/u', $hay);
}

function ats_corpus(array $p): string {
    $parts = [$p['skills'] ?? '', $p['headline'] ?? '', $p['about'] ?? '', $p['education'] ?? '', $p['resume_text'] ?? ''];
    return ats_expand(ats_norm(implode(' . ', $parts)));
}

function ats_label(int $score): array {
    if ($score >= 75) return ['Strong match', 'strong'];
    if ($score >= 50) return ['Good match', 'good'];
    if ($score >= 30) return ['Partial match', 'partial'];
    return ['Low match', 'low'];
}

/* Returns ['score'=>0-100, 'label', 'tier', 'matched'=>[], 'missing'=>[], 'keywords_hit'=>[], 'keywords_miss'=>[], 'parts'=>[...]] */
function ats_score(array $job, array $p, ?string $corpus = null): array {
    $corpus = $corpus ?? ats_corpus($p);

    $skills = [];
    foreach (explode(',', (string)($job['skills'] ?? '')) as $raw) {
        $raw = trim($raw); $n = ats_norm($raw);
        if ($n !== '') $skills[$n] = $raw;
    }
    $matched = []; $missing = [];
    foreach ($skills as $n => $raw) { if (ats_has($corpus, $n)) $matched[] = $raw; else $missing[] = $raw; }

    $jobText = ats_expand(ats_norm(($job['title'] ?? '') . ' . ' . ($job['description'] ?? '')));
    $kwHit = []; $kwMiss = [];
    foreach (ATS_DICT as $k) {
        if (isset($skills[$k]) || !ats_has($jobText, $k)) continue;
        if (ats_has($corpus, $k)) $kwHit[] = $k; else $kwMiss[] = $k;
    }
    $kwTotal = count($kwHit) + count($kwMiss);

    $skillPart = $skills ? count($matched) / count($skills) : null;
    $kwPart = $kwTotal ? count($kwHit) / $kwTotal : null;

    $ji = array_search($job['experience'] ?? 'Fresher', ATS_EXP, true); $ji = $ji === false ? 0 : $ji;
    $ci = array_search($p['experience'] ?? 'Fresher', ATS_EXP, true); $ci = $ci === false ? 0 : $ci;
    $gap = $ji - $ci;
    $expPart = $gap <= 0 ? 1.0 : ($gap === 1 ? 0.6 : ($gap === 2 ? 0.25 : 0.0));

    $compPart = (empty($p['resume']) ? 0 : 0.5) + (trim((string)($p['skills'] ?? '')) !== '' ? 0.25 : 0)
              + (trim((string)($p['headline'] ?? '') . (string)($p['about'] ?? '')) !== '' ? 0.25 : 0);

    $wSkill = 60; $wKw = 20;
    if ($skillPart === null && $kwPart === null) { $wSkill = 0; $wKw = 0; }
    elseif ($skillPart === null) { $wKw += $wSkill; $wSkill = 0; }
    elseif ($kwPart === null) { $wSkill += $wKw; $wKw = 0; }
    $wExp = 10; $wComp = 10;
    $total = $wSkill + $wKw + $wExp + $wComp;
    $got = $wSkill * ($skillPart ?? 0) + $wKw * ($kwPart ?? 0) + $wExp * $expPart + $wComp * $compPart;
    $score = (int)round($got / $total * 100);

    [$label, $tier] = ats_label($score);
    return [
        'score' => $score, 'label' => $label, 'tier' => $tier,
        'matched' => $matched, 'missing' => $missing,
        'keywords_hit' => $kwHit, 'keywords_miss' => $kwMiss,
        'parts' => [
            'skills' => $skillPart === null ? null : (int)round($skillPart * 100),
            'keywords' => $kwPart === null ? null : (int)round($kwPart * 100),
            'experience' => (int)round($expPart * 100),
            'profile' => (int)round($compPart * 100),
        ],
    ];
}

/* Structure checks that real ATS parsers care about. Returns list of ['level'=>pass|warn|fail,'label','hint']. */
function ats_checks(string $text): array {
    $t = trim($text); $low = mb_strtolower($t, 'UTF-8');
    $words = str_word_count(preg_replace('/[^A-Za-z0-9 ]+/', ' ', $t));
    $c = [];
    $add = function (string $level, string $label, string $hint) use (&$c) { $c[] = ['level' => $level, 'label' => $label, 'hint' => $hint]; };

    if (mb_strlen($t) < 120) {
        $add('fail', 'Text can be read', 'We could not read text from this file. It may be a scanned image or a design-tool export. Export it again as a text PDF or DOCX.');
        return $c;
    }
    $add('pass', 'Text can be read', $words . ' words found.');

    preg_match('/[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}/i', $t) ? $add('pass', 'Email address', 'Found in the text.') : $add('fail', 'Email address', 'Add your email in the header. Do not put it only inside an image.');
    preg_match('/(\+?\d[\d\s\-]{8,}\d)/', $t) ? $add('pass', 'Phone number', 'Found in the text.') : $add('warn', 'Phone number', 'Add a mobile number so recruiters can call you.');

    $sections = [
        'Education' => ['education', 'qualification', 'academic'],
        'Skills' => ['skills', 'technical skills', 'key skills'],
        'Projects or experience' => ['projects', 'project', 'experience', 'internship', 'work history'],
        'Summary' => ['summary', 'objective', 'profile', 'about me'],
    ];
    foreach ($sections as $label => $keys) {
        $found = false; foreach ($keys as $k) if (ats_has(ats_norm($t), $k)) { $found = true; break; }
        $found ? $add('pass', "$label section", 'Heading found.') : $add($label === 'Summary' ? 'warn' : 'fail', "$label section", "Add a clear \"$keys[0]\" heading. ATS software looks for standard headings.");
    }

    if ($words < 150) $add('warn', 'Length', 'Only ' . $words . ' words. Add project details and measurable results.');
    elseif ($words > 900) $add('warn', 'Length', $words . ' words is long. Keep a fresher resume to one or two pages.');
    else $add('pass', 'Length', 'Good length for a fresher resume.');

    $bullets = preg_match_all('/^\s*[\x{2022}\x{25CF}\x{25AA}\x{2023}\-\*]\s+/mu', $t);
    $verbs = 0; foreach (ATS_ACTION_VERBS as $v) if (ats_has($low, $v)) $verbs++;
    $verbs >= 3 ? $add('pass', 'Action verbs', 'Uses words like built, developed, managed.') : $add('warn', 'Action verbs', 'Start bullet points with verbs such as built, designed, tested, led.');
    $bullets >= 3 ? $add('pass', 'Bullet points', 'Easy to scan.') : $add('warn', 'Bullet points', 'Use short bullet points under projects and experience.');
    preg_match('/github\.com|linkedin\.com|portfolio|behance\.net/i', $t) ? $add('pass', 'Profile links', 'GitHub, LinkedIn or portfolio link found.') : $add('warn', 'Profile links', 'Add a GitHub, LinkedIn or portfolio link.');
    preg_match('/\d+\s?%|\d+\+|\b\d{2,}\b/', $t) ? $add('pass', 'Numbers and results', 'Includes figures that show impact.') : $add('warn', 'Numbers and results', 'Add numbers: users, marks, percentage improved, team size.');
    return $c;
}

/* Best-effort text from a DOCX on the server (PDF text is read in the browser). */
function ats_docx_text(string $path): string {
    if (!class_exists('ZipArchive')) return '';
    $z = new ZipArchive();
    if ($z->open($path) !== true) return '';
    $xml = $z->getFromName('word/document.xml'); $z->close();
    if (!$xml) return '';
    $xml = preg_replace('/<\/w:p>/', "\n", $xml);
    return trim(html_entity_decode(strip_tags($xml), ENT_QUOTES | ENT_XML1, 'UTF-8'));
}

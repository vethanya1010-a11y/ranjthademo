<?php
/* ---------- SETTINGS: change these for your server ---------- */
define('DB_HOST', 'localhost');
define('DB_NAME', 'jobportal');
define('DB_USER', 'root');
define('DB_PASS', '');
/* ------------------------------------------------------------ */
define('UPLOAD_DIR', __DIR__ . '/../uploads/resumes/');

session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax']);
session_start();

function db(): PDO {
    static $pdo = null;
    if (!$pdo) {
        try {
            $pdo = new PDO('mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4', DB_USER, DB_PASS, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
        } catch (PDOException $e) { fail('Database connection failed. Check api/config.php and import sql/database.sql', 500); }
    }
    return $pdo;
}
function out(array $d = []): void { echo json_encode(['ok' => true] + $d); exit; }
function fail(string $m, int $code = 400): void { http_response_code($code); header('Content-Type: application/json'); echo json_encode(['ok' => false, 'error' => $m]); exit; }
function me(): ?array { return $_SESSION['user'] ?? null; }
function need(string $role): array {
    $u = me();
    if (!$u) fail('Please log in to continue.', 401);
    if ($u['role'] !== $role) fail('Not allowed.', 403);
    return $u;
}

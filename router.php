<?php
declare(strict_types=1);

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
if ($path === '/') $path = '/index.html';
$privateFiles = [
    '/api.php', '/router.php', '/config.php', '/resources-seed.json',
];
if (in_array($path, $privateFiles, true) || str_starts_with($path, '/data/') || str_starts_with($path, '/.env')) {
    http_response_code(404);
    exit;
}
if (str_starts_with($path, '/api/') || preg_match('~^/uploads/[a-f0-9]{32}\.(?:jpg|png|webp)$~', $path)) {
    if (str_starts_with($path, '/uploads/')) $_GET['media'] = basename($path);
    require __DIR__ . '/api.php';
}
$file = realpath(__DIR__ . $path);
if ($file !== false && str_starts_with($file, realpath(__DIR__) . DIRECTORY_SEPARATOR) && is_file($file)) {
    return false;
}
http_response_code(404);
echo 'Not found.';

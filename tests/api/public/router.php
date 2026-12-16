<?php

// Router for PHP's built-in server: serve real files, send everything else (including /docs.jsonld) to Symfony.
if ('/' !== $_SERVER['SCRIPT_NAME'] && is_file(__DIR__.parse_url($_SERVER['REQUEST_URI'], \PHP_URL_PATH))) {
    return false;
}

$_SERVER['SCRIPT_FILENAME'] = __DIR__.'/index.php';
$_SERVER['SCRIPT_NAME'] = '/index.php';

require __DIR__.'/index.php';

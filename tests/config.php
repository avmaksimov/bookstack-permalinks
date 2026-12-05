<?php

require __DIR__ . '/../src/Config.php';
use Permalinks\Config;

$defaults = json_decode(file_get_contents(__DIR__ . '/../config.defaults.json'), true, 512, JSON_THROW_ON_ERROR);
$path = tempnam(sys_get_temp_dir(), 'bspl-config-');
$warnings = [];
$warn = static function (string $message) use (&$warnings): void { $warnings[] = $message; };
function check(bool $result): void { if (!$result) throw new RuntimeException('Config test failed'); }
try {
    foreach ([
        ['{}', $defaults, 0],
        ['{"usePermalinksInEditor":false,"other":42}', ['usePermalinksInEditor'=>false,'usePermalinksInAddressBar'=>false,'enableInlineLinkSearch'=>true], 0],
        ['{"usePermalinksInAddressBar":true}', ['usePermalinksInEditor'=>true,'usePermalinksInAddressBar'=>true,'enableInlineLinkSearch'=>true], 0],
        ['{"usePermalinksInAddressBar":"true"}', $defaults, 1],
        ['{"usePermalinksInEditor":null}', $defaults, 1],
        ['{"enableInlineLinkSearch":false}', array_replace($defaults, ['enableInlineLinkSearch'=>false]), 0],
        ['[]', $defaults, 1],
        ['{bad', $defaults, 1],
    ] as [$raw, $expected, $warningCount]) {
        $warnings = [];
        file_put_contents($path, $raw);
        check(Config::readOverrides($defaults, $path, $warn) === $expected);
        check(count($warnings) === $warningCount);
        check(file_get_contents($path) === $raw);
    }
} finally {
    unlink($path);
}
echo "Configuration tests passed\n";

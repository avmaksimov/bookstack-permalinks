<?php

namespace Permalinks;

final class Config
{
    public static function load(): array
    {
        $defaults = json_decode(file_get_contents(__DIR__ . '/../config.defaults.json'), true, 512, JSON_THROW_ON_ERROR);
        $path = theme_path('config/bookstack-permalinks.json');
        if (!$path || !file_exists($path)) {
            return $defaults;
        }

        return self::readOverrides($defaults, $path, static function (string $message): void {
            logger()->warning('BookStack Permalinks: ' . $message);
        });
    }

    public static function readOverrides(array $defaults, string $path, callable $warn): array
    {
        try {
            $raw = @file_get_contents($path);
            if ($raw === false) {
                throw new \RuntimeException('Unreadable configuration.');
            }
            $overrides = json_decode($raw, false, 512, JSON_THROW_ON_ERROR);
            if (!$overrides instanceof \stdClass) {
                throw new \RuntimeException('Configuration must be a JSON object.');
            }
        } catch (\Exception $e) {
            $warn('Cannot read user configuration; using defaults.');
            return $defaults;
        }

        foreach ($defaults as $key => $value) {
            if (!property_exists($overrides, $key)) {
                continue;
            }
            if (!is_bool($overrides->$key)) {
                $warn('Invalid boolean setting: ' . $key . '; using default.');
                continue;
            }
            $defaults[$key] = $overrides->$key;
        }
        return $defaults;
    }
}

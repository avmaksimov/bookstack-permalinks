<?php

namespace Permalinks;

use BookStack\Entities\Controllers\BookController;
use BookStack\Entities\Controllers\BookshelfController;
use BookStack\Entities\Controllers\ChapterController;
use BookStack\Entities\Controllers\PageController;
use BookStack\Entities\Models\Book;
use BookStack\Entities\Models\Bookshelf;
use BookStack\Entities\Models\Chapter;
use BookStack\Entities\Models\Entity;
use BookStack\Entities\Models\Page;
use BookStack\Permissions\Permission;

final class Permalinks
{
    public static function root(): string
    {
        return dirname(__DIR__);
    }

    public static function path(string $type, int $id): ?string
    {
        if ($id < 1) {
            return null;
        }

        return match ($type) {
            'bookshelf' => '/link-shelf/' . $id,
            'book' => '/link-book/' . $id,
            'chapter' => '/link-chapter/' . $id,
            'page' => '/link/' . $id,
            default => null,
        };
    }

    public static function parseId(string $id): ?int
    {
        if (!preg_match('/\A[1-9][0-9]*\z/', $id)) {
            return null;
        }
        $value = filter_var($id, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        return $value === false ? null : $value;
    }

    public static function forBreadcrumbs(array $crumbs, ?string $action): ?string
    {
        // Breadcrumbs are also used on edit, move, copy, and permissions screens.
        // Only add the control on the native entity show routes.
        $expectedClass = match ($action) {
            BookshelfController::class . '@show' => Bookshelf::class,
            BookController::class . '@show' => Book::class,
            ChapterController::class . '@show' => Chapter::class,
            PageController::class . '@show' => Page::class,
            default => null,
        };
        $entity = end($crumbs);
        if ($expectedClass === null || !$entity instanceof Entity || !$entity instanceof $expectedClass) {
            return null;
        }
        if (!userCan(Permission::View, $entity) || ($entity instanceof Page && $entity->draft)) {
            return null;
        }
        if ($entity instanceof Page) {
            return $entity->getPermalink();
        }
        $path = self::path($entity->getType(), (int) $entity->id);
        return $path === null ? null : url($path);
    }

    public static function messages(): array
    {
        $language = strtolower(explode('-', str_replace('_', '-', user()->getLocale()->htmlLang()))[0]);
        $en = require self::root() . '/lang/en/messages.php';
        return $language === 'ru' ? array_replace($en, require self::root() . '/lang/ru/messages.php') : $en;
    }
}

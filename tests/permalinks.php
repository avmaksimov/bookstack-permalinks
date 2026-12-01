<?php
// Standalone tests of module behavior with representative BookStack/Laravel stubs.
namespace BookStack\Entities\Models {
    abstract class Entity {
        public function __construct(public int $id, public string $currentUrl, public bool $visible = true) {}
        public function getType(): string { return strtolower((new \ReflectionClass($this))->getShortName()); }
        public function getUrl(): string { return $this->currentUrl; }
    }
    class Bookshelf extends Entity {}
    class Book extends Entity {}
    class Chapter extends Entity {}
    class Page extends Entity {
        public bool $draft = false;
        public function getPermalink(): string { return \url('/link/' . $this->id); }
    }
}
namespace BookStack\Entities\Queries {
    class EntityQueries {
        public array $records = [];
        public function findVisibleById(string $type, int $id): ?\BookStack\Entities\Models\Entity {
            $record = $this->records[$type][$id] ?? null;
            return $record && $record->visible ? $record : null;
        }
    }
}
namespace BookStack\Permissions { enum Permission { case View; } }
namespace BookStack\Http { class Controller {} }
namespace Illuminate\Http {
    class RedirectResponse {
        public array $headers = [];
        public function __construct(public string $url, public int $status) {}
        public function header(string $name, string $value): self { $this->headers[$name] = $value; return $this; }
    }
}
namespace {
    use BookStack\Entities\Models\{Book, Bookshelf, Chapter, Page};
    use BookStack\Entities\Queries\EntityQueries;
    use Permalinks\{Permalinks, PermalinkController};
    class TestHttpException extends \RuntimeException {}
    function url(string $path): string { return 'https://example.test/kb' . $path; }
    function userCan($permission, $entity): bool { return $entity->visible; }
    function abort_if(bool $condition, int $code): void { if ($condition) throw new TestHttpException('', $code); }
    function redirect(string $url, int $status): \Illuminate\Http\RedirectResponse { return new \Illuminate\Http\RedirectResponse($url, $status); }
    function check(bool $condition, string $message): void { if (!$condition) throw new \RuntimeException($message); }
    function notFound(callable $callback): void {
        try { $callback(); } catch (TestHttpException $e) { check($e->getCode() === 404, 'Expected 404'); return; }
        throw new \RuntimeException('Missing 404');
    }
    require __DIR__ . '/../src/Permalinks.php';
    require __DIR__ . '/../src/PermalinkController.php';
    $cases = [
        ['bookshelf', 'BookshelfController', 'shelf', new Bookshelf(12, url('/shelves/example')), '/link-shelf/12'],
        ['book', 'BookController', 'book', new Book(42, url('/books/example')), '/link-book/42'],
        ['chapter', 'ChapterController', 'chapter', new Chapter(87, url('/books/example/chapter/current')), '/link-chapter/87'],
        ['page', 'PageController', null, new Page(123, url('/books/example/page/current')), '/link/123'],
    ];
    $queries = new EntityQueries();
    $controller = new PermalinkController();
    foreach ($cases as [$type, $class, $method, $entity, $path]) {
        $action = 'BookStack\\Entities\\Controllers\\' . $class . '@show';
        check(Permalinks::path($type, $entity->id) === $path, 'Path ' . $type);
        check(Permalinks::forBreadcrumbs([null, $entity], $action) === url($path), 'Breadcrumb ' . $type);
        check(Permalinks::forBreadcrumbs([$entity], str_replace('@show', '@edit', $action)) === null, 'Edit page');
        check(Permalinks::forBreadcrumbs([$entity, 'Edit'], $action) === null, 'Non-entity breadcrumb');
        if ($method !== null) {
            $queries->records[$type][$entity->id] = $entity;
            $response = $controller->$method($queries, (string)$entity->id);
            check($response->status === 302 && $response->url === $entity->currentUrl, 'Redirect ' . $type);
            check($response->headers['Cache-Control'] === 'private, no-store', 'Cache control');
            $entity->currentUrl = url('/renamed');
            check($controller->$method($queries, (string)$entity->id)->url === url('/renamed'), 'Rename');
            notFound(fn() => $controller->$method($queries, '999'));
            notFound(fn() => $controller->$method($queries, '99999999999999999999999999999999'));
            notFound(fn() => $controller->$method($queries, 'abc'));
        }
        $entity->visible = false;
        check(Permalinks::forBreadcrumbs([$entity], $action) === null, 'Hidden breadcrumb');
        if ($method !== null) notFound(fn() => $controller->$method($queries, (string)$entity->id));
    }
    $page = new Page(1, url('/draft'));
    $page->draft = true;
    check(Permalinks::forBreadcrumbs([$page], 'BookStack\\Entities\\Controllers\\PageController@show') === null, 'Draft');
    foreach (['0', '01', '-1', '+1', '1.5', '1e2', '1 ', '', '99999999999999999999999999999'] as $bad) {
        check(Permalinks::parseId($bad) === null, 'Invalid ID ' . $bad);
    }
    check(Permalinks::parseId('123') === 123, 'Valid ID');
    check(Permalinks::path('unknown', 1) === null && Permalinks::path('page', 0) === null, 'Invalid path');
    echo "PHP standalone tests passed\n";
}

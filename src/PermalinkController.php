<?php

namespace Permalinks;

use BookStack\Entities\Queries\EntityQueries;
use BookStack\Http\Controller;
use Illuminate\Http\RedirectResponse;

final class PermalinkController extends Controller
{
    public function shelf(EntityQueries $queries, string $id): RedirectResponse
    {
        return $this->resolve($queries, 'bookshelf', $id);
    }

    public function book(EntityQueries $queries, string $id): RedirectResponse
    {
        return $this->resolve($queries, 'book', $id);
    }

    public function chapter(EntityQueries $queries, string $id): RedirectResponse
    {
        return $this->resolve($queries, 'chapter', $id);
    }

    private function resolve(EntityQueries $queries, string $type, string $id): RedirectResponse
    {
        $id = Permalinks::parseId($id);
        abort_if($id === null, 404);
        $entity = $queries->findVisibleById($type, $id);
        // Hidden, deleted and missing entities are indistinguishable to the caller.
        abort_if($entity === null, 404);
        return redirect($entity->getUrl(), 302)->header('Cache-Control', 'private, no-store');
    }
}

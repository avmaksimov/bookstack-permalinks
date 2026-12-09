<?php

namespace Permalinks;

use BookStack\Entities\Models\Page;
use BookStack\Entities\Queries\EntityQueries;
use BookStack\Http\Controller;
use BookStack\Exceptions\NotFoundException;
use BookStack\Permissions\Permission;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Resolve only local entity paths using BookStack's permission-aware queries. */
final class LinkLookupController extends Controller
{
    public function lookup(Request $request, EntityQueries $queries): JsonResponse
    {
        $path = $request->query('path');
        if (!is_string($path) || strlen($path) > 2048) {
            return $this->result(null);
        }
        $segments = array_map('rawurldecode', explode('/', trim($path, '/')));
        foreach ($segments as $segment) {
            if ($segment === '' || $segment === '.' || $segment === '..'
                || str_contains($segment, '/') || str_contains($segment, '\\') || preg_match('/[\x00-\x1f\x7f]/', $segment)) {
                return $this->result(null);
            }
        }
        $entity = null;
        $type = match ($segments[0]) {
            'link' => 'page', 'link-shelf' => 'bookshelf',
            'link-book' => 'book', 'link-chapter' => 'chapter',
            default => null,
        };
        try {
            if ($type !== null && count($segments) === 2) {
                $id = Permalinks::parseId($segments[1]);
                $entity = $id === null ? null : $queries->findVisibleById($type, $id);
            } elseif (count($segments) === 2 && $segments[0] === 'shelves') {
                $entity = $queries->shelves->findVisibleBySlugOrFail($segments[1]);
            } elseif (count($segments) === 2 && $segments[0] === 'books') {
                $entity = $queries->books->findVisibleBySlugOrFail($segments[1]);
            } elseif (count($segments) === 4 && $segments[0] === 'books') {
                $entity = match ($segments[2]) {
                    'chapter' => $queries->chapters->findVisibleBySlugsOrFail($segments[1], $segments[3]),
                    'page' => $queries->pages->findVisibleBySlugsOrFail($segments[1], $segments[3]),
                    default => null,
                };
            }
        } catch (NotFoundException | ModelNotFoundException) {
            // Return the same result for unknown and inaccessible objects.
        }
        if (!$entity || !userCan(Permission::View, $entity) || ($entity instanceof Page && $entity->draft)) {
            return $this->result(null);
        }
        $type = $entity->getType();
        $path = Permalinks::path($type, (int) $entity->id);
        if ($path === null) return $this->result(null);
        return $this->result([
            'type' => $type, 'id' => (int) $entity->id,
            'name' => $entity->name, 'link' => $entity->getUrl(),
        ]);
    }

    private function result(?array $entity): JsonResponse
    {
        return response()->json(['entity' => $entity])->header('Cache-Control', 'private, no-store');
    }
}

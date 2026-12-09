<?php

use BookStack\Facades\Theme;
use BookStack\Theming\ThemeEvents;
use BookStack\Theming\ThemeViews;
use Illuminate\Routing\Router;
use Permalinks\PermalinkController;
use Permalinks\LinkLookupController;

require_once __DIR__ . '/src/Permalinks.php';
require_once __DIR__ . '/src/Config.php';
require_once __DIR__ . '/src/PermalinkController.php';
require_once __DIR__ . '/src/LinkLookupController.php';

Theme::listen(ThemeEvents::ROUTES_REGISTER_WEB_AUTH, function (Router $router): void {
    $router->get('/link-shelf/{id}', [PermalinkController::class, 'shelf'])->where('id', '[1-9][0-9]*');
    $router->get('/link-book/{id}', [PermalinkController::class, 'book'])->where('id', '[1-9][0-9]*');
    $router->get('/link-chapter/{id}', [PermalinkController::class, 'chapter'])->where('id', '[1-9][0-9]*');
    $router->get('/permalinks/lookup', [LinkLookupController::class, 'lookup']);
});

Theme::listen(ThemeEvents::THEME_REGISTER_VIEWS, function (ThemeViews $views): void {
    $views->renderAfter('entities.breadcrumbs', 'permalinks.copy');
    $views->renderAfter('entities.selector-popup', 'permalinks.editor');
});

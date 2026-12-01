# BookStack Permalinks

[Русский](README.ru.md)

Copy permanent links to BookStack shelves, books, chapters and pages using the link icon next to the breadcrumb navigation. Links continue to resolve when the item is renamed or moved, as long as its ID and type remain unchanged.

## Features

- One-click copy from the breadcrumb navigation, including when it wraps onto multiple lines.
- Native page permalinks; additional ID-based links for shelves, books and chapters.
- English and Russian, with English fallback; native light and dark styling.
- Available to users who can view the item, including guests of public instances.
- No settings, core modifications, database migrations or external dependencies.

| Content | Example path |
| --- | --- |
| Shelf | `/link-shelf/12` |
| Book | `/link-book/42` |
| Chapter | `/link-chapter/87` |
| Page | `/link/123` (native BookStack link) |

## Requirements

BookStack with Theme System Modules support and an active theme. Designed against the BookStack 26.09.3 source. Verify on a test instance before deploying to production.

## Install or update

Back up the active theme and database. See [Applying themes and hacks](https://www.bookstackapp.com/hacks/applying/). From the BookStack application directory, as the application user, install the module ZIP (not the automatically generated GitHub source archive):

```sh
php artisan bookstack:install-module /path/to/bookstack-permalinks.zip
```

For LinuxServer.io Docker (adapt names and paths to your environment):

```sh
docker exec -it -u abc -w /app/www bookstack php artisan bookstack:install-module /tmp/bookstack-permalinks.zip
```

Choose **Replace existing module** when updating. If necessary, clear compiled views with `php artisan view:clear`. If you previously added a custom copy-permalink script in Custom HTML Head Content, remove just that script to avoid duplicate controls.

## Usage

Open a shelf, book, chapter or published page and click the link icon at the right of the breadcrumb navigation. Paste the copied link into a message, task or document. Access is still controlled by BookStack. On clipboard failure, a manual copy prompt is provided.

## Security and limitations

The module registers authenticated web routes (including public guest access when enabled) and uses native visible-entity queries. Hidden, deleted and missing items return 404. New routes use non-cacheable temporary redirects to the current URL; the native page route is unchanged. The added link formats require the module to remain installed. Deleting, duplicating, converting or importing content into another instance may change IDs or types. The module does not change the editor's link picker or BookStack's internal reference tracking. It does not rewrite existing links or guarantee that other modules recognize the new link formats.

## Related Modules

- [BookStack DOCX Export](https://github.com/avmaksimov/bookstack-export-docx) — adds Microsoft Word (.docx) export.
- [BookStack Export Menu](https://github.com/avmaksimov/bookstack-export-menu) — personalize the native export menu.

These modules can be used independently.

## Uninstall

Move `bookstack-permalinks` out of the active theme's `modules/` directory, then run `php artisan view:clear` if needed. Module-provided links stop resolving; native page permalinks remain available. No database changes or module-specific settings need to be removed.

## Development

```sh
php tests/permalinks.php
node --check assets/permalinks.js
python3 tests/browser.py
python3 scripts/package.py
```

The PHP test uses standalone stubs and the browser test requires Playwright and Chromium (`CHROMIUM` can override the binary path). These are not full BookStack integration tests. See `tests/integration.md` for the integration checklist. Tests and build scripts are not included in the installation ZIP.

## License

MIT. This independent module is not affiliated with the BookStack project.

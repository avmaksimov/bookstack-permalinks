# BookStack Permalinks

[Русский](README.ru.md)

Copy permanent links to BookStack shelves, books, chapters and pages using the link icon next to the breadcrumb navigation. Links continue to resolve when the item is renamed or moved, as long as its ID and type remain unchanged.

## Features

- One-click copy from the breadcrumb navigation, including when it wraps onto multiple lines.
- Native page permalinks; additional ID-based links for shelves, books and chapters.
- English and Russian, with English fallback; native light and dark styling.
- Available to users who can view the item, including guests of public instances.
- Permanent links from the native page editor link picker (WYSIWYG and Markdown).
- Permanent URLs in the browser address bar (experimental; enabled by default).
- Inline entity and URL search in the native Lexical and TinyMCE WYSIWYG link dialogs, with icons, paths, persistent selection and a clear URL button.
- No core modifications, database migrations or external dependencies.

All three configurable features are enabled out of the box. No additional configuration is required.

| Content | Example path |
| --- | --- |
| Shelf | `/link-shelf/12` |
| Book | `/link-book/42` |
| Chapter | `/link-chapter/87` |
| Page | `/link/123` (native BookStack link) |

## Requirements

BookStack with Theme System Modules support and an active theme. Developed against BookStack 26.09.3 and reviewed against the BookStack 26.12 source, including the native TinyMCE link dialog. Browser fixtures and configuration tests cover the module changes; verify on a running test instance before deploying to production.

## Install or update

Back up the active theme and database. See [Applying themes and hacks](https://www.bookstackapp.com/hacks/applying/). From the BookStack application directory, as the application user, install the module ZIP (not the automatically generated GitHub source archive):

```sh
php artisan bookstack:install-module https://github.com/avmaksimov/bookstack-permalinks/releases/latest/download/bookstack-permalinks.zip
```

For LinuxServer.io Docker (adapt names and paths to your environment):

```sh
docker exec -it -u abc -w /app/www bookstack php artisan bookstack:install-module /tmp/bookstack-permalinks.zip
```

Choose **Replace existing module** when updating. If necessary, clear compiled views with `php artisan view:clear`. If you previously added a custom copy-permalink script in Custom HTML Head Content, remove just that script to avoid duplicate controls.

## Usage

Open a shelf, book, chapter or published page and click the link icon at the right of the breadcrumb navigation. Paste the copied link into a message, task or document. Access is still controlled by BookStack. On clipboard failure, a manual copy prompt is provided.

## Configuration

No additional configuration is required after installation. All three options in `config.defaults.json` are enabled by default:

```json
{
  "usePermalinksInEditor": true,
  "usePermalinksInAddressBar": true,
  "enableInlineLinkSearch": true
}
```

To override the defaults, create or edit `config/bookstack-permalinks.json` in the active theme directory (e.g. `themes/custom/config/bookstack-permalinks.json`, **outside** `modules/`). For example, to disable address bar rewriting:

```json
{
  "usePermalinksInAddressBar": false
}
```

Missing keys use the shipped defaults. Invalid values use defaults and log a warning. The module never writes the user configuration; replacing the module preserves it. From version 1.2.6, address bar rewriting is enabled by default, including on existing installations where the option was not explicitly set. An explicitly configured `false` remains `false` after updating.

The editor option changes the URL returned by the native link picker in page edit/draft screens (including Ctrl+Shift+K and the browse action in the link dialog). Other selector operations are unchanged. Inline search extends the native WYSIWYG URL field using the same permission-aware search endpoint; the native browse button and manual URL entry remain available. Type two or more characters for entity results, paste an ordinary or permanent URL from the same instance to find its entity, or type # for current-page headings in Lexical. URL fragments are preserved when selecting a resolved entity. The results panel reserves its full height, including during loading or when no results are found. Selecting an item retains the list and highlights the selected item. Use the clear button to reset the URL and search without changing the display text or title. Arrow keys select a result, Enter chooses it, and Escape clears suggestions. TinyMCE retains its native anchor picker and URL suggestions outside entity searches; native URL changes without DOM input events also enter the module's search flow. When a native suggestion resolves to a visible entity, the module selects it and fills the link fields using the same rules as inline selection. If permanent links in the editor are disabled, inline search returns ordinary entity URLs. Set `enableInlineLinkSearch` to false to restore native heading suggestions. The address bar option uses `history.replaceState` after load on entity show screens, preserves fragments and skips URLs with query parameters. It does not rewrite lists or navigation links.

## Security and limitations

The module registers authenticated web routes (including public guest access when enabled) and uses native visible-entity queries. Hidden, deleted and missing items return 404 on permalink redirects. The URL lookup accepts only supported same-instance entity paths and resolves visible entities, without fetching arbitrary URLs. Lookup by obsolete slugs is not supported. New permalink routes use non-cacheable temporary redirects to the current URL; the native page route is unchanged. The added link formats require the module to remain installed. Deleting, duplicating, converting or importing content into another instance may change IDs or types. BookStack 26.09.3 recognizes native page permalinks in its reference parser, but not the new shelf, book or chapter formats. These links resolve normally but will not appear in native backlink tracking. Copying content can retain references to original objects; do not assume links are remapped. The editor integration wraps the native selector's show method on page edit screens and depends on its current call signature. The address bar option is experimental: relative URLs and scripts that use the current URL may behave differently. Disable the options independently if needed. Inline search depends on the native WYSIWYG dialog markup and selector response format. No existing links are rewritten.

## Related Modules

- [BookStack DOCX Export](https://github.com/avmaksimov/bookstack-export-docx) — adds Microsoft Word (.docx) export.
- [BookStack Export Menu](https://github.com/avmaksimov/bookstack-export-menu) — personalize the native export menu.

These modules can be used independently.

## Uninstall

Move `bookstack-permalinks` out of the active theme's `modules/` directory, then run `php artisan view:clear` if needed. Module-provided links stop resolving; native page permalinks remain available. No database changes need to be removed. The optional theme configuration remains for future installation.

## Development

```sh
php tests/permalinks.php
php tests/config.php
node --check assets/permalinks.js
node --check assets/editor.js
node --check assets/inline-search.js
python3 tests/browser.py
python3 tests/editor-browser.py
python3 tests/inline-browser.py
python3 tests/tinymce-browser.py
python3 scripts/package.py
```

The PHP test uses standalone stubs and the browser test requires Playwright and Chromium (`CHROMIUM` can override the binary path). These are not full BookStack integration tests. See `tests/integration.md` for the integration checklist. Tests and build scripts are not included in the installation ZIP.

## License

MIT. This independent module is not affiliated with the BookStack project.

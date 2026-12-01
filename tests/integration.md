# Integration checklist (disposable BookStack instance)

Test against the deployed BookStack version before release. Do not create test users or delete fixtures in production.

1. Install the module through `bookstack:install-module`; confirm all three new routes and the existing native page route with `php artisan route:list --path=link`.
2. Open a shelf, book, chapter and page as an admin and as a restricted viewer without notification permissions. Confirm exactly one breadcrumb button, copy each address and check 302 and the correct destination. Check native `/link/{id}` remains unchanged.
3. Rename each fixture and move a chapter/page to another book. Verify previously copied URLs redirect to the current URLs. Test the application's configured base URL and a subdirectory instance if available.
4. Restrict the visibility of a shelf, book and chapter individually. As a user denied access, compare the link response for each restricted ID with a missing ID. Both should be 404, with no Location header identifying the hidden entity. Test soft-deleted fixtures, wrong-type IDs, oversized IDs and malformed paths.
5. Test signed-out users with public access disabled (login redirect) and enabled (only permitted objects resolve). Verify new successful redirects have Cache-Control including `no-store`.
6. Check light and dark modes, English and Russian, desktop and mobile, long/multiline breadcrumbs, keyboard Tab/Enter, sibling breadcrumb dropdowns, and clipboard success/failure. Check edit, move, copy, permissions and other non-show screens have no button.
7. With DOCX Export and Export Menu installed, check all three modules still work independently. Disable only the old custom permalink snippet to avoid a duplicate control.
8. Remove the module from the active theme, clear views, and confirm the native page link still works and the new button is absent.

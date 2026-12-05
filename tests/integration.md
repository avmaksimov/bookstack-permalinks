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

9. With `usePermalinksInEditor` enabled, edit a page and a draft. Use the native link dialog browse action and Ctrl+Shift+K, selecting all four types, by double-click and by Select. Save and reopen. Check Markdown if used. Verify manually entered/external links and non-link selectors are unchanged. Check native page backlinks; shelf/book/chapter backlinks are not supported. Check copied content still points to the intended targets. Disable the option and confirm native URLs are restored for new insertions.
10. Enable `usePermalinksInAddressBar` in the external config. Test all four show pages, reload, back/forward, direct permalinks with fragments, query-bearing URLs (unchanged), editing, chapter/book searches, breadcrumb dropdowns, comments, attachments and relative links. Disable if anything breaks. Check that the config is preserved during module replacement.

11. In both native WYSIWYG link dialogs (Lexical and legacy TinyMCE), type a multi-word search (including Cyrillic text) and check all four entity types, icons and paths, keyboard navigation and mouse selection, external URLs, current-page headings (including generated anchors), the native browse button, and the saved link after reopening the page. Check restricted users, dark mode and a narrow viewport. Toggle `enableInlineLinkSearch` and `usePermalinksInEditor` independently; verify the user configuration survives replacement.

12. In TinyMCE, test typing spaces, selecting an entity, saving the page, opening a second link dialog, using the native anchor picker and browsing for links. Confirm the image/media dialogs are unaffected.

13. In both WYSIWYG dialogs, compare the dialog position and result panel height before typing, while loading, with one/many/zero results and after clearing the URL field. Test Space inside and at the end of multi-word TinyMCE queries, including replacement of selected text. Check that the result list scrolls without moving the surrounding dialog.

14. In TinyMCE 6.8.4, type `API `, wait for the results, then type a second word. The trailing space must remain visible after the pause. Compare the panel computed height before and after the search with the native skin loaded; the dialog must not move.

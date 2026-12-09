# Changelog

## 1.2.6

- Enable all three configuration options by default, including permanent URLs in the browser address bar. Preserve explicit theme configuration overrides.
- Handle native TinyMCE URL changes through the dialog's existing `onChange` callback, including selections that do not emit DOM input events. Reuse the inline URL lookup and selection logic without duplicate requests.
- Preserve the original TinyMCE callback, custom display text, titles and external URLs.
- Review compatibility with the BookStack 26.12 source and update both READMEs.
- Extend configuration and browser fixture regression tests. Live BookStack validation is required before release.

## 1.2.5

- Add a clear URL button to both native WYSIWYG link dialogs without resetting the display text or title.
- Remove the redundant selected-link preview and suppress overlapping TinyMCE suggestions for empty and short entity queries.

## 1.2.4

- Stabilize the inline search layout in both editors and keep the result panel aligned with the URL input.
- Retain the result list and selection after choosing an entity.
- Add permission-aware lookup of ordinary and permanent BookStack URLs, preserving fragments.
- Update automatically filled text and title when selecting a different entity while preserving custom values.

## 1.2.3

- Prevent TinyMCE URL normalization from removing spaces between search words.
- Override the TinyMCE skin reset for a stable, scrollable results panel.
- Add regression coverage for native trim-on-input and late-loaded skin styles.

## 1.2.2

- Fix Space key handling in the TinyMCE URL field before native delegated keyboard handlers.
- Reserve a fixed-height search results panel to prevent the link dialog from jumping.
- Show search status messages and keep keyboard scrolling inside the results panel.

## 1.2.1

- Fix inline link search in the legacy TinyMCE WYSIWYG editor using its native link dialog.
- Allow multi-word queries and show entity icons and paths below the URL field.
- Preserve the native browse button, anchor picker and manual URL entry.

## 1.2.0

- Add inline knowledge base search to the native WYSIWYG link dialog, with entity icons and paths.
- Preserve current-page heading suggestions, external URLs and the existing browse button.
- Add keyboard navigation and an independent configuration option.

## 1.1.0

- Use permanent URLs when inserting links through the native editor link picker.
- Add optional permanent URLs in the browser address bar, disabled by default.
- Preserve URL fragments and browser history state.
- Add persistent theme-level configuration with module defaults.

## 1.0.1

- Improved the permalink button appearance, including icon size, circular background, hover and active states.

## 1.0.0

- Initial release: copy permanent links to BookStack shelves, books, chapters and pages.

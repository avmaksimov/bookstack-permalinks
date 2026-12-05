# Changelog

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

// Shared inline search for the native Lexical and TinyMCE link dialogs.
const inlineMounted = new WeakSet();
let inlineSequence = 0;
const tinySearchInputs = new WeakMap();

// TinyMCE 6.8.4's urlinput handler calls trim() on every input event.
// A trailing space is an unfinished search word, not a finished URL.
// Stop only those intermediate input events before Alloy normalizes them;
// the next non-space character is processed normally by the native field.
window.addEventListener('input', event => {
    const input = event.target;
    const search = tinySearchInputs.get(input);
    if (!search || event.isComposing) return;
    const value = input.value;
    const term = value.trim();
    if (value === term || isInlineUrl(term) || term.startsWith('#')) return;
    event.stopImmediatePropagation();
    search();
}, true);

function isInlineUrl(term) {
    return /^(?:[a-z][a-z\d+.-]*:|\/|\.\.?\/|\?)/i.test(term)
        || /^[^\s/]+\.[a-z\d-]{2,}(?:[/:?#].*)?$/i.test(term);
}

// TinyMCE's delegated keyboard handler can consume Space before the input's
// own listener runs. Intercept only unmodified Space on a mounted URL field,
// at window capture, and insert a literal character into the current selection.
window.addEventListener('keydown', event => {
    const input = event.target;
    if (!tinySearchInputs.has(input) || event.key !== ' ' || event.isComposing
        || event.ctrlKey || event.altKey || event.metaKey || input.disabled || input.readOnly) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    input.setRangeText(' ', start, end, 'end');
    input.dispatchEvent(new InputEvent('input', {bubbles: true, inputType: 'insertText', data: ' '}));
}, true);

function mountInlineSearch(input, tinyDialog = null) {
    if (inlineMounted.has(input)) return;
    const container = input.closest(tinyDialog ? '.tox-form__group' : '.editor-link-field-container');
    const form = input.closest('form');
    const datalist = document.getElementById(input.getAttribute('list') || '');
    const template = document.getElementById('bspl-inline-icons');
    if (!container || (!tinyDialog && (!form || !datalist)) || !template || !window.$http?.get) return;
    if (tinyDialog) {
        input.type = 'text'; // Allow ordinary search text, including spaces.
        tinySearchInputs.set(input, search);
    }
    inlineMounted.add(input);
    input.removeAttribute('list'); // Native datalist cannot display icons and paths.
    const list = document.createElement('div');
    list.className = 'bspl-inline-results';
    list.id = `bspl-inline-results-${++inlineSequence}`;
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', inlineMessages.search_results);
    list.hidden = true;
    const panel = document.createElement('div');
    panel.className = 'bspl-inline-panel';
    const status = document.createElement('div');
    status.className = 'bspl-inline-status';
    status.setAttribute('role', 'status');
    panel.append(status, list);
    container.append(panel);
    function setStatus(message) {
        status.textContent = message;
        status.hidden = !message;
    }
    setStatus(inlineMessages.search_hint);
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', list.id);
    input.setAttribute('aria-expanded', 'false');
    let generation = 0, timer, active = -1, items = [];

    function suppressNative(active) {
        if (tinyDialog) document.body.classList.toggle('bspl-tiny-search-active', active);
    }
    function close() {
        suppressNative(false);
        generation++;
        clearTimeout(timer);
        list.hidden = true;
        list.replaceChildren();
        setStatus(inlineMessages.search_hint);
        items = [];
        active = -1;
        input.setAttribute('aria-expanded', 'false');
        input.removeAttribute('aria-activedescendant');
    }
    function updateActive(index) {
        active = index;
        for (const [i, node] of [...list.children].entries()) {
            node.setAttribute('aria-selected', String(i === active));
        }
        if (active >= 0) {
            const node = list.children[active];
            input.setAttribute('aria-activedescendant', node.id);
            // Scroll only the result list, never the surrounding modal/page.
            const itemRect = node.getBoundingClientRect();
            const listRect = list.getBoundingClientRect();
            if (itemRect.top < listRect.top) list.scrollTop -= listRect.top - itemRect.top;
            else if (itemRect.bottom > listRect.bottom) list.scrollTop += itemRect.bottom - listRect.bottom;
        } else input.removeAttribute('aria-activedescendant');
    }
    function choose(item) {
        const previousQuery = input.value;
        close();
        if (item.type === 'heading') {
            // Native LinkField maps this option key to its Lexical heading node,
            // generates an anchor if needed and fills the form itself.
            input.value = item.key;
            input.dispatchEvent(new Event('input', {bubbles: true}));
            return;
        }
        const entity = usePermalinksInEditor ? permanentEntity(item) : item;
        if (tinyDialog) {
            const data = tinyDialog.getData();
            const updates = {url: {value: entity.link, meta: {text: entity.name, title: entity.name}}};
            // TinyMCE may auto-fill the display text with the typed URL/query.
            if (typeof data.text === 'string' && (!data.text || (!tinyDialog.bsplInitialText && data.text === previousQuery))) updates.text = entity.name;
            if (typeof data.title === 'string' && !data.title) updates.title = entity.name;
            tinyDialog.setData(updates);
            return;
        }
        input.value = entity.link;
        input.dispatchEvent(new Event('change', {bubbles: true}));
        for (const name of ['text', 'title']) {
            const field = form.elements.namedItem(name);
            if (field && !field.value) {
                field.value = entity.name;
                field.dispatchEvent(new Event('change', {bubbles: true}));
            }
        }
    }
    function show(results, emptyMessage = inlineMessages.search_hint) {
        list.replaceChildren();
        items = results;
        active = -1;
        input.removeAttribute('aria-activedescendant');
        for (const [i, item] of items.entries()) {
            const row = document.createElement('div');
            row.className = 'bspl-inline-item';
            row.id = `${list.id}-${i}`;
            row.setAttribute('role', 'option');
            row.setAttribute('aria-selected', 'false');
            const icon = template.content.querySelector(`[data-bspl-icon="${item.type}"]`);
            if (icon) row.append(icon.cloneNode(true));
            const content = document.createElement('span');
            content.className = 'bspl-inline-content';
            const title = document.createElement('span');
            title.className = 'bspl-inline-name';
            title.textContent = item.name;
            content.append(title);
            if (item.path) {
                const path = document.createElement('small');
                path.className = 'bspl-inline-path';
                path.textContent = item.path;
                content.append(path);
            }
            row.append(content);
            row.addEventListener('mousedown', e => e.preventDefault());
            row.addEventListener('click', () => choose(item));
            list.append(row);
        }
        list.hidden = !items.length;
        list.scrollTop = 0;
        setStatus(items.length ? '' : emptyMessage);
        input.setAttribute('aria-expanded', String(!!items.length));
    }
    function headings(term) {
        if (!datalist) return []; // TinyMCE retains its own anchor picker.
        const filter = term.replace(/^#/, '').trim().toLocaleLowerCase();
        return [...datalist.options].filter(o => o.value && (o.label || o.textContent).toLocaleLowerCase().includes(filter))
            .slice(0, 10).map(o => ({type: 'heading', key: o.value, name: o.label || o.textContent, path: inlineMessages.current_heading}));
    }
    function parseResults(html) {
        if (typeof html !== 'string') return [];
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const results = [];
        for (const a of doc.querySelectorAll('a.entity-list-item[data-entity-type][data-entity-id]')) {
            const type = a.dataset.entityType;
            const id = Number(a.dataset.entityId);
            const name = a.querySelector('.entity-list-item-name')?.textContent?.trim();
            if (!['bookshelf', 'book', 'chapter', 'page'].includes(type) || !Number.isSafeInteger(id) || id < 1 || !name || a.classList.contains('draft') || a.classList.contains('disabled')) continue;
            try {
                const root = new URL(base.replace(/\/+$/, '') + '/');
                const link = new URL(a.getAttribute('href') || '', root);
                if (link.origin !== root.origin || !link.pathname.startsWith(root.pathname)) continue;
                const entity = {type, id, name, link: link.href};
                // Reject unexpected URLs, even when permanent links are disabled.
                if (permanentEntity(entity).link === entity.link) continue;
                const parents = [...a.querySelectorAll('.entity-item-snippet .text-book, .entity-item-snippet .text-chapter')].map(e => e.textContent.trim()).filter(Boolean);
                entity.path = parents.length ? parents.join(' / ') : inlineMessages[type];
                results.push(entity);
            } catch { /* Ignore malformed rows. */ }
        }
        return results.slice(0, 20);
    }
    function search() {
        close();
        const term = input.value.trim();
        // Native header selection temporarily sets a synthetic header key.
        if (datalist && [...datalist.options].some(o => o.value === term)) return;
        if (isInlineUrl(term)) return;
        const local = headings(term);
        show(local, term.startsWith('#') && datalist ? inlineMessages.search_empty : inlineMessages.search_hint);
        if (term.startsWith('#') || term.length < 2) return;
        suppressNative(true);
        if (!local.length) setStatus(inlineMessages.search_loading);
        const current = generation;
        timer = setTimeout(async () => {
            try {
                const response = await window.$http.get('/search/entity-selector', {
                    types: 'page,book,chapter,bookshelf', permission: 'view', term,
                });
                if (current !== generation || !input.isConnected || document.activeElement !== input || input.value.trim() !== term) return;
                show([...local, ...parseResults(response.data)], inlineMessages.search_empty);
            } catch {
                if (current === generation && input.isConnected && document.activeElement === input) {
                    show(local, inlineMessages.search_error);
                }
            }
        }, 250);
    }
    input.addEventListener('input', search);
    input.addEventListener('change', close);
    input.addEventListener('focusin', search);
    input.addEventListener('blur', close);
    input.addEventListener('keydown', e => {
        if (e.isComposing) return;
        // Keep typing local; do not cancel the browser's normal space insertion.
        if (e.key === ' ') { e.stopImmediatePropagation(); return; }
        if (list.hidden || !items.length) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault(); e.stopImmediatePropagation();
            const direction = e.key === 'ArrowDown' ? 1 : -1;
            updateActive(active < 0 ? (direction > 0 ? 0 : items.length - 1) : (active + direction + items.length) % items.length);
        } else if (e.key === 'Enter' && active >= 0) {
            e.preventDefault(); e.stopImmediatePropagation(); choose(items[active]);
        } else if (e.key === 'Escape') {
            e.preventDefault(); e.stopImmediatePropagation(); close();
            if (tinyDialog) suppressNative(true);
        }
    }, true);
    if (document.activeElement === input) search();
    return () => {
        close();
        if (tinyDialog) tinySearchInputs.delete(input);
    };
}

// The native dialog is built on demand and focuses its first input on show.
// Delegation avoids polling and global MutationObservers.
document.addEventListener('focusin', event => {
    const input = event.target;
    if (input instanceof HTMLInputElement && input.matches('.editor-form-modal .editor-link-field-container input[name="url"]')) {
        mountInlineSearch(input);
    }
});

// TinyMCE 6.8.x opens a structured dialog through its window manager.
// Match the native link dialog's schema, never an image/media dialog.
function installTinyLinkDialog(editor) {
    const manager = editor?.windowManager;
    if (!manager || typeof manager.open !== 'function' || manager.open.bsplInlineWrapped) return;
    const original = manager.open;
    function wrapped(spec, ...args) {
        const isLink = spec?.title === 'Insert/Edit Link' && spec.body?.type === 'panel'
            && spec.body.items?.some(item => item.name === 'url' && item.type === 'urlinput' && item.filetype === 'file');
        if (!isLink) return original.call(this, spec, ...args);
        const existing = new Set(document.querySelectorAll('.tox-dialog'));
        let cleanup, closed = false;
        const oldClose = spec.onClose;
        const config = {...spec, onClose(...closeArgs) {
            closed = true;
            cleanup?.();
            document.body.classList.remove('bspl-tiny-search-active');
            return oldClose?.apply(this, closeArgs);
        }};
        const api = original.call(this, config, ...args);
        if (!api || typeof api.getData !== 'function' || typeof api.setData !== 'function') return api;
        const attach = () => {
            if (closed) return true;
            const dialogs = [...document.querySelectorAll('.tox-dialog')].filter(el => !existing.has(el));
            const input = dialogs.length === 1 ? dialogs[0].querySelector('input.tox-textfield[type="url"]') : null;
            if (!input) return false;
            // Keep the native dialog API and do not modify any other editor forms.
            cleanup = mountInlineSearch(input, {
                getData: () => api.getData(),
                setData: data => api.setData(data),
                bsplInitialText: spec.initialData?.text || '',
            });
            return Boolean(cleanup);
        };
        if (!attach()) requestAnimationFrame(attach);
        return api;
    }
    wrapped.bsplInlineWrapped = true;
    manager.open = wrapped;
}

// BookStack exposes this public TinyMCE lifecycle event before initialization.
document.addEventListener('editor-tinymce::setup', event => {
    const editor = event.detail?.editor;
    if (!editor) return;
    installTinyLinkDialog(editor);
    editor.on?.('init', () => installTinyLinkDialog(editor));
});
function attachExistingTinyEditor() {
    const editor = window.tinymce?.get?.('html-editor');
    if (editor) {
        installTinyLinkDialog(editor);
        editor.on?.('init', () => installTinyLinkDialog(editor));
    }
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachExistingTinyEditor, {once: true});
} else attachExistingTinyEditor();

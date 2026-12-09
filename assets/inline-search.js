// Shared inline search for the native Lexical and TinyMCE link dialogs.
const inlineMounted = new WeakSet();
let inlineSequence = 0;
const tinySearchInputs = new WeakMap();

// Preserve unfinished search words before TinyMCE trims the input.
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

// Resolve only same-instance entity paths; never fetch a user-supplied URL.
function inlineLocalUrl(term) {
    if (!isInlineUrl(term) && !/^(?:link(?:-shelf|-book|-chapter)?|shelves|books)\//.test(term)) return null;
    try {
        const root = new URL(base.replace(/\/+$/, '') + '/');
        const url = new URL(term, root);
        if (url.origin !== root.origin || url.username || url.password || url.search
            || !url.pathname.startsWith(root.pathname)) return null;
        const path = url.pathname.slice(root.pathname.length);
        if (!/^(?:link(?:-shelf|-book|-chapter)?\/[1-9]\d*|shelves\/[^/]+|books\/[^/]+(?:\/(?:chapter|page)\/[^/]+)?)\/?$/.test(path)) return null;
        return {path, hash: url.hash};
    } catch { return null; }
}

// TinyMCE's delegated keyboard handler can consume Space.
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
        input.type = 'text';
        tinySearchInputs.set(input, search);
    }
    inlineMounted.add(input);
    container.classList.add('bspl-inline-host');
    if (!tinyDialog) container.closest('.editor-action-input-container')?.classList.add('bspl-inline-action');
    input.classList.add('bspl-inline-url');
    input.removeAttribute('list');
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
    const clearButton = document.createElement('button');
    clearButton.type = 'button';
    clearButton.className = 'bspl-inline-clear';
    clearButton.textContent = '×';
    clearButton.title = inlineMessages.clear_url || 'Clear URL';
    clearButton.setAttribute('aria-label', clearButton.title);
    clearButton.hidden = true;
    container.append(clearButton);

    // Overlay the control without reparenting the editor's native URL input.
    function measure() {
        if (!input.isConnected) return;
        const field = input.getBoundingClientRect();
        const host = container.getBoundingClientRect();
        if (field.width <= 0 || field.height <= 0) return;
        if (tinyDialog) container.style.setProperty('--bspl-field-width', `${field.width}px`);
        const size = Math.min(26, Math.max(1, field.height - 4));
        clearButton.style.setProperty('--bspl-clear-size', `${size}px`);
        clearButton.style.setProperty('--bspl-clear-left', `${field.right - host.left - container.clientLeft + container.scrollLeft - size - 3}px`);
        clearButton.style.setProperty('--bspl-clear-top', `${field.top - host.top - container.clientTop + container.scrollTop + (field.height - size) / 2}px`);
    }
    function syncClear() {
        clearButton.hidden = !input.value || input.disabled || input.readOnly;
        if (!clearButton.hidden) measure();
    }
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(input);
    observer?.observe(container);
    requestAnimationFrame(measure);
    function setStatus(message) {
        status.textContent = message;
        status.hidden = !message;
    }
    setStatus(inlineMessages.search_hint);
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', list.id);
    input.setAttribute('aria-expanded', 'false');
    let generation = 0, timer, active = -1, selected = -1, items = [];
    let lastValue = null, applying = false, dismissed = false, headingPending = false;
    let autoText = null, autoTitle = null;

    function suppressNative(active) {
        if (tinyDialog) document.body.classList.toggle('bspl-tiny-search-active', active);
    }
    function cancelPending() {
        generation++;
        clearTimeout(timer);
    }
    function close() {
        cancelPending();
        list.hidden = true;
        list.replaceChildren();
        setStatus(inlineMessages.search_hint);
        items = [];
        active = selected = -1;
        input.setAttribute('aria-expanded', 'false');
        input.removeAttribute('aria-activedescendant');
    }
    function updateActive(index, scroll = true) {
        active = index;
        for (const [i, node] of [...list.children].entries()) {
            node.setAttribute('aria-selected', String(i === selected || (selected < 0 && i === active)));
            node.classList.toggle('bspl-inline-active', i === active);
        }
        if (active >= 0 && list.children[active]) {
            const node = list.children[active];
            input.setAttribute('aria-activedescendant', node.id);
            if (scroll) {
                const itemRect = node.getBoundingClientRect();
                const listRect = list.getBoundingClientRect();
                if (itemRect.top < listRect.top) list.scrollTop -= listRect.top - itemRect.top;
                else if (itemRect.bottom > listRect.bottom) list.scrollTop += itemRect.bottom - listRect.bottom;
            }
        } else input.removeAttribute('aria-activedescendant');
    }
    function chosenLink(item) {
        return usePermalinksInEditor ? permanentEntity(item).link : item.link;
    }
    function choose(item) {
        const previousQuery = input.value;
        cancelPending();
        dismissed = false;
        selected = items.indexOf(item);
        updateActive(selected);
        suppressNative(true);
        applying = true;
        if (item.type === 'heading') {
            // Let Lexical generate its native heading ID and fill the form.
            headingPending = true;
            input.value = item.key;
            lastValue = item.key;
            input.dispatchEvent(new Event('input', {bubbles: true}));
            applying = false;
            const current = generation;
            const sync = (attempt = 0) => {
                if (generation !== current || !input.isConnected) return;
                if (input.value.startsWith('#')) {
                    lastValue = input.value;
                    syncClear();
                    headingPending = false;
                } else if (attempt < 20) requestAnimationFrame(() => sync(attempt + 1));
                else headingPending = false;
            };
            sync();
            return;
        }
        const link = chosenLink(item);
        lastValue = link;
        try {
            if (tinyDialog) {
                const data = tinyDialog.getData();
                const updates = {url: {value: link, meta: {text: item.name, title: item.name}}};
                if (typeof data.text === 'string' && (!data.text || data.text === autoText || (!tinyDialog.bsplInitialText && data.text === previousQuery))) {
                    updates.text = autoText = item.name;
                }
                if (typeof data.title === 'string' && (!data.title || data.title === autoTitle)) updates.title = autoTitle = item.name;
                tinyDialog.setData(updates);
            } else {
                input.value = link;
                input.dispatchEvent(new Event('change', {bubbles: true}));
                for (const name of ['text', 'title']) {
                    const field = form.elements.namedItem(name);
                    if (field && (!field.value || field.value === (name === 'text' ? autoText : autoTitle))) {
                        field.value = item.name;
                        if (name === 'text') autoText = item.name;
                        else autoTitle = item.name;
                        field.dispatchEvent(new Event('change', {bubbles: true}));
                    }
                }
            }
            lastValue = input.value;
            syncClear();
        } finally { applying = false; }
    }
    function show(results, emptyMessage = inlineMessages.search_hint, preselect = false) {
        list.replaceChildren();
        items = results;
        active = selected = -1;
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
        if (preselect && items.length) {
            selected = 0;
            updateActive(0);
        }
    }
    function headings(term) {
        if (!datalist) return [];
        const filter = term.replace(/^#/, '').trim().toLocaleLowerCase();
        return [...datalist.options].filter(o => o.value && (o.label || o.textContent).toLocaleLowerCase().includes(filter))
            .slice(0, 10).map(o => ({type: 'heading', key: o.value, name: o.label || o.textContent, path: inlineMessages.current_heading}));
    }
    function validEntity(entity) {
        if (!entity || !['bookshelf', 'book', 'chapter', 'page'].includes(entity.type)
            || !Number.isSafeInteger(entity.id) || entity.id < 1 || typeof entity.name !== 'string' || !entity.name
            || typeof entity.link !== 'string') return false;
        return permanentEntity(entity).link !== entity.link;
    }
    function parseResults(html) {
        if (typeof html !== 'string') return [];
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const results = [];
        for (const a of doc.querySelectorAll('a.entity-list-item[data-entity-type][data-entity-id]')) {
            if (a.classList.contains('draft') || a.classList.contains('disabled')) continue;
            try {
                const entity = {type: a.dataset.entityType, id: Number(a.dataset.entityId),
                    name: a.querySelector('.entity-list-item-name')?.textContent?.trim(),
                    link: new URL(a.getAttribute('href') || '', base.replace(/\/+$/, '') + '/').href};
                if (!validEntity(entity)) continue;
                const parents = [...a.querySelectorAll('.entity-item-snippet .text-book, .entity-item-snippet .text-chapter')].map(e => e.textContent.trim()).filter(Boolean);
                entity.path = parents.length ? parents.join(' / ') : inlineMessages[entity.type];
                results.push(entity);
            } catch { /* Ignore malformed rows. */ }
        }
        return results.slice(0, 20);
    }
    function search(selectOnResolve = false) {
        syncClear();
        if (applying || (headingPending && (input.value === lastValue || input.value.startsWith('#')))) return;
        headingPending = false;
        if (input.value === lastValue && !dismissed) return;
        dismissed = false;
        close();
        lastValue = input.value;
        const term = input.value.trim();
        if (datalist && [...datalist.options].some(o => o.value === term)) return;
        const localUrl = inlineLocalUrl(term);
        // Empty/short queries belong to our inline search too. Otherwise TinyMCE
        // can reopen its own history popup when the URL is erased. Keep native
        // suggestions available for anchors and external URLs.
        suppressNative(Boolean(localUrl) || (!term.startsWith('#') && !isInlineUrl(term)));
        const current = generation;
        const stillCurrent = () => current === generation && input.isConnected && input.value.trim() === term;
        if (localUrl) {
            suppressNative(true);
            setStatus(inlineMessages.search_loading);
            timer = setTimeout(async () => {
                try {
                    const response = await window.$http.get('/permalinks/lookup', {path: localUrl.path});
                    if (!stillCurrent()) return;
                    const entity = response.data?.entity;
                    if (!validEntity(entity)) { show([], inlineMessages.search_empty); return; }
                    const url = new URL(entity.link);
                    url.hash = localUrl.hash;
                    const item = {...entity, link: url.href, path: inlineMessages[entity.type]};
                    show([item], inlineMessages.search_empty, true);
                    // A native TinyMCE selection may not emit a DOM input event.
                    // Treat that explicit choice just like a click in our list.
                    if (selectOnResolve === true) choose(item);
                } catch { if (stillCurrent()) show([], inlineMessages.search_error); }
            }, 250);
            return;
        }
        if (isInlineUrl(term)) return; // Native external URL handling.
        const local = headings(term);
        show(local, term.startsWith('#') && datalist ? inlineMessages.search_empty : inlineMessages.search_hint);
        if (term.startsWith('#') || term.length < 2) return;
        suppressNative(true);
        if (!local.length) setStatus(inlineMessages.search_loading);
        timer = setTimeout(async () => {
            try {
                const response = await window.$http.get('/search/entity-selector', {
                    types: 'page,book,chapter,bookshelf', permission: 'view', term,
                });
                if (stillCurrent()) show([...local, ...parseResults(response.data)], inlineMessages.search_empty);
            } catch { if (stillCurrent()) show(local, inlineMessages.search_error); }
        }, 250);
    }
    clearButton.addEventListener('mousedown', event => event.preventDefault());
    clearButton.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        if (input.disabled || input.readOnly) return;
        cancelPending();
        headingPending = false;
        applying = true;
        try {
            if (tinyDialog) {
                const data = tinyDialog.getData();
                const updates = {url: {value: ''}};
                // Use the native API without changing the user's other fields.
                if (typeof data.text === 'string') updates.text = data.text;
                if (typeof data.title === 'string') updates.title = data.title;
                tinyDialog.setData(updates);
            } else {
                input.value = '';
                input.dispatchEvent(new Event('input', {bubbles: true}));
                input.dispatchEvent(new Event('change', {bubbles: true}));
            }
        } finally { applying = false; }
        lastValue = null;
        search();
        input.focus();
    });
    input.addEventListener('input', search);
    input.addEventListener('change', search);
    input.addEventListener('focusin', search);
    // Do not clear the list when focus moves to another field or result.
    input.addEventListener('keydown', e => {
        if (e.isComposing) return;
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
            dismissed = true;
            if (tinyDialog) suppressNative(true);
        }
    }, true);
    syncClear();
    if (document.activeElement === input) search();
    function nativeUrlChanged() {
        if (applying) return;
        // Run after the native callback and any DOM input/change listeners.
        // search() deduplicates values already handled by those listeners.
        queueMicrotask(() => {
            if (input.isConnected && !applying) search(true);
        });
    }
    return {nativeUrlChanged, cleanup: () => {
        close();
        suppressNative(false);
        observer?.disconnect();
        if (tinyDialog) tinySearchInputs.delete(input);
    }};
}

// The native dialog is built on demand and focuses its first input on show.
document.addEventListener('focusin', event => {
    const input = event.target;
    if (input instanceof HTMLInputElement && input.matches('.editor-form-modal .editor-link-field-container input[name="url"]')) {
        mountInlineSearch(input);
    }
});

// Match TinyMCE's native link dialog schema, not image/media dialogs.
function installTinyLinkDialog(editor) {
    const manager = editor?.windowManager;
    if (!manager || typeof manager.open !== 'function' || manager.open.bsplInlineWrapped) return;
    const original = manager.open;
    function wrapped(spec, ...args) {
        const isLink = spec?.title === 'Insert/Edit Link' && spec.body?.type === 'panel'
            && spec.body.items?.some(item => item.name === 'url' && item.type === 'urlinput' && item.filetype === 'file');
        if (!isLink) return original.call(this, spec, ...args);
        const existing = new Set(document.querySelectorAll('.tox-dialog'));
        let mounted, closed = false;
        const oldClose = spec.onClose;
        const oldChange = spec.onChange;
        const config = {...spec, onChange(api, details) {
            // Preserve all native link-dialog behavior, including anchors and text.
            const result = oldChange?.call(this, api, details);
            if (!closed && details?.name === 'url') mounted?.nativeUrlChanged();
            return result;
        }, onClose(...closeArgs) {
            closed = true;
            mounted?.cleanup();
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
            mounted = mountInlineSearch(input, {
                getData: () => api.getData(),
                setData: data => api.setData(data),
                bsplInitialText: spec.initialData?.text || '',
            });
            return Boolean(mounted);
        };
        if (!attach()) requestAnimationFrame(attach);
        return api;
    }
    wrapped.bsplInlineWrapped = true;
    manager.open = wrapped;
}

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

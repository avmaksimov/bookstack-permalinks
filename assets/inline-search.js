// Extend only the Lexical link dialog. Keep native form submission and header selection.
const inlineMounted = new WeakSet();
let inlineSequence = 0;

function mountInlineSearch(input) {
    if (inlineMounted.has(input)) return;
    const container = input.closest('.editor-link-field-container');
    const form = input.closest('form');
    const datalist = document.getElementById(input.getAttribute('list') || '');
    const template = document.getElementById('bspl-inline-icons');
    if (!container || !form || !datalist || !template || !window.$http?.get) return;
    inlineMounted.add(input);
    input.removeAttribute('list'); // Native datalist cannot display icons and paths.
    const list = document.createElement('div');
    list.className = 'bspl-inline-results';
    list.id = `bspl-inline-results-${++inlineSequence}`;
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', inlineMessages.search_results);
    list.hidden = true;
    container.append(list);
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', list.id);
    input.setAttribute('aria-expanded', 'false');
    let generation = 0, timer, active = -1, items = [];

    function close() {
        generation++;
        clearTimeout(timer);
        list.hidden = true;
        list.replaceChildren();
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
            node.scrollIntoView({block: 'nearest'});
        } else input.removeAttribute('aria-activedescendant');
    }
    function choose(item) {
        close();
        if (item.type === 'heading') {
            // Native LinkField maps this option key to its Lexical heading node,
            // generates an anchor if needed and fills the form itself.
            input.value = item.key;
            input.dispatchEvent(new Event('input', {bubbles: true}));
            return;
        }
        const entity = usePermalinksInEditor ? permanentEntity(item) : item;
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
    function show(results) {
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
        input.setAttribute('aria-expanded', String(!!items.length));
    }
    function headings(term) {
        const filter = term.replace(/^#/, '').trim().toLocaleLowerCase();
        return [...datalist.options].filter(o => o.value && (o.label || o.textContent).toLocaleLowerCase().includes(filter))
            .slice(0, 10).map(o => ({type: 'heading', key: o.value, name: o.label || o.textContent, path: inlineMessages.current_heading}));
    }
    function isUrl(term) {
        return /^(?:[a-z][a-z\d+.-]*:|\/|\.\.?\/|\?)/i.test(term)
            || /^[^\s/]+\.[a-z\d-]{2,}(?:[/:?#].*)?$/i.test(term);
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
        if ([...datalist.options].some(o => o.value === term)) return;
        if (isUrl(term)) return;
        const local = headings(term);
        show(local);
        if (term.startsWith('#') || term.length < 2) return;
        const current = generation;
        timer = setTimeout(async () => {
            try {
                const response = await window.$http.get('/search/entity-selector', {
                    types: 'page,book,chapter,bookshelf', permission: 'view', term,
                });
                if (current !== generation || !input.isConnected || document.activeElement !== input || input.value.trim() !== term) return;
                show([...local, ...parseResults(response.data)]);
            } catch { /* Native URL entry and the browse button remain available. */ }
        }, 250);
    }
    input.addEventListener('input', search);
    input.addEventListener('change', close);
    input.addEventListener('focusin', search);
    input.addEventListener('blur', close);
    input.addEventListener('keydown', e => {
        if (e.isComposing) return;
        // Keep typing local; do not cancel the browser's normal space insertion.
        if (e.key === ' ') { e.stopPropagation(); return; }
        if (list.hidden || !items.length) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault(); e.stopPropagation();
            const direction = e.key === 'ArrowDown' ? 1 : -1;
            updateActive(active < 0 ? (direction > 0 ? 0 : items.length - 1) : (active + direction + items.length) % items.length);
        } else if (e.key === 'Enter' && active >= 0) {
            e.preventDefault(); e.stopPropagation(); choose(items[active]);
        } else if (e.key === 'Escape') {
            e.preventDefault(); e.stopPropagation(); close();
        }
    });
    search();
}

// The native dialog is built on demand and focuses its first input on show.
// Delegation avoids polling and global MutationObservers.
document.addEventListener('focusin', event => {
    const input = event.target;
    if (input instanceof HTMLInputElement && input.matches('.editor-form-modal .editor-link-field-container input[name="url"]')) {
        mountInlineSearch(input);
    }
});

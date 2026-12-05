// The native link picker returns an ID, name and canonical URL, but no type.
// Infer the type only from a known same-instance canonical entity path.
function permanentEntity(entity) {
    if (!entity || !Number.isSafeInteger(entity.id) || entity.id < 1 || typeof entity.link !== 'string') return entity;
    try {
        const root = new URL(base.replace(/\/+$/, '') + '/');
        const link = new URL(entity.link, root);
        if (link.origin !== root.origin || !link.pathname.startsWith(root.pathname) || link.search) return entity;
        const path = link.pathname.slice(root.pathname.length);
        const patterns = [
            [/^shelves\/[^/]+\/?$/, 'link-shelf/'],
            [/^books\/[^/]+\/?$/, 'link-book/'],
            [/^books\/[^/]+\/chapter\/[^/]+\/?$/, 'link-chapter/'],
            [/^books\/[^/]+\/page\/[^/]+\/?$/, 'link/'],
        ];
        const match = patterns.find(([pattern]) => pattern.test(path));
        if (!match) return entity;
        const target = new URL(match[1] + entity.id, root);
        target.hash = link.hash;
        return {...entity, link: target.href};
    } catch {
        return entity;
    }
}

function isLinkPicker(options) {
    // Both Lexical link actions and the Markdown link picker use this signature
    // in BookStack 26.09.3. Other uses of the generic selector stay unchanged.
    return options?.searchEndpoint === '/search/entity-selector'
        && options.entityPermission === 'view'
        && typeof options.entityTypes === 'string'
        && options.entityTypes.split(',').sort().join(',') === 'book,bookshelf,chapter,page';
}

function installLinkPicker() {
    const popup = window.$components?.first?.('entity-selector-popup');
    if (!popup || typeof popup.show !== 'function') return false;
    const original = popup.show;
    if (original.bsplWrapped) return true;
    function wrapped(callback, options, ...rest) {
        if (typeof callback === 'function' && isLinkPicker(options)) {
            const nativeCallback = callback;
            callback = function (entity, ...args) {
                return nativeCallback.call(this, permanentEntity(entity), ...args);
            };
        }
        return original.call(this, callback, options, ...rest);
    }
    wrapped.bsplWrapped = true;
    popup.show = wrapped;
    return true;
}

function initializeLinkPicker() {
    if (!installLinkPicker() && document.readyState !== 'complete') {
        window.addEventListener('load', installLinkPicker, {once: true});
    }
}
if (typeof usePermalinksInEditor === 'undefined' || usePermalinksInEditor) {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeLinkPicker, {once: true});
    } else {
        initializeLinkPicker();
    }
}

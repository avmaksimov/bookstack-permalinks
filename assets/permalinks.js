function legacyCopy(text) {
    const input = document.createElement('textarea');
    input.value = text;
    input.setAttribute('readonly', '');
    input.style.cssText = 'position:fixed;top:0;left:-9999px;';
    const previousFocus = document.activeElement;
    document.body.appendChild(input);
    try {
        input.select();
        return document.execCommand('copy');
    } catch {
        return false;
    } finally {
        input.remove();
        previousFocus?.focus();
    }
}

async function copy(text) {
    if (window.isSecureContext && navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            // Some browsers deny Clipboard API access. Try the legacy mechanism.
        }
    }
    return legacyCopy(text);
}

// Do not change query-bearing URLs: the native redirect does not preserve queries.
// Keep anchors and history state; do not make an extra HTTP request.
function updateAddressBar(button) {
    if (button.dataset.bsplAddressBar !== 'true' || location.search) return;
    try {
        const target = new URL(button.dataset.bsplUrl);
        if (target.origin !== location.origin || target.search || target.hash) return;
        target.hash = location.hash;
        if (target.href !== location.href) {
            history.replaceState(history.state, '', target.href);
        }
    } catch (error) {
        console.warn('BookStack Permalinks: address bar not changed', error);
    }
}

function mount() {
    for (const button of document.querySelectorAll('.bspl-copy[data-bspl-url]')) {
        if (button.closest('.bspl-row')) continue;
        let nav = button.previousElementSibling;
        // The theme system may insert other modules' views after the breadcrumb.
        while (nav && !nav.matches('nav.breadcrumbs')) nav = nav.previousElementSibling;
        if (!nav || nav.closest('.bspl-row')) continue;

        const row = document.createElement('div');
        row.className = 'bspl-row';
        nav.before(row);
        row.append(nav, button);
        button.hidden = false;
        // Let BookStack initialize against its canonical URL first.
        if (document.readyState === 'complete') {
            updateAddressBar(button);
        } else {
            window.addEventListener('load', () => updateAddressBar(button), {once: true});
        }
        button.addEventListener('click', async () => {
            if (await copy(button.dataset.bsplUrl)) {
                window.$events?.success?.(button.dataset.bsplCopied);
            } else {
                window.$events?.error?.(button.dataset.bsplFailed);
                // Offer manual copying instead of reporting a false success.
                window.prompt(button.dataset.bsplFailed, button.dataset.bsplUrl);
            }
        });
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, {once: true});
} else {
    mount();
}

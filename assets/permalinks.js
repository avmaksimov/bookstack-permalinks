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

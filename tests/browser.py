#!/usr/bin/env python3
"""Browser fixture, not a full BookStack test."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent.parent
css = (root / 'assets/permalinks.css').read_text()
js = (root / 'assets/permalinks.js').read_text()
fixture = '''<style>
body {margin: 12px; color: #2366a1; font: 16px sans-serif}
.breadcrumbs {display:flex; flex-wrap:wrap; align-items:center; gap:8px}
.breadcrumbs a {display:inline-flex; color:inherit; max-width:100%; overflow-wrap:anywhere}
.dark {background:#222; color:#9cd3ff}
.text-link {color:inherit}
</style><div id="container"><nav class="breadcrumbs" aria-label="Breadcrumb">
<a href="#">Books</a><span>›</span><a href="#">Administration and information technology</a><span>›</span><a href="#">Server configuration and maintenance</a><span>›</span><a href="#">Ubuntu Linux configuration</a></nav>
<div id="other-module" hidden>Another extension</div>
<button class="bspl-copy text-link" hidden type="button" title="Copy permalink" aria-label="Copy permalink" data-bspl-url="https://example.test/kb/link/123" data-bspl-copied="Copied" data-bspl-failed="Failed"><svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg></button></div>
<script>window.messages=[];window.$events={success:m=>messages.push(m),error:m=>messages.push(m)};window.prompt=(message,url)=>{window.manual=[message,url]};</script>'''
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 1100, 'height': 600})
    page.set_content(fixture + '<style>' + css + '</style>')
    page.evaluate("Object.defineProperty(window,'isSecureContext',{value:true,configurable:true}); Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copied=text},configurable:true});")
    page.add_script_tag(content='(() => {' + js + '})();')
    page.locator('.bspl-copy').wait_for(state='visible')
    assert page.locator('.bspl-row').count() == 1
    assert page.locator('#other-module').count() == 1
    def check_layout():
        nav = page.locator('nav.breadcrumbs').bounding_box()
        button = page.locator('.bspl-copy').bounding_box()
        row = page.locator('.bspl-row').bounding_box()
        assert abs(button['y'] - row['y']) < 1
        assert button['x'] >= nav['x'] + nav['width']
        assert abs(button['x'] + button['width'] - (row['x'] + row['width'])) < 1
        assert row['x'] + row['width'] <= page.viewport_size['width']
        return nav['height']
    wide_height = check_layout()
    page.set_viewport_size({'width': 360, 'height': 600})
    assert check_layout() > wide_height
    page.locator('body').evaluate("el => el.classList.add('dark')")
    check_layout()
    page.locator('.bspl-copy').focus()
    page.keyboard.press('Enter')
    page.wait_for_function("window.copied === 'https://example.test/kb/link/123'")
    assert page.evaluate('messages') == ['Copied']
    page.add_script_tag(content='(() => {' + js + '})();')
    assert page.locator('.bspl-row').count() == 1
    page.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('denied')}},configurable:true}); document.execCommand=()=>false;")
    page.locator('.bspl-copy').click()
    page.wait_for_function('window.manual !== undefined')
    assert page.evaluate('manual') == ['Failed', 'https://example.test/kb/link/123']
    assert page.evaluate('messages') == ['Copied', 'Failed']
    page.evaluate("document.execCommand=()=>true;")
    page.locator('.bspl-copy').click()
    page.wait_for_function('messages.length === 3')
    assert page.evaluate('messages')[-1] == 'Copied'
    browser.close()
print('Browser fixture passed: wide/narrow, dark, keyboard, copy, fallback, idempotence')

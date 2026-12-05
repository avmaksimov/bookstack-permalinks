#!/usr/bin/env python3
"""Standalone browser fixture for editor selector and address bar (not BookStack)."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent.parent
editor_js = (root / 'assets/editor.js').read_text()
view_js = (root / 'assets/permalinks.js').read_text()
base = 'http://127.0.0.1:8765/kb'
canonical = base + '/books/example/page/current'
html = '''<nav class="breadcrumbs">Breadcrumb</nav><button hidden class="bspl-copy" data-bspl-url="http://127.0.0.1:8765/kb/link/123" data-bspl-address-bar="true">Copy</button>'''
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox'])
    page = browser.new_page()
    page.set_content(html)
    # The fixture exercises real browser URL parsing but stubs history/location.
    # Real navigation and redirects are covered by the integration checklist.
    def address_bar(current, enabled):
        page.set_content(html)
        page.locator('.bspl-copy').evaluate("(el, enabled) => el.dataset.bsplAddressBar=String(enabled)", enabled)
        return page.evaluate("""([source,current])=>{
            const location=new URL(current);
            const calls=[];
            const state={key:'value'};
            const history={state,replaceState:(...args)=>calls.push(args)};
            eval(source);
            return calls;
        }""", [view_js, current])
    assert address_bar(canonical+'#section', True) == [[{'key':'value'}, '', base+'/link/123#section']]
    assert address_bar(canonical+'?term=x#section', True) == []
    assert address_bar(canonical, False) == []
    page.set_content(html)
    page.evaluate('''window.popup={show(cb, opts){this.cb=cb;this.opts=opts;return 7}};
        window.$components={first:name=>name==='entity-selector-popup'?popup:null};''')
    page.add_script_tag(content='(() => {const base="'+base+'";'+editor_js+'})();')
    page.add_script_tag(content='(() => {const base="'+base+'";'+editor_js+'})();')
    opts = {'searchEndpoint':'/search/entity-selector','entityPermission':'view','entityTypes':'page,book,chapter,bookshelf'}
    cases = [
        ('/shelves/hello','/link-shelf/42'),('/books/hello','/link-book/42'),
        ('/books/hello/chapter/hi','/link-chapter/42'),('/books/hello/page/hi','/link/42'),
        ('/books/hello/page/hi#abc','/link/42#abc'),('/books/hello/draft/42','/books/hello/draft/42'),
        ('/books/hello/page/hi?x=1','/books/hello/page/hi?x=1'),('/link/42','/link/42'),
    ]
    for path, expected in cases:
        result = page.evaluate('''([entity,opts])=>{let chosen;const r=popup.show(e=>chosen=e,opts);popup.cb(entity);return [chosen,r,entity]}''', [{'id':42,'name':'Test','link':base+path},opts])
        assert result[0]['link'] == base+expected, result
        assert result[0]['name'] == 'Test' and result[1] == 7 and result[2]['link'] == base+path
    for opts2 in [dict(opts,entityTypes='book,chapter'),dict(opts,entityPermission='update'),dict(opts,searchEndpoint='/search/entity-selector-templates')]:
        assert page.evaluate('''([entity,opts])=>{let chosen;popup.show(e=>chosen=e,opts);popup.cb(entity);return chosen.link}''',[{'id':42,'link':canonical},opts2]) == canonical
    for bad in ['https://external.test/kb/books/example','http://127.0.0.1:8765/kb2/books/example']:
        assert page.evaluate('''([entity,opts])=>{let chosen;popup.show(e=>chosen=e,opts);popup.cb(entity);return chosen.link}''',[{'id':42,'link':bad},opts]) == bad
    browser.close()
print('Editor and address bar fixture passed')

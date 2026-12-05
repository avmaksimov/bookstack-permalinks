#!/usr/bin/env python3
"""Standalone Lexical dialog fixture, using native selector response markup."""
from pathlib import Path
import os, json
from playwright.sync_api import sync_playwright
root = Path(__file__).resolve().parents[1]
base = 'https://example.test/kb'
editor_js = (root/'assets/editor.js').read_text()
inline_js = (root/'assets/inline-search.js').read_text()
css = (root/'assets/inline-search.css').read_text()
messages = dict(search_hint='Type to search', search_loading='Searching', search_empty='No results', search_error='Search unavailable', search_results='Search results', current_heading='Current heading', bookshelf='Shelf', book='Book', chapter='Chapter', page='Page')
fixture = '''<template id="bspl-inline-icons">'''+''.join(f'<span data-bspl-icon="{t}">{t}</span>' for t in ['bookshelf','book','chapter','page','heading'])+'''</template>
<div class="editor-form-modal"><form><div class="editor-link-field-container"><input name="url" list="headers"><datalist id="headers"><option value="header-test" label="Local Heading"></option></datalist></div><input name="text"><input name="title"><button type="submit">Apply</button></form></div>'''
rows = ''.join(f'<a href="{base}{path}" data-entity-type="{t}" data-entity-id="{i}" class="entity-list-item"><h4 class="entity-list-item-name">Server <mark>{t}</mark></h4><div class="entity-item-snippet"><span class="text-book">IT</span></div></a>' for t,i,path in [('bookshelf',12,'/shelves/test'),('book',42,'/books/test'),('chapter',87,'/books/test/chapter/demo'),('page',123,'/books/test/page/demo')])
rows += '<a class="entity-list-item" data-entity-type="page" data-entity-id="99" href="https://evil.test/kb/books/test/page/demo"><h4 class="entity-list-item-name">Bad</h4></a>'
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'), args=['--no-sandbox'])
    page = browser.new_page()
    def mount(enabled):
        page.set_content(fixture+'<style>'+css+'</style>')
        page.evaluate('''rows=>{window.calls=[];window.submitCount=0;window.$http={get:async (path,params)=>{calls.push([path,params]); if(params.term==='slow') await new Promise(r=>setTimeout(r,700)); return {data:rows}}};document.querySelector('form').addEventListener('submit',e=>{e.preventDefault();submitCount++});const input=document.querySelector('[name=url]'); input.addEventListener('input',()=>{if(input.value==='header-test'){input.value='#header-id';input.dispatchEvent(new Event('change'));}});}''', rows)
        page.add_script_tag(content='(()=>{const base='+json.dumps(base)+';const usePermalinksInEditor='+json.dumps(enabled)+';const inlineMessages='+json.dumps(messages)+';'+editor_js+'\n'+inline_js+'})();')
        return page.locator('[name=url]')
    u = mount(True)
    u.focus();panel=page.locator('.bspl-inline-panel');fixed_height=panel.bounding_box()['height'];assert fixed_height==220
    page.get_by_role('option',name='Local Heading',exact=False).click()
    assert u.input_value() == '#header-id'
    u.fill('Server'); u.press('Space'); u.press('x'); assert u.input_value() == 'Server x'
    page.wait_for_function("calls.some(c=>c[1].term==='Server x')")
    page.wait_for_function("document.querySelectorAll('.bspl-inline-item').length===4")
    assert panel.bounding_box()['height']==fixed_height
    assert page.locator('[data-bspl-icon=page]').count() == 1
    assert page.locator('.bspl-inline-path').first.inner_text() == 'IT'
    assert page.get_by_role('option',name='Bad').count() == 0
    u.press('ArrowDown'); u.press('Enter'); assert u.input_value() == base+'/link-shelf/12'
    assert page.locator('[name=text]').input_value() == 'Server bookshelf'
    assert page.evaluate('submitCount') == 0
    assert panel.bounding_box()['height']==fixed_height
    for t,expected in [('book','/link-book/42'),('chapter','/link-chapter/87'),('page','/link/123')]:
        u.fill('Server'); page.get_by_role('option').filter(has=page.get_by_text(f'Server {t}',exact=True)).click(); assert u.input_value() == base+expected
    assert page.locator('[name=text]').input_value() == 'Server bookshelf' # preserve native text behavior
    before=page.evaluate('calls.length');u.fill('https://outside.test/x');page.wait_for_timeout(400);assert page.evaluate('calls.length')==before
    u.fill('slow');page.wait_for_function("calls.some(c=>c[1].term==='slow')");u.fill('https://outside.test/x');page.wait_for_timeout(800);assert not page.locator('.bspl-inline-results').is_visible()
    u.fill('Server');page.wait_for_function("document.querySelectorAll('.bspl-inline-item').length===4");u.press('Escape');assert not page.locator('.bspl-inline-results').is_visible()
    u=mount(False);u.fill('Server');page.get_by_role('option',name='Server page',exact=False).click();assert u.input_value()==base+'/books/test/page/demo'
    browser.close()
print('Inline search fixture passed')

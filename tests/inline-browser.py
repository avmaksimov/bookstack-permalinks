#!/usr/bin/env python3
"""Lexical-style and TinyMCE-style browser fixtures; no live BookStack required."""
from pathlib import Path
import os, json
from playwright.sync_api import sync_playwright
root = Path(__file__).resolve().parents[1]
base = 'https://example.test/kb'
editor_js = (root/'assets/editor.js').read_text()
inline_js = (root/'assets/inline-search.js').read_text()
css = (root/'assets/inline-search.css').read_text()
messages = dict(clear_url='Clear URL', search_hint='Type to search', search_loading='Searching', search_empty='No results', search_error='Search unavailable', search_results='Search results', current_heading='Current heading', bookshelf='Shelf', book='Book', chapter='Chapter', page='Page')
icons = '<template id="bspl-inline-icons">'+''.join(f'<span data-bspl-icon="{t}">{t}</span>' for t in ['bookshelf','book','chapter','page','heading'])+'</template>'
fixture = icons + '''<div class="editor-form-modal"><form><div class="editor-action-input-container"><div class="editor-link-field-container"><div><label>URL</label><input name="url" list="headers"></div><datalist id="headers"><option value="header-test" label="Local Heading"></option></datalist></div><button type="button">Browse</button></div><input name="text"><input name="title"><button type="submit">Apply</button></form></div>'''
rows = ''.join(f'<a href="{base}{path}" data-entity-type="{t}" data-entity-id="{i}" class="entity-list-item"><h4 class="entity-list-item-name">Server <mark>{t}</mark></h4><div class="entity-item-snippet"><span class="text-book">IT</span></div></a>' for t,i,path in [('bookshelf',12,'/shelves/test'),('book',42,'/books/test'),('chapter',87,'/books/test/chapter/demo'),('page',123,'/books/test/page/demo')])
rows += '<a class="entity-list-item" data-entity-type="page" data-entity-id="99" href="https://evil.test/kb/books/test/page/demo"><h4 class="entity-list-item-name">Bad</h4></a>'
common = '''({rows,base})=>{window.calls=[];window.submitCount=0;window.$http={get:async (path,params)=>{calls.push([path,params]); if(params.term==='slow') await new Promise(r=>setTimeout(r,700)); if(path==='/permalinks/lookup') return {data:{entity:params.path==='link/123'||params.path==='books/test/page/demo'?{type:'page',id:123,name:'Server page',link:base+'/books/test/page/demo'}:null}};return {data:params.term==='none'?'':rows}}};}'''
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'), args=['--no-sandbox'])
    page = browser.new_page()
    def mount_script(enabled):
        page.add_script_tag(content='(()=>{const base='+json.dumps(base)+';const usePermalinksInEditor='+json.dumps(enabled)+';const inlineMessages='+json.dumps(messages)+';'+editor_js+'\n'+inline_js+'})();')
    def mount(enabled):
        page.set_content(fixture+'<style>'+css+'</style>')
        page.evaluate(common,{'rows':rows,'base':base})
        page.evaluate('''()=>{document.querySelector('form').addEventListener('submit',e=>{e.preventDefault();submitCount++});const input=document.querySelector('[name=url]'); input.addEventListener('input',()=>{if(input.value==='header-test'){queueMicrotask(()=>{input.value='#header-id';input.dispatchEvent(new Event('change'));});}});}''')
        mount_script(enabled)
        return page.locator('[name=url]')
    def width_equal(input,panel):
        assert abs(input.bounding_box()['width']-panel.bounding_box()['width'])<1
    def select(name):
        page.get_by_role('option').filter(has=page.get_by_text(name,exact=True)).click()
    u=mount(True);u.focus();panel=page.locator('.bspl-inline-panel');clear=page.get_by_role('button',name='Clear URL');dialog=page.locator('.editor-form-modal')
    fixed_height=panel.bounding_box()['height']; assert fixed_height==220; width_equal(u,panel)
    original_box=dialog.bounding_box();assert clear.is_hidden();assert page.locator('.bspl-inline-preview').count()==0
    select('Local Heading');assert u.input_value()=='#header-id';assert clear.is_visible();assert page.get_by_role('option',name='Local Heading',exact=False).get_attribute('aria-selected')=='true'
    u.fill('Server');u.press('Space');u.press('x');assert u.input_value()=='Server x'
    page.wait_for_function("document.querySelectorAll('.bspl-inline-item').length===4")
    assert dialog.bounding_box()==original_box; width_equal(u,panel)
    assert page.get_by_role('option',name='Bad').count()==0
    u.press('ArrowDown');u.press('Enter');assert u.input_value()==base+'/link-shelf/12'
    assert page.locator('.bspl-inline-item').count()==4;assert page.evaluate('submitCount')==0
    assert page.locator('[name=text]').input_value()=='Server bookshelf'
    page.locator('[name=text]').focus();assert page.locator('.bspl-inline-results').is_visible();select('Server book');assert u.input_value()==base+'/link-book/42'
    assert page.locator('[name=text]').input_value()=='Server book'
    page.locator('[name=text]').fill('Custom');select('Server chapter');assert page.locator('[name=text]').input_value()=='Custom'
    assert dialog.bounding_box()==original_box; width_equal(u,panel)
    u.fill(base+'/books/test/page/demo#heading');page.get_by_role('option',name='Server page',exact=False).wait_for();select('Server page');assert u.input_value()==base+'/link/123#heading'
    u.fill(base+'/link/123');page.get_by_role('option',name='Server page',exact=False).wait_for();assert page.locator('.bspl-inline-item').first.get_attribute('aria-selected')=='true'
    assert clear.is_visible(); text_before=page.locator('[name=text]').input_value(); title_before=page.locator('[name=title]').input_value()
    clear.click();assert u.input_value()=='';assert clear.is_hidden();assert u.evaluate('(el)=>document.activeElement===el');assert not page.locator('[aria-selected=true]').count();assert page.locator('[name=text]').input_value()==text_before;assert page.locator('[name=title]').input_value()==title_before;assert dialog.bounding_box()==original_box;assert page.evaluate('submitCount')==0
    u.fill('slow');page.wait_for_function("calls.some(c=>c[1].term==='slow')");clear.click();page.wait_for_timeout(800);assert page.get_by_role('option',name='Server page',exact=False).count()==0
    before=page.evaluate('calls.length');u.fill('https://outside.test/x');page.wait_for_timeout(400);assert page.evaluate('calls.length')==before
    u.fill('slow');page.wait_for_function("calls.some(c=>c[1].term==='slow')");u.fill('https://outside.test/x');page.wait_for_timeout(800);assert not page.locator('.bspl-inline-results').is_visible()
    u.fill('Server');page.wait_for_function("document.querySelectorAll('.bspl-inline-item').length===4");u.press('Escape');assert not page.locator('.bspl-inline-results').is_visible()
    u=mount(False);u.fill('Server');select('Server page');assert u.input_value()==base+'/books/test/page/demo'
    # TinyMCE-shaped native adapter fixture with late skin and browse button.
    page.set_content(icons+'<div class="tox-dialog__popups">Native history</div><style>'+css+'</style><style>.tox :not(svg):not(rect){background:0 0;border:0;box-shadow:none;float:none;height:auto;margin:0;max-width:none;outline:0;padding:0;position:static;width:auto}.tox .tox-dialog{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:480px;display:flex;flex-direction:column}.tox .tox-form{display:flex;flex:1;flex-direction:column}.tox .tox-form__group{box-sizing:border-box;margin-bottom:4px}.tox .tox-form__group .field-row{display:flex}.tox .field-row input{flex:1;min-width:0}</style>')
    page.evaluate(common,{'rows':rows,'base':base})
    page.evaluate('''()=>{window.saved=[];window.nativeCloses=0;window.nativeChanges=0;document.addEventListener('keydown',e=>{if(e.key===' ' && e.target.matches('.tox-dialog input.tox-textfield')){e.preventDefault();e.stopPropagation()}},true);window.tiny={windowManager:{open(spec){const el=document.createElement('div');el.className='tox-dialog';el.innerHTML='<div class="tox-form"><div class="tox-form__group"><label>URL</label><div class="field-row"><input class="tox-textfield" type="url"><button type="button">Browse</button></div></div><div class="tox-form__group"><input name="text"></div><input name="title"></div>';const outer=document.createElement('div');outer.className='tox';outer.append(el);document.body.append(outer);const u=el.querySelector('input[type=url]');const data=structuredClone(spec.initialData||{url:{value:''},text:'',title:''});u.value=data.url.value;el.querySelector('[name=text]').value=data.text||'';el.querySelector('[name=title]').value=data.title||'';u.addEventListener('input',()=>{u.value=u.value.trim();data.url={value:u.value};if(!spec.initialData.text)data.text=u.value;spec.onChange?.(api,{name:'url'});});u.focus();const api={getData:()=>structuredClone(data),setData(next){Object.assign(data,next);u.value=data.url.value;el.querySelector('[name=text]').value=data.text||'';el.querySelector('[name=title]').value=data.title||'';},close(){outer.remove();spec.onClose?.();},save(){saved.push(structuredClone(data));this.close();},nativePick(value){data.url={value};u.value=value;spec.onChange?.(this,{name:'url'});}};return api;}},on(){}};window.tinymce={get:id=>id==='html-editor'?tiny:null};window.linkSpec=(text='')=>({title:'Insert/Edit Link',body:{type:'panel',items:[{name:'url',type:'urlinput',filetype:'file'}]},initialData:{url:{value:''},text,title:''},onChange(api,details){nativeChanges++;if(details.name==='url'&&!text){const d=api.getData();api.setData({text:d.url.value});}},onClose(){nativeCloses++}});}''')
    mount_script(True);page.evaluate("document.dispatchEvent(new CustomEvent('editor-tinymce::setup',{detail:{editor:tiny}}));window.api=tiny.windowManager.open(linkSpec())")
    u=page.locator('.tox-dialog input.tox-textfield');panel=page.locator('.bspl-inline-panel');clear=page.get_by_role('button',name='Clear URL');dialog=page.locator('.tox-dialog');page.wait_for_timeout(100)
    width_equal(u,panel);original_box=dialog.bounding_box();assert panel.bounding_box()['height']==220;assert clear.is_hidden();assert page.locator('.tox-dialog__popups').is_hidden();assert page.locator('.bspl-inline-preview').count()==0
    u.fill('Server');u.press('Space');page.wait_for_timeout(350);assert u.input_value()=='Server ';u.press('x');assert u.input_value()=='Server x'
    page.wait_for_function("document.querySelectorAll('.bspl-inline-item').length===4");assert dialog.bounding_box()==original_box
    u.press('ArrowDown');u.press('Enter');assert u.input_value()==base+'/link-shelf/12';assert page.evaluate('api.getData().text')=='Server bookshelf'
    select('Server book');assert page.evaluate('api.getData().text')=='Server book';assert page.locator('.bspl-inline-item').count()==4
    before=page.evaluate('calls.length');native_before=page.evaluate('nativeChanges')
    page.evaluate('(url)=>api.nativePick(url)',base+'/books/test/page/demo#native')
    page.wait_for_function("api.getData().url.value.endsWith('/link/123#native')")
    assert page.evaluate('api.getData().text')=='Server page';assert page.evaluate('api.getData().title')=='Server page'
    assert page.locator('.bspl-inline-item').first.get_attribute('aria-selected')=='true';assert page.evaluate('nativeChanges')==native_before+1
    assert page.evaluate('calls.length')==before+1
    before=page.evaluate('calls.length');page.evaluate('(url)=>api.nativePick(url)','https://outside.test/selected');page.wait_for_timeout(350)
    assert page.evaluate('calls.length')==before;assert page.locator('.bspl-inline-results').is_hidden();assert u.input_value()=='https://outside.test/selected'
    before=page.evaluate('calls.length');u.fill(base+'/link/123#h');page.get_by_role('option',name='Server page',exact=False).wait_for();assert page.evaluate('calls.length')==before+1
    select('Server page');assert page.evaluate('api.getData().url.value')==base+'/link/123#h'
    assert dialog.bounding_box()==original_box; width_equal(u,panel)
    bounds=u.bounding_box(); cb=clear.bounding_box(); assert bounds['x']<=cb['x'] and cb['x']+cb['width']<=bounds['x']+bounds['width'] and bounds['y']<=cb['y'] and cb['y']+cb['height']<=bounds['y']+bounds['height']
    page.evaluate('api.save()');assert page.evaluate('saved[0].url.value')==base+'/link/123#h';assert not page.evaluate("document.body.classList.contains('bspl-tiny-search-active')")
    page.evaluate("window.api=tiny.windowManager.open(linkSpec('Selected text'))");u=page.locator('.tox-dialog input.tox-textfield');u.fill('Server');select('Server page');assert page.evaluate('api.getData().text')=='Selected text'
    page.evaluate("api.setData({title:'Custom title'})");page.evaluate('(url)=>api.nativePick(url)',base+'/books/test/page/demo#edit')
    page.wait_for_function("api.getData().url.value.endsWith('/link/123#edit')")
    assert page.evaluate('api.getData().text')=='Selected text';assert page.evaluate('api.getData().title')=='Custom title'
    title_before=page.evaluate('api.getData().title');clear.click();assert u.input_value()=='';assert page.evaluate('api.getData().url.value')=='';assert page.evaluate('api.getData().text')=='Selected text';assert page.evaluate('api.getData().title')==title_before;assert clear.is_hidden();assert u.evaluate('(el)=>document.activeElement===el');assert page.locator('.tox-dialog__popups').is_hidden();assert page.locator('.bspl-inline-results').is_hidden();assert dialog.bounding_box()==original_box
    u.fill('a');assert page.locator('.tox-dialog__popups').is_hidden();u.fill('');assert page.locator('.tox-dialog__popups').is_hidden();u.fill('https://outside.test');assert page.locator('.tox-dialog__popups').is_visible();u.fill('');assert page.locator('.tox-dialog__popups').is_hidden()
    u.fill('none');page.get_by_role('status').filter(has_text='No results').wait_for();u.fill('#anchor');assert page.locator('.tox-dialog__popups').is_visible()
    page.evaluate('api.close()');assert page.evaluate('nativeCloses')==2
    page.evaluate("window.api=tiny.windowManager.open({...linkSpec(),title:'Insert/Edit Image',body:{type:'panel',items:[{name:'src',type:'urlinput',filetype:'image'}]}})");assert page.locator('.tox-dialog input.tox-textfield').get_attribute('type')=='url';assert page.locator('.bspl-inline-results').count()==0
    browser.close()
print('Lexical and TinyMCE style browser fixtures passed')

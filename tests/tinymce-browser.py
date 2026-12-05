#!/usr/bin/env python3
"""TinyMCE 6.8-style native dialog/API fixture, not a running TinyMCE or BookStack instance."""
from pathlib import Path
import os, json
from playwright.sync_api import sync_playwright
root = Path(__file__).resolve().parents[1]
base = 'https://example.test/kb'
editor_js = (root/'assets/editor.js').read_text()
inline_js = (root/'assets/inline-search.js').read_text()
css = (root/'assets/inline-search.css').read_text()
messages = dict(search_hint='Type to search', search_loading='Searching', search_empty='No results', search_error='Search unavailable', search_results='Search results', current_heading='Current heading', bookshelf='Shelf', book='Book', chapter='Chapter', page='Page')
fixture = '<template id="bspl-inline-icons">'+''.join(f'<span data-bspl-icon="{t}">{t}</span>' for t in ['bookshelf','book','chapter','page','heading'])+'</template><div class="tox-dialog__popups">Native history</div>'
rows = ''.join(f'<a href="{base}{path}" data-entity-type="{t}" data-entity-id="{i}" class="entity-list-item"><h4 class="entity-list-item-name">API {t}</h4><div class="entity-item-snippet"><span class="text-book">IT</span></div></a>' for t,i,path in [('bookshelf',12,'/shelves/test'),('book',42,'/books/test'),('chapter',87,'/books/test/chapter/demo'),('page',123,'/books/test/page/demo')])
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'), args=['--no-sandbox'])
    page = browser.new_page()
    # The real TinyMCE skin loads after the module and resets all descendant boxes.
    page.set_content(fixture+'<style>'+css+'</style><style>.tox :not(svg):not(rect){background:0 0;border:0;box-shadow:none;float:none;height:auto;margin:0;max-width:none;outline:0;padding:0;position:static;width:auto}.tox .tox-dialog{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:480px;display:flex;flex-direction:column}.tox .tox-form{display:flex;flex:1;flex-direction:column}.tox .tox-form__group{box-sizing:border-box;margin-bottom:4px}</style>')
    page.evaluate('''rows=>{
        window.calls=[];window.saved=[];window.nativeCloses=0;
        window.$http={get:async (path,params)=>{calls.push([path,params]);return {data:params.term==='none'?'':params.term==='one'?rows.split('</a>')[0]+'</a>':rows}}};
        document.addEventListener('keydown',e=>{if(e.key===' ' && e.target.matches('.tox-dialog input.tox-textfield')){e.preventDefault();e.stopPropagation()}},true);
        window.tiny={windowManager:{open(spec){
            const el=document.createElement('div');el.className='tox-dialog';
            el.innerHTML='<div class="tox-form"><div class="tox-form__group"><label>URL</label><input class="tox-textfield" type="url"><button type="button">Browse</button></div><div class="tox-form__group"><input name="text"></div><input name="title"></div>';
            const outer=document.createElement('div');outer.className='tox';outer.append(el);document.body.append(outer);const u=el.querySelector('input[type=url]');
            const data=structuredClone(spec.initialData||{url:{value:''},text:'',title:''});
            u.value=data.url.value;el.querySelector('[name=text]').value=data.text||'';el.querySelector('[name=title]').value=data.title||'';
            // Representative native URL-input handling which consumes Space and auto-fills text.
            u.addEventListener('keydown',e=>{if(e.key===' ')e.preventDefault()});
            // Match the exact trim-on-input behavior in TinyMCE 6.8.4's urlinput-events.
            u.addEventListener('input',()=>{u.value=u.value.trim();data.url={value:u.value};if(!spec.initialData.text)data.text=u.value;});
            u.focus();
            return {getData:()=>structuredClone(data),setData(next){Object.assign(data,next);u.value=data.url.value;el.querySelector('[name=text]').value=data.text||'';el.querySelector('[name=title]').value=data.title||'';},close(){outer.remove();spec.onClose?.();},save(){saved.push(structuredClone(data));this.close();}};
        }},on(){}};
        window.tinymce={get:id=>id==='html-editor'?tiny:null};
        window.linkSpec=(text='')=>({title:'Insert/Edit Link',body:{type:'panel',items:[{name:'url',type:'urlinput',filetype:'file'}]},initialData:{url:{value:''},text,title:''},onClose(){nativeCloses++}});
    }''', rows)
    page.add_script_tag(content='(()=>{const base='+json.dumps(base)+';const usePermalinksInEditor=true;const inlineMessages='+json.dumps(messages)+';'+editor_js+'\n'+inline_js+'})();')
    # The same adapter may be called again by the editor's lifecycle event.
    page.evaluate("document.dispatchEvent(new CustomEvent('editor-tinymce::setup',{detail:{editor:tiny}}));window.api=tiny.windowManager.open(linkSpec())")
    u=page.locator('.tox-dialog input.tox-textfield');assert u.get_attribute('type')=='text'
    panel=page.locator('.bspl-inline-panel');fixed_height=panel.bounding_box()['height'];assert fixed_height==220
    dialog=page.locator('.tox-dialog');original_box=dialog.bounding_box()
    u.fill('API');u.press('Space');page.wait_for_timeout(350);assert u.input_value()=='API ';u.press('x');assert u.input_value()=='API x'
    u.evaluate('(el)=>el.setSelectionRange(3,5)');u.press('Space');u.press('x');assert u.input_value()=='API x'
    assert panel.bounding_box()['height']==fixed_height
    page.wait_for_function("calls.some(c=>c[1].term==='API x')")
    page.wait_for_function("document.querySelectorAll('.bspl-inline-item').length===4")
    assert panel.bounding_box()['height']==fixed_height
    assert page.locator('.bspl-inline-results').evaluate('(el)=>getComputedStyle(el).overflowY')=='auto'
    assert dialog.bounding_box()==original_box
    u.fill('one');page.wait_for_function("document.querySelectorAll('.bspl-inline-item').length===1");assert dialog.bounding_box()==original_box
    u.fill('none');page.get_by_role('status').filter(has_text='No results').wait_for();assert dialog.bounding_box()==original_box
    u.fill('API x');page.wait_for_function("document.querySelectorAll('.bspl-inline-item').length===4");assert dialog.bounding_box()==original_box
    assert page.locator('.tox-dialog__popups').is_hidden()
    assert page.locator('.bspl-inline-results').count()==1
    assert page.locator('.bspl-inline-item [data-bspl-icon=page]').count()==1
    assert page.locator('.bspl-inline-path').first.inner_text()=='IT'
    u.press('ArrowDown');u.press('Enter');assert u.input_value()==base+'/link-shelf/12'
    assert page.evaluate('api.getData().text')=='API bookshelf'
    assert page.evaluate('api.getData().title')=='API bookshelf'
    page.evaluate('api.save()');assert page.evaluate('saved[0].url.value')==base+'/link-shelf/12'
    assert not page.evaluate("document.body.classList.contains('bspl-tiny-search-active')")
    page.evaluate("window.api=tiny.windowManager.open(linkSpec('Selected text'))")
    u=page.locator('.tox-dialog input.tox-textfield');u.fill('API');page.get_by_role('option',name='API page',exact=False).click()
    assert page.evaluate('api.getData().text')=='Selected text'
    assert u.input_value()==base+'/link/123'
    u.fill('none');page.get_by_role('status').filter(has_text='No results').wait_for();assert panel.bounding_box()['height']==fixed_height
    u.fill('');assert panel.bounding_box()['height']==fixed_height
    u.fill('#anchor');assert page.locator('.tox-dialog__popups').is_visible()
    before=page.evaluate('calls.length');u.fill('https://outside.test');page.wait_for_timeout(350);assert page.evaluate('calls.length')==before
    u.fill('API');page.wait_for_function("document.querySelectorAll('.bspl-inline-item').length===4");u.press('Escape');assert page.locator('.bspl-inline-results').is_hidden();assert page.locator('.tox-dialog').is_visible()
    page.evaluate('api.close()');assert page.evaluate('nativeCloses')==2
    page.evaluate("window.api=tiny.windowManager.open({...linkSpec(),title:'Insert/Edit Image',body:{type:'panel',items:[{name:'src',type:'urlinput',filetype:'image'}]}})")
    assert page.locator('.tox-dialog input.tox-textfield').get_attribute('type')=='url';assert page.locator('.bspl-inline-results').count()==0
    browser.close()
print('TinyMCE-style native dialog fixture passed')

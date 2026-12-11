import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const css=readFileSync(new URL('../hwp-update-notice.css',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const brightness=hex=>hex.match(/../g).map(v=>parseInt(v,16)/255)
  .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
  .reduce((sum,v,i)=>sum+[.2126,.7152,.0722][i]*v,.05);

test('Production refresh uses its branded button palette with readable contrast in both appearances',()=>{
  const dark=css.match(/\\.hwp-update-notice\\{--hwp-refresh-fill:#([0-9a-f]{6});--hwp-refresh-ink:#([0-9a-f]{6})/i);
  const light=css.match(/\\[data-hwp-appearance="light"\\] \\.hwp-update-notice\\{--hwp-refresh-fill:#([0-9a-f]{6});--hwp-refresh-ink:#([0-9a-f]{6}|fff)/i);
  assert.ok(dark&&light);
  for(const [,,ink] of [dark,light])assert.ok(ink);
  for(const [,fill,ink] of [dark,light]){
    const [a,b]=[brightness(fill),brightness(ink==='fff'?'ffffff':ink)];
    assert.ok(Math.max(a,b)/Math.min(a,b)>=4.5);
  }
  assert.match(css,/button\\{[^}]*background:var\\(--hwp-refresh-fill\\);color:var\\(--hwp-refresh-ink\\)/);
  assert.match(html,/href="\\.\\/hwp-update-notice\\.css\\?v=[^"\\s]+"/);
});

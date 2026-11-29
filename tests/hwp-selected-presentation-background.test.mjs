
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../hwp-access.css',import.meta.url),'utf8');
test('selected presentation background and border are independent left pane settings',()=>{
 const start=html.indexOf('function colorStyle(item,pres)'),end=html.indexOf('function itemFont(',start);
 const style=new Function('e',html.slice(start,end)+';return colorStyle');
 const row={bgColor:'#111111',fontColor:'#eeeeee'},p={category:'other'};
 const appearance={serviceBorder:'#ff0000',serviceSelectedBackground:'#0000ff'};
 const a=style({doc:{settings:{appearance}}})(row,p);
 const b=style({doc:{settings:{appearance:{...appearance,serviceSelectedBackground:'#008800'}}}})(row,p);
 assert.equal(a['--service-border'],'#ff0000');
 assert.equal(a['--service-selected-bg'],'#0000ff');
 assert.equal(b['--service-border'],a['--service-border']);
 assert.equal(b['--service-selected-bg'],'#008800');
 assert.equal(b['--service-bg'],a['--service-bg']);
 assert.ok(html.includes('children:`Selected presentation border`'));
 assert.ok(html.includes('children:"Selected presentation background"'));
 const selection=css.slice(css.indexOf('.app .service-list .service-row.service-presentation.hwp-presentation-selected'),css.indexOf('.app .hwp-presentation-live-slot'));
 assert.ok(selection.includes('background:var(--service-selected-bg,#3c3022)!important'));
 assert.ok(selection.includes('outline:2px solid var(--service-border,#e2a04a)!important'));
});

test('selected presentation font is independent of background, border, and unselected font',()=>{
 const start=html.indexOf('function colorStyle(item,pres)'),end=html.indexOf('function itemFont(',start);
 const style=new Function('e',html.slice(start,end)+';return colorStyle');
 const row={bgColor:'#111111',fontColor:'#eeeeee'},p={category:'other'};
 const appearance={serviceBorder:'#ff0000',serviceSelectedBackground:'#0000ff',serviceSelectedFont:'#00ff00'};
 const a=style({doc:{settings:{appearance}}})(row,p);
 const b=style({doc:{settings:{appearance:{...appearance,serviceSelectedFont:'#abcdef'}}}})(row,p);
 assert.equal(a['--service-selected-font'],'#00ff00');
 assert.equal(b['--service-selected-font'],'#abcdef');
 for(const k of ['--service-bg','--service-border','--service-selected-bg','color'])assert.equal(a[k],b[k]);
 assert.equal(b.color,'#eeeeee');
 assert.ok(html.includes('children:"Selected presentation font color"'));
 assert.ok(css.includes('color:var(--service-selected-font,#ffffff)!important'));
});

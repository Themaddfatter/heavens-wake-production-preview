import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('HWP includes independent language bindings in the Points template and both template panels',()=>{
 assert.match(html,/HWP_POINT_THEME="theme_hwp_sermon_point"/);
 assert.ok(html.includes('["hwpPointEs","Spanish",95,400,82]'));
 assert.ok(html.includes('["hwpPointEn","English",585,400,82]'));
 assert.ok(html.includes('binding:"hwpPointDivider"'));
 assert.match(html,/function hwpEnsurePointTemplate\(doc\)/);
 assert.match(html,/pointData\[object\.binding\]/);
 assert.equal((html.match(/M\.jsx\(HwpPointTemplateSection,/g)||[]).length,2);
 assert.ok(html.includes('["Point","#c4a574","standard"]'));
});
test('HWP single scripture presentation retains point slides',()=>{
 const start=html.indexOf('function hwpApplyScriptureLayout(doc,serviceId)');
 assert.ok(start>=0);
 const body=html.slice(start,html.indexOf('function hwpBookmarkEntries',start));
 assert.match(body,/p\.hwpSermonPoint===true/);
 assert.match(body,/sources\.find\(s=>s\.presentation\.category==="scripture"\)/);
});

test('the library contains one actual Points presentation before any sermon is published',async()=>{
 const {runInNewContext}=await import('node:vm');
 const start=html.indexOf('const HWP_POINT_LIBRARY_ID='),end=html.indexOf('function hwpDualTemplateForDoc',start);
 const theme={id:'theme_hwp_sermon_point',background:{type:'none'},canvasObjects:[{id:'es',kind:'text',binding:'hwpPointEs',name:'Spanish',text:'Spanish',x:120,y:95,width:1680,height:400,textStyle:{fontSize:82}},{id:'divider',kind:'rect',binding:'hwpPointDivider',x:456,y:538,width:1008,height:4},{id:'en',kind:'text',binding:'hwpPointEn',name:'English',text:'English',x:120,y:585,width:1680,height:400,textStyle:{fontSize:82}}]};
 const label={id:'label_hwp_point',name:'Point',color:'#c4a574'};
 const ctx={structuredClone,HWP_POINT_THEME:theme.id,hwpDefaultPointTheme:()=>theme,hwpRegisteredLabel:()=>label,hwpLabelFields:l=>({name:l.name,color:l.color,labelId:l.id}),hwpDualTemplateRevision:t=>JSON.stringify(t)};
 const ensure=runInNewContext(html.slice(start,end)+';hwpEnsurePointTemplate',ctx);
 const initial={themes:[],presentations:[],libraries:[{id:'library'}]};
 const next=ensure(initial),p=next.presentations[0];
 assert.equal(next.presentations.length,1);
 assert.equal(p.name,'Points');assert.equal(p.category,'other');assert.equal(p.hwpSermonPoint,undefined);assert.equal(p.libraryId,'library');
 assert.equal(p.groups[0].name,'Point');assert.equal(p.slides.length,1);
 assert.equal(p.slides[0].objects.find(o=>o.binding==='hwpPointEs').text,'Spanish');
 assert.equal(p.slides[0].objects.find(o=>o.binding==='hwpPointEn').text,'English');
 assert.equal(ensure(next),next);
 const edited={...next,presentations:[{...p,slides:[{...p.slides[0],objects:p.slides[0].objects.map(o=>o.binding==='hwpPointEs'?{...o,text:'La fe'}:o)}]}]};
 assert.equal(ensure(edited),edited);
 const revised={...edited,themes:[{...theme,canvasObjects:theme.canvasObjects.map(o=>o.binding==='hwpPointEs'?{...o,y:100}:o)}]};
 const updated=ensure(revised).presentations[0].slides[0].objects.find(o=>o.binding==='hwpPointEs');
 assert.equal(updated.text,'La fe');assert.equal(updated.y,100);
 const filter=runInNewContext(html.slice(html.indexOf('function hwpIsLibraryPresentation('),html.indexOf('function hwpRemoveServiceScriptures('))+';hwpIsLibraryPresentation');
 assert.equal(filter(p),true);
});

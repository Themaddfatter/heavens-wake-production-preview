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

test('local scripture additions cannot regroup across the server-placed Sermon Title for one or multiple speakers',()=>{
 const start=html.indexOf('function hwpApplyScriptureLayout(doc,serviceId)');
 const end=html.indexOf('function hwpBookmarkEntries',start);
 let expanded=0;
 const run=new Function('hwpScriptureLayoutMode','hwpExpandAllScripture',html.slice(start,end)+';return hwpApplyScriptureLayout')(
  ()=> 'separate', doc=>{expanded++;return doc}
 );
 const title={id:'title',presentationId:'one-title-deck',hwpScheduleSync:'sermon-title',hwpSermonTitleSlideId:'public-cue'};
 const second={...title,id:'second',hwpSermonTitleSlideId:'second-cue'};
 const heading={id:'sermon',header:'Sermon'};
 const main={id:'main',hwpScheduleSync:'sermon'},reading={id:'other-verse',hwpScheduleSync:'sermon'},point={id:'point',hwpScheduleSync:'sermon'},addition={id:'quick-add'};
 const deck={id:'one-title-deck',hwpSermonTitleServiceId:'schedule',slides:[
  {id:'public-cue',enabled:true,hwpSermonTitleData:{hwpSermonTitleEn:'Title'}},
  {id:'second-cue',enabled:true,hwpSermonTitleData:{hwpSermonTitleEn:'Title two'}}
 ]};
 for(const items of [[heading,title,reading,point,addition],[heading,main,title,reading,point,addition],[heading,main,title,reading,point,second,addition]]){
  const doc={presentations:[deck],playlists:[{id:'service',hwpScheduleId:'schedule',items}]};
  assert.equal(run(doc,'service'),doc);
  assert.deepEqual(doc.playlists[0].items,items);
 }
 assert.equal(expanded,0);
 const unpositioned={presentations:[deck],playlists:[{id:'service',hwpScheduleId:'schedule',items:[heading,main,reading,point,addition]}]};
 assert.equal(run(unpositioned,'service'),unpositioned);
 assert.equal(expanded,1,'normal workspace scripture layout stays available without an exact managed title');
 const wrongService={presentations:[deck],playlists:[{id:'service',hwpScheduleId:'other',items:[heading,main,title,reading,point,addition]}]};
 assert.equal(run(wrongService,'service'),wrongService);
 assert.equal(expanded,2,'a title owned by another schedule cannot block normal grouping');
});

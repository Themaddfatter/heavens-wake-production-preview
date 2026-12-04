import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('HWP exposes only inside service rows attached to the Sermon header and validates every cue',()=>{
 const start=html.indexOf('function hwpServiceRowPermitsSlide('),end=html.indexOf('function hwpWorshipActive(',start);
 assert.ok(start>=0&&end>start);
 const helpers=new Function(html.slice(start,end)+`
 function hwpServiceSpeakerRowName(row,name){return name}
 function hwpServiceZone(row){return row.serviceZone||'inside'}
 function hwpPermanentServiceName(row){return row.permanentHeaderKey==='sermon'||row.header==='Sermon'?'Sermon':null}
 function Ce(p){return p.slides.map((slide,index)=>({slide,index,group:p.groups[0]}))}
 function hwpBibleVisibleObjects(s){return s.objects||[]}
 return {hwpSermonRows,hwpSermonManifest,hwpSermonTarget,hwpSermonActive};
 `)();
 const p={id:'p',name:'Reference',category:'scripture',groups:[{name:'Reading'}],slides:[{id:'s',objects:[{kind:'text',text:'Actual scripture'}]},{id:'off',enabled:false}]};
 const service={hwpScheduleId:'service',items:[{id:'h',header:'Sermon',permanentHeaderKey:'sermon'},{id:'praise',header:'Praise Songs'},{id:'row',presentationId:'p',groupHeaderId:'h'},{id:'other',presentationId:'p',groupHeaderId:'praise'},{id:'after',presentationId:'p',groupHeaderId:'h',serviceZone:'after'}]};
 const state={doc:{presentations:[p],settings:{bible:{}}},live:{hwpScheduleId:'service',hwpServiceItemId:'row',presentationId:'p',slideId:'s',cueIndex:0}};
 const target={itemId:'row',presentationId:'p',slideId:'s',cueIndex:0};
 assert.deepEqual(helpers.hwpSermonRows(service).map(row=>row.id),['row']);
 assert.equal(helpers.hwpSermonManifest(state,service)[0].slides[0].text,'Actual scripture');
 assert.deepEqual(helpers.hwpSermonTarget(state,service,target),target);
 assert.equal(helpers.hwpSermonTarget(state,service,{...target,itemId:'other'}),null);
 assert.equal(helpers.hwpSermonTarget(state,service,{...target,slideId:'off',cueIndex:1}),null);
 assert.deepEqual(helpers.hwpSermonActive(state,service),target);
 assert.equal(helpers.hwpSermonActive({...state,live:{...state.live,hwpServiceItemId:'other'}},service),null);
});
test('HWP remote scope preserves worship and verifies sermon commands independently',()=>{
 assert.ok(html.includes('command.scope==="sermon"?hwpSermonTarget'));
 assert.ok(html.includes('verified=t.scope==="sermon"?hwpSermonTarget'));
 assert.ok(html.includes('payload.sermons=sermons'));
 assert.ok(html.includes('payload.sermonPreviewSnapshot=sermonPreviewSnapshot'));
 assert.ok(html.includes('scope:command.scope'));
});
test('positioned title rows isolate speakers in one deck without renumbering or accepting a cross-speaker take',()=>{
 const start=html.indexOf('function hwpServiceRowPermitsSlide('),end=html.indexOf('function hwpWorshipActive(',start);
 const helpers=new Function(html.slice(start,end)+`
 function hwpServiceZone(row){return row.serviceZone||'inside'}
 function hwpPermanentServiceName(row){return row.header==='Sermon'?'Sermon':null}
 function Ce(p){return p.slides.map((slide,index)=>({slide,index,group:{name:'Title'}}))}
 function hwpBibleVisibleObjects(s){return s.objects||[]}
 function hwpServiceSpeakerRowName(row,name){return name}
 return {hwpServiceRowCues,hwpSermonManifest,hwpSermonTarget};
 `)();
 const deck={id:'one-deck',name:'Sermon Title',slides:['template','first','second'].map(id=>({id,enabled:true,objects:[{kind:'text',text:id}]}))};
 const first={id:'first-row',presentationId:deck.id,groupHeaderId:'sermon',hwpSermonTitleSlideId:'first',speakerPosition:1};
 const second={id:'second-row',presentationId:deck.id,groupHeaderId:'sermon',hwpSermonTitleSlideId:'second',speakerPosition:2};
 const service={hwpScheduleId:'service',items:[{id:'sermon',header:'Sermon'},first,second]};
 const state={doc:{presentations:[deck],settings:{bible:{}}}};
 assert.deepEqual(helpers.hwpServiceRowCues(deck).map(c=>c.slide.id),['template','first','second']);
 assert.deepEqual(helpers.hwpServiceRowCues(deck,first).map(c=>c.index),[1]);
 assert.deepEqual(helpers.hwpServiceRowCues(deck,second).map(c=>c.index),[2]);
 assert.equal(helpers.hwpSermonManifest(state,service)[1].slides[0].text,'second');
 assert.equal(helpers.hwpSermonManifest(state,service)[1].slides.length,1);
 const target={itemId:second.id,presentationId:deck.id,slideId:'second',cueIndex:2};
 assert.deepEqual(helpers.hwpSermonTarget(state,service,target),target);
 assert.equal(helpers.hwpSermonTarget(state,service,{...target,itemId:first.id}),null);
 assert.equal(helpers.hwpSermonTarget(state,service,{...target,cueIndex:0}),null);
});

test('operator merge keeps positioned speakers apart but does not change unpositioned Scripture grouping',()=>{
 const start=html.indexOf('function hwpCanMergeServiceScriptureRows('),end=html.indexOf('function hwpMergeServiceScriptures(',start);
 const canMerge=new Function(html.slice(start,end)+';return hwpCanMergeServiceScriptureRows')();
 assert.equal(canMerge([{},{}]),true);
 assert.equal(canMerge([{speakerPosition:1},{speakerPosition:1}]),true);
 assert.equal(canMerge([{speakerPosition:1},{speakerPosition:2}]),false);
 assert.equal(canMerge([{speakerPosition:1},{}]),false);
 assert.equal(canMerge([{hwpSermonSpeakerId:'publication-1'},{hwpSermonSpeakerId:'publication-2'}]),false);
 assert.equal(canMerge([{hwpSermonSpeakerId:'publication-1'},{hwpSermonSpeakerId:'publication-1'}]),true);
});

test('shared on-air cues still accept manual and normal HWP service rows but reject wrong positioned row titles',()=>{
 const read=helper=>html.slice(html.indexOf('function '+helper+'('),html.indexOf('\n}',html.indexOf('function '+helper+'('))+3);
 const apply=new Function(read('hwpServiceRowPermitsSlide')+read('hwpApplySharedLiveCue')+`
 function Ce(p){return p.slides.map((slide,index)=>({index,slide}))}
 function Wt(s){return s}
 return hwpApplySharedLiveCue;
 `)();
 const deck={id:'deck',slides:[{id:'a',enabled:true},{id:'b',enabled:true}]};
 const service={hwpScheduleId:'service',items:[{id:'regular',presentationId:deck.id}]};
 const state={doc:{presentations:[deck],playlists:[service]},live:{}};
 const cue={presentationId:'deck',slideId:'b',cueIndex:1,hwpServiceItemId:'regular',hwpScheduleId:'service'};
 assert.equal(apply(state,cue).live.slideId,'b');
 assert.equal(apply(state,{...cue,hwpScheduleId:null}).live.slideId,'b');
 assert.equal(apply(state,{...cue,hwpServiceItemId:null}).live.slideId,'b');
 const multi={...state,doc:{...state.doc,playlists:[{...service,items:[{id:'regular',presentationId:deck.id,hwpSermonTitleSlideId:'a'},{id:'second',presentationId:deck.id,hwpSermonTitleSlideId:'b'}]}]}};
 assert.equal(apply(multi,cue),multi);
 assert.equal(apply(multi,{...cue,hwpServiceItemId:'wrong'}),multi);
 assert.equal(apply(multi,{...cue,hwpServiceItemId:'second'}).live.slideId,'b');
});

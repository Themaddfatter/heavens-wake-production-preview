import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync('index.html','utf8'),start=html.indexOf('const HWP_SERMON_TITLE_THEME='),end=html.indexOf('function HwpSermonTitleButton',start);
const ctx=vm.createContext({D:o=>o,E:o=>o,w:()=> 'id',structuredClone,_e:(slide,name,id,category)=>({id,name,category,background:slide.background,canvasObjects:slide.objects}),hwpVisibleServices:p=>p,Ee:p=>p});
// Load the real label projection and Library predicate used by the new reusable title source.
// The registry boundary supplies the configured Title label, as it does in the application.
ctx.hwpRegisteredLabel=(doc,name,kind)=>{assert.equal(name,'Title');assert.equal(kind,'normal');return {id:'title-label',name:'Title',color:'#d0a040'}};
for(const name of ['hwpLabelFields','hwpIsLibraryPresentation']){
 const begin=html.indexOf('function '+name+'('),finish=name==='hwpIsLibraryPresentation'?html.indexOf('\n}',begin)+2:html.indexOf('\n',begin);
 vm.runInContext(html.slice(begin,finish),ctx);
}
ctx.Ce=p=>p.slides.map((slide,index)=>({slide,index}));
{const start=html.indexOf("function hwpViewManagedSermonSources(");const stop=html.indexOf("function hwpViewMainSermonScripture(",start);vm.runInContext(html.slice(start,stop),ctx);}
vm.runInContext(html.slice(start,end),ctx);
test('only the editable bilingual title template remains',()=>{
 const themes=ctx.hwpEnsureSermonTitleThemes([]);
 assert.equal(themes.length,1);
 const [bilingual]=themes;
 assert.equal(ctx.hwpEnsureSermonTitleThemes([{id:'theme_hwp_sermon_title_single'},bilingual])[0],bilingual);
 assert.equal(bilingual.id,'theme_hwp_sermon_title');assert.equal(bilingual.canvasObjects.length,5);
 assert.equal(ctx.hwpEnsureSermonTitleThemes(themes),themes);
 assert.equal(ctx.hwpSermonTitleMode({hwpSermonTitleEn:'Faith',hwpSermonTitleEs:'Fe'}),'bilingual');
 assert.equal(ctx.hwpSermonTitleMode({hwpSermonTitleEn:'Faith'}),'bilingual');
});
test('migration preserves custom layout and does not recreate intentionally deleted fields',()=>{
 const legacy={id:'theme_hwp_sermon_title',background:{type:'color',color:'#123456'},canvasObjects:[{id:'custom',binding:'hwpSermonTitleEs',x:987,textStyle:{fontSize:50}}]};
 const themes=ctx.hwpEnsureSermonTitleThemes([legacy]),b=themes[0];
 assert.equal(b.canvasObjects.length,5);assert.equal(b.canvasObjects.find(o=>o.id==='custom').x,987);assert.equal(b.background.color,'#123456');
 b.canvasObjects.pop();assert.equal(ctx.hwpEnsureSermonTitleThemes(themes)[0].canvasObjects.length,4);
 const oldSingle={...legacy,canvasObjects:[{id:'original',binding:'hwpSermonTitle',x:333}]};
 const migrated=ctx.hwpEnsureSermonTitleThemes([oldSingle]);assert.equal(migrated[0].id,'theme_hwp_sermon_title');assert.equal(migrated.length,1);
});
test('all existing service title slides select the bilingual template',()=>{
 const themes=ctx.hwpEnsureSermonTitleThemes([]),doc={themes,settings:{screens:{}},playlists:[{hwpScheduleId:'service'}],presentations:[{id:'title',hwpSermonTitleServiceId:'service',slides:[{id:'a',hwpSermonTitleData:{hwpSermonTitle:'Faith',hwpSermonTitleEn:'Faith'}},{id:'b',hwpSermonTitleData:{hwpSermonTitleEn:'Faith',hwpSermonTitleEs:'Fe'}}]}]};
 const slides=ctx.hwpRefreshSermonTitles(doc).presentations[0].slides;
 assert.equal(slides[0].themeId,themes[0].id);assert.equal(slides[0].objects.length,5);
 assert.equal(slides[1].themeId,themes[0].id);assert.equal(slides[1].objects.length,5);
 assert.equal(slides[1].objects.find(o=>o.binding==='hwpSermonTitleEs').text,'Fe');
});


test('both template entry points expose the same title layouts and edit action',()=>{
 const panel=html.slice(html.indexOf('function Li({onClose'),html.indexOf('function Ri({title:',html.indexOf('function Li({onClose')));
 const settings=html.slice(html.indexOf('i===`Templates`&&'),html.indexOf(',i===`Transitions`&&',html.indexOf('i===`Templates`&&')));
 assert.ok(panel.includes('M.jsx(HwpSermonTitleTemplateSection'));
 assert.ok(settings.includes('M.jsx(HwpSermonTitleTemplateSection'));
 assert.ok(settings.includes('hwpOpenSermonTitleTemplate(n,theme,e,\"settings\")'));
 assert.ok(html.includes('name="hwp-sermon-title-layout-release" content="linked-library-presentation-v3-visible-bilingual"'));
 const notice=readFileSync('hwp-update-notice.js','utf8');
 assert.ok(notice.includes('loadedRelease!==publishedRelease'));
});


test('Spanish sermon title speaker honors Spanish abbreviations in existing published metadata',()=>{
 const data=ctx.hwpLocalizedSermonTitleData({hwpSermonTitle:'Faith',hwpSermonTitleEn:'Faith',hwpSermonTitleEs:'Fe',hwpSermonSpeaker:'Bro. Daniel',hwpSermonSpeakerEn:'Bro. Daniel',hwpSermonSpeakerEs:'Bro. Daniel'});
 assert.equal(data.hwpSermonSpeakerEn,'Bro. Daniel');assert.equal(data.hwpSermonSpeakerEs,'Hno. Daniel');
 const single=ctx.hwpLocalizedSermonTitleData({hwpSermonTitle:'Fe',hwpSermonTitleEs:'Fe',hwpSermonSpeaker:'Bro Daniel'});
 assert.equal(single.hwpSermonSpeaker,'Hno. Daniel');assert.equal(single.hwpSermonSpeakerEs,'Hno. Daniel');
});


test('Done restores exact prior workspace and opens the originating template panel',()=>{
 const begin=html.indexOf('function hwpEnterTemplate('),end=html.indexOf('function qt(',begin);
 const {hwpEnterTemplate,hwpLeaveTemplate}=new Function(html.slice(begin,end)+';return {hwpEnterTemplate,hwpLeaveTemplate}')();
 const before={mode:'show',activePresentationId:'previous',selectedSlideIds:['slide2'],selectedObjectIds:['obj'],inspectorTab:'slide',editorTextOutput:'stage',playlistId:'service',zoom:.5};
 const editing=hwpEnterTemplate(before,{editingTemplateId:'title',mode:'edit',selectedObjectIds:['field'],inspectorTab:'text',editorTextOutput:'audience',hwpTemplateReturnPanel:'settings'});
 const result=hwpLeaveTemplate({...editing,zoom:1,inspectorTab:'text'});
 for(const key of Object.keys(before))assert.deepEqual(result[key],before[key]);
 assert.equal(result.editingTemplateId,null);assert.equal(result.hwpTemplateReturnPanel,'settings');assert.equal(result.hwpTemplateReturnSeq,1);
 assert.ok(html.includes('type:"hwp-finish-template"'));
 assert.ok(html.includes('templateReturnSeen.current=seq'));
 assert.ok(html.includes('.app:has([role="dialog"],.modal-back,.templates-panel,.menu,.popover)>.hwp-pane-resize{visibility:hidden;pointer-events:none}'));
});

test('bilingual title combines scripture and series in Spanish-first order and keeps the published speaker',()=>{
 const data=ctx.hwpLocalizedSermonTitleData({hwpSermonTitleEn:'Faith',hwpSermonTitleEs:'Fe',hwpSermonSourceLanguage:'es',hwpSermonSpeaker:'Hno. Daniel',hwpSermonSpeakerEn:'Bro. Daniel',hwpSermonSpeakerEs:'Hno. Daniel',hwpSermonMainScriptureEn:'Acts 2:38 (KJV)',hwpSermonMainScriptureEs:'Hechos 2:38 (RVR1909)',hwpSermonSeriesEn:'Hope',hwpSermonSeriesEs:'Esperanza'});
 assert.equal(data.hwpSermonSpeaker,'Hno. Daniel');
 assert.equal(data.hwpSermonMainScriptureBilingual,'Hechos 2:38 RVR1909 | Acts 2:38 KJV');
 assert.equal(data.hwpSermonSeriesBilingual,'Esperanza | Hope');
 const previous={id:'theme_hwp_sermon_title',hwpSermonTitleLayoutVersion:2,canvasObjects:[{id:'en',binding:'hwpSermonMainScriptureEn',x:123},{id:'es',binding:'hwpSermonMainScriptureEs',x:456},{id:'speaker',binding:'hwpSermonSpeakerEs',x:456}]};
 const migrated=ctx.hwpEnsureSermonTitleThemes([previous])[0];
 assert.deepEqual(Array.from(migrated.canvasObjects,o=>o.binding),['hwpSermonMainScriptureBilingual','hwpSermonSpeaker']);
 assert.equal(migrated.canvasObjects[0].x,123);
});

test('editing the service sermon title persists as a sermon-specific override',()=>{
 const themes=ctx.hwpEnsureSermonTitleThemes([]),doc={themes,settings:{screens:{}},playlists:[{hwpScheduleId:'service'}],presentations:[{id:'title',category:'sermon-title',hwpSermonTitleServiceId:'service',width:1920,height:1080,slides:[{id:'a',hwpSermonTitleData:{hwpSermonTitle:'Faith',hwpSermonTitleEn:'Faith'}},{id:'b',hwpSermonTitleData:{hwpSermonTitle:'Hope',hwpSermonTitleEn:'Hope'}}]}]};
 const p=ctx.hwpRefreshSermonTitles(doc).presentations[0];
 const next={...p,slides:p.slides.map(s=>s.id==='a'?{...s,objects:s.objects.map((o,i)=>i===0?{...o,text:'Edited Faith',x:200}:o)}:s)};
 const edited=ctx.hwpCaptureSermonTitleEdits(p,next);
 const regenerated=ctx.hwpRefreshSermonTitles({...doc,presentations:[{...p,hwpSermonTitleOverrides:edited.hwpSermonTitleOverrides}]}).presentations[0];
 assert.equal(regenerated.slides[0].objects[0].text,'Edited Faith');
 assert.equal(regenerated.slides[0].objects[0].x,200);
 assert.equal(regenerated.slides[1].objects[0].text,'Hope');
 assert.notEqual(themes[0].canvasObjects[0].text,'Edited Faith');
});

test('legacy single-language title override cannot reselect the retired template',()=>{
 const themes=ctx.hwpEnsureSermonTitleThemes([]),doc={themes,settings:{screens:{}},playlists:[{hwpScheduleId:'service'}],presentations:[{id:'title',hwpSermonTitleServiceId:'service',hwpSermonTitleOverrides:{a:{themeId:'theme_hwp_sermon_title_single',objects:[{binding:'hwpSermonTitle',text:'Edited Faith'}]}},slides:[{id:'a',themeId:'theme_hwp_sermon_title_single',hwpSermonTitleData:{hwpSermonSourceLanguage:'en',hwpSermonTitleEn:'Faith',hwpSermonTitleEs:'Fe'}}]}]};
 const slide=ctx.hwpRefreshSermonTitles(doc).presentations[0].slides[0];
 assert.equal(slide.themeId,'theme_hwp_sermon_title');assert.equal(slide.objects.find(o=>o.binding==='hwpSermonTitleEn').text,'Edited Faith');assert.equal(slide.objects.find(o=>o.binding==='hwpSermonTitleEs').text,'Fe');
});

test('reusable Library title is linked and the button targets it without a published sermon',()=>{
 const themes=ctx.hwpEnsureSermonTitleThemes([]),doc={themes,settings:{screens:{}},presentations:[],playlists:[]};
 const next=ctx.hwpRefreshSermonTitles(doc),source=ctx.hwpLinkedSermonTitleSource(next);
 assert.equal(source.name,'Sermon Title');assert.equal(source.groups[0].labelId,'title-label');
 assert.equal(ctx.hwpSermonTitleButtonTarget(next,null).slideId,source.slides[0].id);
 assert.equal(ctx.hwpSermonTitleButtonTarget(next,{items:[]}).presentationId,source.id);
});

test('restore missing Spanish title in the saved template, linked Library slide and published override without changing existing boxes',()=>{
 const themes=ctx.hwpEnsureSermonTitleThemes([]),initial=ctx.hwpRefreshSermonTitles({themes,settings:{screens:{}},presentations:[],playlists:[]});
 const source=ctx.hwpLinkedSermonTitleSource(initial),slide=source.slides[0],spanish=slide.objects.find(o=>o.binding==='hwpSermonTitleEs'),english=slide.objects.find(o=>o.binding==='hwpSermonTitleEn');
 const remaining=slide.objects.filter(o=>o!==spanish).map(o=>o===english?{...o,x:999,text:'Custom English'}:o);
 const title={id:'published',category:'sermon-title',hwpSermonTitleServiceId:'service',slides:[{id:'p',themeId:'theme_hwp_sermon_title',hwpSermonTitleData:{hwpSermonTitleEn:'Faith',hwpSermonTitleEs:'Fe'}}],hwpSermonTitleOverrides:{p:{themeId:'theme_hwp_sermon_title',objects:remaining,background:slide.background}}};
 const next=ctx.hwpRefreshSermonTitles({...initial,playlists:[{hwpScheduleId:'service'}],presentations:[{...source,slides:[{...slide,objects:remaining}]},title]});
 const repaired=ctx.hwpLinkedSermonTitleSource(next).slides[0].objects;
 assert.equal(repaired.filter(o=>o.binding==='hwpSermonTitleEs').length,1);
 assert.equal(repaired.find(o=>o.binding==='hwpSermonTitleEn').x,999);
 assert.equal(repaired.find(o=>o.binding==='hwpSermonTitleEn').text,'Custom English');
 const published=next.presentations.find(p=>p.id==='published').slides[0];
 assert.equal(published.objects.find(o=>o.binding==='hwpSermonTitleEs').text,'Fe');
 assert.equal(published.objects.find(o=>o.binding==='hwpSermonTitleEn').text,'Custom English');
});

test('Spanish title is restored on every Library title slide and visible even without a published translation',()=>{
 const themes=ctx.hwpEnsureSermonTitleThemes([]),english=themes[0].canvasObjects.find(o=>o.binding==='hwpSermonTitleEn'),spanish=themes[0].canvasObjects.find(o=>o.binding==='hwpSermonTitleEs');
 const p={id:'other-title',name:'Sermon Title',category:'other',width:1920,height:1080,slides:[{id:'one',objects:[english,{...spanish,hidden:true,text:''}]},{id:'two',objects:[english]}]};
 const doc={themes,settings:{screens:{},general:{sermonTitlePresentationId:null}},presentations:[p],playlists:[]};
 const next=ctx.hwpRefreshSermonTitles(doc);
 for(const slide of next.presentations[0].slides){assert.equal(slide.objects.filter(o=>o.binding==='hwpSermonTitleEs').length,1);assert.equal(slide.objects.find(o=>o.binding==='hwpSermonTitleEs').hidden,false)}
 assert.ok(html.includes('hwp-empty-title-box'));assert.ok(html.includes('Título del sermón'));
});

test('legacy service Sermon Title with English placeholder and empty Spanish box restores actual visible Spanish text',()=>{
 const themes=ctx.hwpEnsureSermonTitleThemes([]),english=themes[0].canvasObjects.find(o=>o.binding==='hwpSermonTitleEn'),spanish=themes[0].canvasObjects.find(o=>o.binding==='hwpSermonTitleEs'),speaker=themes[0].canvasObjects.find(o=>o.binding==='hwpSermonSpeaker');
 const service={id:'test',items:[{presentationId:'old-title',hwpScheduleSync:'sermon-title'}]};
 const p={id:'old-title',name:'Sermon Title',category:'sermon-title',width:1920,height:1080,slides:[{id:'old-slide',objects:[english,{...spanish,text:'',runs:[]},speaker]}]};
 const initial={themes,settings:{screens:{},general:{sermonTitlePresentationId:null}},playlists:[service],presentations:[p]};
 const next=ctx.hwpRefreshSermonTitles(initial);
 const objects=next.presentations[0].slides[0].objects;
 assert.equal(objects.find(o=>o.binding==='hwpSermonTitleEs').text,'Sermon Title — Spanish');
 assert.equal(objects.find(o=>o.binding==='hwpSermonTitleEn').text,'Sermon Title — English');
 assert.equal(objects.find(o=>o.binding==='hwpSermonSpeaker').text,'Speaker Name');
 assert.equal(objects.length,3);
 const missing={...p,slides:[{...p.slides[0],objects:[english,speaker]}]};
 const repaired=ctx.hwpRefreshSermonTitles({...initial,presentations:[missing]});
 assert.equal(repaired.presentations[0].slides[0].objects.find(o=>o.binding==='hwpSermonTitleEs').text,'Sermon Title — Spanish');
 assert.equal(ctx.hwpRefreshSermonTitles(repaired),repaired);
});

test('invisible or overlapping Spanish title placeholder gets visible separate geometry',()=>{
 const themes=ctx.hwpEnsureSermonTitleThemes([]),objects=themes[0].canvasObjects;
 const english=objects.find(o=>o.binding==='hwpSermonTitleEn'),spanish=objects.find(o=>o.binding==='hwpSermonTitleEs');
 const broken={...spanish,x:english.x,y:english.y,width:english.width,height:english.height,opacity:0,textStyle:{...spanish.textStyle,color:'#000000'}};
 const repaired=ctx.hwpRepairUnpublishedTitleSlide({id:'broken',objects:[english,broken]},null,1920,1080);
 const es=repaired.objects.find(o=>o.binding==='hwpSermonTitleEs');assert.equal(es.opacity,1);assert.ok(es.y>=english.y+english.height);assert.equal(es.text,'Sermon Title — Spanish');assert.notEqual(es.textStyle.color,'#000000');
});
test('background-only bookmark removal, header exit and presentation menu cleanup',()=>{
 assert.ok(html.includes('if(presentationId==="pres_background")return null'));
 assert.ok(html.includes('function goHeader(id){const leaving=e.session.activePresentationId===ge'));
 assert.ok(!html.includes('label:`Open slides`'));
});

test('a reused service title retains manually authored slides and takes the generated bilingual title',()=>{
 const themes=ctx.hwpEnsureSermonTitleThemes([]),configured=themes[0].canvasObjects;
 const service={id:'this-service',hwpScheduleId:'this-id',items:[{id:'existing-row',presentationId:'existing-title',hwpScheduleSync:'sermon-title'}]};
 const manual={id:'authored',enabled:true,objects:[{id:'art',kind:'text',text:'Original artwork'}]};
 const generated={id:'published',enabled:true,hwpSermonTitleData:{hwpSermonSourceLanguage:'en',hwpSermonTitle:'Faith',hwpSermonTitleEn:'Faith',hwpSermonTitleEs:'Fe'}};
 const p={id:'existing-title',width:1920,height:1080,hwpSermonTitleServiceId:'this-id',hwpSermonTitleReused:true,slides:[manual,generated]};
 const doc={themes,settings:{screens:{},general:{sermonTitlePresentationId:null}},playlists:[service],presentations:[p]};
 const next=ctx.hwpRefreshSermonTitles(doc),title=next.presentations[0];
 assert.equal(title.id,p.id);
 assert.equal(title.slides[0],manual);
 assert.equal(title.slides[1].id,generated.id);
 assert.equal(title.slides[1].objects.find(o=>o.binding==='hwpSermonTitleEs').text,'Fe');
 assert.equal(ctx.hwpSermonTitleButtonTarget(next,service).slideId,generated.id);
 assert.equal(ctx.hwpSermonTitleButtonTarget(next,service).serviceItemId,'existing-row');
 assert.equal(ctx.hwpRefreshSermonTitles(next),next);
 const expired=ctx.hwpRefreshSermonTitles({...next,playlists:[]});
 assert.equal(expired.presentations[0].slides.length,1);
 assert.equal(expired.presentations[0].slides[0],manual);
 assert.equal(ctx.hwpRefreshSermonTitles(expired),expired);
 assert.equal(configured.find(o=>o.binding==='hwpSermonTitleEs').text,'Sermon Title — Spanish');
});

test('existing generated title overrides gain missing translated text on linked and independent screens in both directions',()=>{
 const themes=ctx.hwpEnsureSermonTitleThemes([]),template=themes[0],service={hwpScheduleId:'service'};
 for(const [language,target,original,translation] of [['en','Es','Faith','Fe'],['es','En','Fe','Faith']]){
  const p={id:'title',category:'sermon-title',hwpSermonTitleServiceId:'service',slides:[{id:'pub',hwpSermonTitleData:{hwpSermonSourceLanguage:language,hwpSermonTitle:original,hwpSermonTitleEn:'Faith',hwpSermonTitleEs:'Fe'}}],hwpSermonTitleOverrides:{pub:{themeId:template.id,background:template.background,objects:template.canvasObjects.map(o=>o.binding==='hwpSermonTitle'+target?{...o,x:405,text:'',hwpTextScreens:{stage:{text:'',x:100},audience:{text:'',x:270}}}:o.binding==='hwpSermonTitle'+(target==='En'?'Es':'En')?{...o,text:'My edited title'}:o)}}};
  const [generated]=ctx.hwpRefreshSermonTitles({themes,settings:{screens:{},general:{sermonTitlePresentationId:null}},playlists:[service],presentations:[p]}).presentations[0].slides;
  const translated=generated.objects.find(o=>o.binding==='hwpSermonTitle'+target);
  assert.equal(translated.text,translation);assert.equal(translated.x,405);
  assert.equal(translated.hwpTextScreens.stage.text,translation);assert.equal(translated.hwpTextScreens.stage.x,100);
  assert.equal(translated.hwpTextScreens.audience.savedText,translation);
  assert.equal(generated.objects.find(o=>o.binding==='hwpSermonTitle'+(target==='En'?'Es':'En')).text,'My edited title');
 }
});

test('new settings right-click uses existing authorized actions and leaves native editing alone',()=>{
 const begin=html.indexOf('function hwpOpenSettingsRowContext(');
 const end=html.indexOf('\nfunction HwpPlaylistSettings',begin);
 const calls=[], sandbox=vm.createContext({hwpOpenTemplateContext:(...args)=>calls.push(args)});
 vm.runInContext(html.slice(begin,end),sandbox);
 const editing={target:{closest:selector=>selector.includes('input')?{}:null}};
 const row={target:{closest:()=>null}};
 const actions=[['Rename',()=>true]];
 sandbox.hwpOpenSettingsRowContext(editing,actions);
 assert.equal(calls.length,0);
 sandbox.hwpOpenSettingsRowContext(row,actions);
 assert.deepEqual(calls,[[row,actions]]);
 assert.ok(html.includes("[['Rename service',()=>rename(service)],['Delete service',()=>remove(service)]]"));
 assert.ok(html.includes('confirm({title:\'Delete service?\''));
});

test('production-shaped stale one-slide placeholder row cannot win over a real generated title in the current service',()=>{
 const [theme]=ctx.hwpEnsureSermonTitleThemes([]);
 const placeholder={id:'placeholder',enabled:true,objects:[
  {id:'es',kind:'text',text:'Título del sermón — Español',x:420},
  {id:'en',kind:'text',text:'Sermon Title — English',x:110},
  {id:'speaker',kind:'text',text:'Speaker Name',x:720}
 ]};
 const authored={id:'custom',enabled:true,objects:[{id:'name',kind:'text',text:'A custom welcome'}]};
 const service={id:'sun-en',hwpScheduleId:'sun-en',items:[
  {id:'sermon',header:'Sermon'},
  {id:'legacy',groupHeaderId:'sermon',presentationId:'legacy',hwpScheduleSync:'sermon-title'},
  {id:'scripture',groupHeaderId:'sermon',presentationId:'acts',hwpScheduleSync:'sermon'},
  {id:'points',groupHeaderId:'sermon',presentationId:'points',hwpScheduleSync:'sermon'},
  {id:'live-title',groupHeaderId:'sermon',presentationId:'published',hwpScheduleSync:'sermon-title'}
 ]};
 const data={hwpSermonTitle:'A real title',hwpSermonSourceLanguage:'en',hwpSermonTitleEn:'A real title',hwpSermonTitleEs:'Un título real',hwpSermonSpeaker:'Bro. Example'};
 const generated={id:'generated',groupId:'generated-group',enabled:true,hwpSermonTitleData:data};
 const legacy={id:'legacy',name:'Sermon Title',width:1920,height:1080,slides:[placeholder]};
 const published={id:'published',hwpSermonTitleServiceId:'sun-en',hwpSermonTitleReused:true,width:1920,height:1080,customSlideOrder:true,groups:[],slides:[placeholder,authored,generated]};
 const source={...legacy,id:'library-template'};
 const doc={themes:[theme],settings:{screens:{},general:{sermonTitlePresentationId:source.id}},playlists:[service],presentations:[source,legacy,published]};
 const next=ctx.hwpRefreshSermonTitles(doc);
 const selected=ctx.hwpSermonTitleButtonTarget(next,service);
 assert.equal(selected.serviceItemId,'live-title');assert.equal(selected.presentationId,'published');assert.equal(selected.slideId,'generated');assert.equal(selected.cueIndex,2);
 const p=next.presentations.find(p=>p.id==='published');
 assert.equal(p.groups[0].id,'generated-group');
 assert.equal(p.slides[0],placeholder);assert.equal(p.slides[1],authored);
 const title=p.slides[2];
 const fields=Object.fromEntries(title.objects.map(o=>[o.binding,o]));
 assert.equal(fields.hwpSermonTitleEn.text,'A real title');assert.equal(fields.hwpSermonTitleEn.x,110);
 assert.equal(fields.hwpSermonTitleEs.text,'Un título real');assert.equal(fields.hwpSermonTitleEs.x,420);
 assert.equal(fields.hwpSermonSpeaker.text,'Bro. Example');
 const a=html.indexOf('function hwpServiceRowPermitsSlide('),b=html.indexOf('function hwpSermonRows(',a);
 vm.runInContext(html.slice(a,b),ctx);
 assert.deepEqual(Array.from(ctx.hwpServiceRowCues(p,service.items.at(-1)),c=>c.slide.id),['custom','generated']);
 assert.deepEqual(Array.from(ctx.hwpServiceRowCues(p),c=>c.slide.id),['placeholder','custom','generated']);
 assert.equal(ctx.hwpFindPublishedSermonTitle(next,{...service,items:service.items.slice(0,4)}),null);
 assert.equal(ctx.hwpSermonTitleButtonTarget(next,{...service,items:service.items.slice(0,4)}).presentationId,source.id);
 assert.ok(html.includes('if(serviceId&&!published&&!manual&&syncStatus!=="missing")'));
});

test('the unchanged update watcher detects a stale document after the title recovery release bump, without reloading output or editing',async()=>{
 const notice=readFileSync('hwp-update-notice.js','utf8');
 const prior='hwp-header-color-persistence-v1';
 const release=html.match(/<meta\s+name="hwp-release"\s+content="([^"]+)"/)?.[1];
 const screen=html.match(/<script\b[^>]*\bsrc="([^"]*hwp-screen-system\.js[^"]*)"/)?.[1];
 assert.ok(release&&screen);
 assert.notEqual(release,prior);
 async function run({documentRelease,published=html,search=''}){
  let now=30000,interval;const output={notices:0,reloads:0,fetches:0};
  const document={hidden:false,addEventListener(){},documentElement:{lang:'en'},
   body:{append(){output.notices++;}},
   querySelector(selector){return selector.includes('meta')?{content:documentRelease}:{getAttribute:()=>screen};},
   createElement(){return {remove(){},addEventListener(){},setAttribute(){},append(first,last){this.firstChild=first;this.lastChild=last;}};}
  };
  const window={addEventListener(){},setTimeout(){return 1;},clearTimeout(){},setInterval(fn){interval=fn;}};
  const env=vm.createContext({window,document,URL,URLSearchParams,AbortController,Date:{now:()=>now},localStorage:{getItem:()=>''},
   location:{href:'https://production.sioncdo.com/'+search,protocol:'https:',search,reload(){output.reloads++;}},
   fetch:async url=>{output.fetches++;return {ok:true,text:async()=>url.pathname.endsWith('/index.html')?published:'asset',headers:{get:()=>null}};}
  });
  vm.runInContext(notice,env);
  await new Promise(setImmediate);
  if(interval){for(let i=0;i<3;i++){now+=120000;interval();await new Promise(setImmediate);}}
  return output;
 }
 const publishedWithStaleMarker=html.replace(`name="hwp-release" content="${release}"`,`name="hwp-release" content="${prior}"`);
 assert.equal((await run({documentRelease:prior,published:publishedWithStaleMarker})).notices,0,'unbumped release silently seeds the network baseline');
 const stale=await run({documentRelease:prior});
 assert.ok(stale.notices>0,'an already open editor can see the prompt');
 assert.equal(stale.reloads,0,'the prompt does not auto-reload a working tab');
 assert.equal((await run({documentRelease:release})).notices,0);
 for(const role of ['audience','stage'])assert.deepEqual(await run({documentRelease:prior,search:'?display='+role}),{notices:0,reloads:0,fetches:0});
});

test('legacy title order repair only qualifies the selected idle service and uses the existing non-taking sync',()=>{
 const yes={id:'test',hwpScheduleId:'actual-date',items:[]},same={id:'s',header:'Sermon'};
 const basics={groupHeaderId:'s',hwpSermonSpeakerId:'speaker'};
 const title={...basics,id:'title',presentationId:'d',hwpScheduleSync:'sermon-title',hwpSermonTitleSlideId:'generated'};
 const reading={...basics,id:'reading',presentationId:'verse',hwpScheduleSync:'sermon'};
 const point={...basics,id:'point',presentationId:'point-deck',hwpScheduleSync:'sermon'};
 const deck={id:'d',hwpSermonTitleServiceId:yes.hwpScheduleId,slides:[{id:'generated',enabled:true,hwpSermonTitleData:{hwpSermonTitleEn:'A real title'}}]};
 const key=(rows,{main='',live={},broadcast={},owned=deck,service=yes}={})=>{
  const p={...owned,slides:owned.slides.map(s=>({...s,hwpSermonTitleData:{...s.hwpSermonTitleData,hwpSermonMainScripture:main}}))};
  return ctx.hwpSermonTitleOrderRepairKey({presentations:[p,{id:'point-deck',hwpSermonPoint:true}]},{...service,items:[same,...rows]},live,broadcast);
 };
 const expected='actual-date:title-order-1',main='Acts 2:38 (KJV)';
 assert.equal(key([title,reading,point]),null,'already first with no designated Main');
 assert.equal(key([reading,title,point]),expected,'body was placed before title without a Main');
 assert.equal(key([title,reading,point],{main}),expected,'a Main exists before neither title nor body');
 assert.equal(key([reading,title,point],{main}),null,'already Main then title then body');
 assert.equal(key([reading,point,title],{main}),expected,'a known point before title is a legacy misorder');
 const legacyAggregate={...basics,id:'all',hwpAllScriptureSources:[{row:reading,presentation:{}},{row:point,presentation:{hwpSermonPoint:true}}]};
 assert.equal(key([legacyAggregate,title],{main}),expected,'old aggregate crosses the known title boundary');
 assert.equal(key([reading,{...title,hwpSermonTitleOrderVersion:1}],{main:''}),null);
 assert.equal(key([reading,title],{live:{slideId:'live',presentationId:'d'}}),expected,'preview-only title badge does not block safe repair');
 assert.equal(key([legacyAggregate,title],{main,live:{slideId:'live',hwpServiceItemId:'all'}}),null,'preview cue inside a legacy aggregate stays pinned');
 assert.equal(key([reading,title],{live:{slideId:'live',audienceOn:true}}),null,'any active public output blocks migration');
 assert.equal(key([reading,title],{live:{slideId:'live',stageOn:true}}),null,'any stage output blocks migration');
 assert.equal(key([reading,title],{broadcast:{status:'live'}}),null,'streaming blocks migration');
 assert.equal(key([reading,title],{broadcast:{recording:true}}),null,'recording blocks migration');
 assert.equal(key([reading,title],{owned:{...deck,hwpSermonTitleServiceId:'different'}}),null);
 assert.equal(key([{...reading,hwpSermonSpeakerId:'other'},title]),null,'another speaker body is not this title order');
 const action=html.slice(html.indexOf('function HwpSermonTitleButton'),html.indexOf('function Kt(e,',html.indexOf('function HwpSermonTitleButton')));
 assert.match(action,/hwpRequestedSermonTitleOrderRepairs\.add\(legacyOrderKey\);\s*void syncTitle\(false,legacyOrderKey\);/);
 const syncStart=action.indexOf('async function syncTitle(');
 const sync=action.slice(syncStart,action.indexOf('l.useEffect(',syncStart));
 assert.match(sync,/action:"syncSermonTitle"/);
 assert.match(sync,/orderKey\?\{repairOrder:true\}:\{\}/);
 assert.match(sync,/result\?\.skipped==="service-live"[\s\S]*?hwpRequestedSermonTitleOrderRepairs.delete\(orderKey\)/);
 assert.doesNotMatch(sync,/type:"trigger"/);
});

test("title shortcut selects the current speaker from an exact service row and Stage does not preview another speaker's title",()=>{
 const deck={id:"title-deck",slides:[
  {id:"1",enabled:true,hwpSermonTitleData:{hwpSermonTitleEn:"First"}},
  {id:"2",enabled:true,hwpSermonTitleData:{hwpSermonTitleEn:"Second"}},
  {id:"4",enabled:true,hwpSermonTitleData:{hwpSermonTitleEn:"Fourth"}}
 ]};
 const title=(n)=>({id:"title-row-"+n,presentationId:deck.id,hwpScheduleSync:"sermon-title",hwpSermonTitleSlideId:String(n),hwpSermonSpeakerId:"speaker-"+n,speakerPosition:n});
 const main={id:"main-row",hwpAllScriptureSources:[{row:{hwpSermonSpeakerId:"speaker-2"}}]};
 const service={hwpScheduleId:"scope",items:[title(4),title(2),main,title(1)]},doc={presentations:[deck],playlists:[service]};
 assert.equal(ctx.hwpSermonTitleButtonTarget(doc,service).slideId,"1");
 assert.equal(ctx.hwpSermonTitleButtonTarget(doc,service,"main-row").slideId,"2");
 assert.equal(ctx.hwpSermonTitleButtonTarget(doc,service,"title-row-4").slideId,"4");
 const a=html.indexOf("function hwpIsScopedLiveSermonTitle("),b=html.indexOf("function Oe(e)",a);
 const scoped=new Function(html.slice(a,b)+";return hwpIsScopedLiveSermonTitle;")();
 const live={presentationId:deck.id,slideId:"2",hwpScheduleId:"scope",hwpServiceItemId:"title-row-2"};
 assert.equal(scoped(doc,live),true);
 assert.equal(scoped(doc,{...live,slideId:"4"}),false);
 assert.equal(scoped(doc,{...live,hwpScheduleId:"not-scope"}),false);
 assert.match(html,/u=r&&!hwpIsScopedLiveSermonTitle\(t,n\)\?/);
});

test("existing duplicate decks qualify for one safe selected-service repair",()=>{
 const slide=id=>({id,hwpSermonTitleData:{hwpSermonTitleEn:'Actual title'}}),
  row=(id,presentationId)=>({id,presentationId,hwpScheduleSync:'sermon-title',hwpSermonTitleSlideId:id,hwpSermonTitleOrderVersion:1}),
  deck=(id,slides,extra={})=>({id,category:'sermon-title',hwpSermonTitleServiceId:'schedule',slides:slides.map(slide),...extra});
 const a=deck('A',['1','2'],{hwpSermonTitleReused:true}),b=deck('B',['3']),rows=[row('1','A'),row('2','A'),row('3','B')];
 const key=({items=rows,presentations=[a,b],other=[],extra={},live={},broadcast={}}={})=>{
  const service={id:'selected',hwpScheduleId:'schedule',hwpSchedulePublished:true,items,...extra};
  return ctx.hwpSermonTitleOrderRepairKey({presentations,playlists:[service,...other]},service,live,broadcast);
 };
 assert.equal(key(),'schedule:duplicate-title:["A","B"]');
 assert.equal(key({items:[...rows].reverse()}),key());
 assert.equal(key({items:rows.slice(0,2)}),null,'intentional speaker rows on one shared deck');
 assert.equal(key({items:[...rows.slice(0,2),{...rows[2],hwpScheduleSync:undefined}]}),null);
 assert.equal(key({items:[...rows.slice(0,2),row('missing','B')]}),null);
 assert.equal(key({presentations:[a,{...b,hwpSermonTitleServiceId:undefined}]}),null,'static theme item');
 assert.equal(key({presentations:[a,{...b,hwpSermonTitleOverrides:{3:{}}}]}),null,'authored title edit');
 assert.equal(key({presentations:[a,{...b,slides:[...b.slides,{id:'manual'}]}]}),null,'authored slide');
 assert.equal(key({other:[{id:'elsewhere',items:[row('3','B')]}]}),null);
 assert.equal(key({extra:{hwpSchedulePublished:false}}),null);
 for(const live of [{audienceOn:true},{stageOn:true}])assert.equal(key({live}),null);
 for(const broadcast of [{status:'live'},{recording:true}])assert.equal(key({broadcast}),null);
});

test('Library shows original title and never service-only copies of the same design',()=>{
 const original={id:'real-title',name:'Sermon Title',category:'other',slides:[{id:'original',enabled:true}]};
 const oldTitle={...original,id:'legacy-row',hwpSermonTitleCarrierOf:original.id,hwpSermonTitleServiceId:'service-a'};
 const withAuthoredPlaceholder={...oldTitle,id:'copied-layout',slides:[...original.slides,{id:'generated',hwpSermonTitleData:{hwpSermonTitleEn:'Faith'}}]};
 const retired={...oldTitle,id:'retired-title',hwpSermonTitleServiceId:undefined};
 const legacyDeterministic={...original,id:'hwp_sermon_title_playlist',hwpSermonTitleServiceId:'service-a'};
 const laterAlternate={...legacyDeterministic,id:'hwp_sync_sermon_title_carrier_0123456789abcdef01234567'};
 const themeDeck={...original,id:'authored-theme',hwpSermonTitleServiceId:'service-a',hwpSermonTitleReused:true};
 const manual={...original,id:'manual-title-copy',name:'Sermon Title copy'};
 const doc={settings:{general:{sermonTitlePresentationId:original.id}},presentations:[original,oldTitle,withAuthoredPlaceholder,retired,legacyDeterministic,laterAlternate,themeDeck,manual]};
 assert.deepEqual(doc.presentations.filter(p=>ctx.hwpIsLibraryPresentation(p,doc)).map(p=>p.id),[original.id,themeDeck.id,manual.id]);
 assert.equal(ctx.hwpLinkedSermonTitleSource(doc),original);
 assert.equal(ctx.hwpLinkedSermonTitleSource({...doc,settings:{general:{sermonTitlePresentationId:oldTitle.id}}}),oldTitle,'explicitly linked layout is preserved');
 assert.equal(ctx.hwpIsLibraryPresentation({...original,id:'hwp_library_sermon_title'},doc),true);
 assert.equal(ctx.hwpIsLibraryPresentation({...original,id:'hwp_sermon_title_manual'},doc),true,'reserved pattern alone is not provenance');
 assert.ok(html.includes('presentations=state.doc.presentations.filter(p=>hwpIsLibraryPresentation(p,state.doc))'),'actual Library grid uses shared predicate');
});

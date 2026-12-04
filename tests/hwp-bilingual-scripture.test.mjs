import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=html.slice(html.indexOf('function hwpBilingualSettings('),html.indexOf('function hwpBibleAbbreviation('));
const ref=(r,v)=>(v.startsWith('RVR')?'Hechos':'Acts')+' '+r.chapter+':'+r.verses[0]+' - '+v;
const helpers=new Function('formatScriptureRef','xt','Tt','Mt','St','Dt',source+';return {hwpBibleEditionGroups,hwpBilingualVersions,hwpExplicitScripturePair,hwpPrepareBilingualScripture,hwpBilingualSlide,hwpBilingualSettings,hwpEnsureBilingualLayout,hwpApplyDualScriptureTemplate,hwpDualTemplateRevision,hwpStripBibleBadge,hwpNormalizeDualSlideSafely}')(ref,v=>({file:false}),null,null,()=>true,async (v,b,c,f,l)=>Array.from({length:l-f+1},(_,i)=>({n:f+i,text:v+' text'})));
const cfg={bilingualScripture:true,bilingualTopLanguage:'es',bilingualEnglishTranslation:'NIV',bilingualSpanishTranslation:'RVR1960'};
test('preserves explicit edition and fills missing language, ordered according to settings',()=>{
 assert.deepEqual(helpers.hwpBilingualVersions(['KJV'],cfg),['RVR1960','KJV']);
 assert.deepEqual(helpers.hwpBilingualVersions(['RVR1909'],cfg),['RVR1909','NIV']);
 assert.deepEqual(helpers.hwpBilingualVersions(['KJV','RVR1909'],{...cfg,bilingualTopLanguage:'en'}),['KJV','RVR1909']);
 assert.deepEqual(helpers.hwpBilingualVersions(['KJV','NIV'],{}),['KJV','NIV']);
});
test('missing edition is fetched, both texts and references share one slide',async()=>{
 const a=await helpers.hwpPrepareBilingualScripture({book:'Acts',chapter:2,translation:'KJV',verses:[{n:38,text:'English words'}]},{bible:cfg});
 assert.deepEqual(a.translationSets.map(s=>s.translation),['RVR1960','KJV']);
 const slide=helpers.hwpBilingualSlide({scripture:{book:'Acts',chapter:2,verses:[38]},objects:[{binding:'lyrics'},{binding:'reference'}]},a.translationSets);
 const topRef=slide.objects.find(o=>o.binding==='reference'),top=slide.objects.find(o=>o.binding==='lyrics'),bottomRef=slide.objects.find(o=>o.binding==='hwpBilingualReference'),bottom=slide.objects.find(o=>o.binding==='hwpBilingualLyrics'),divider=slide.objects.find(o=>o.binding==='hwpBilingualDivider');
 assert.equal(topRef.text,'Hechos 2:38 - RVR1960');assert.equal(top.text,'38  RVR1960 text');
 assert.equal(bottomRef.text,'Acts 2:38 - KJV');assert.equal(bottom.text,'38  English words');
 assert.ok(topRef.y+topRef.height<=top.y);assert.ok(top.y+top.height<divider.y);assert.ok(divider.y+divider.height<bottomRef.y);assert.ok(bottomRef.y+bottomRef.height<=bottom.y);
 assert.equal(top.scaleToFit,true);assert.equal(bottom.scaleToFit,true);assert.ok(divider.opacity<.5);assert.ok(divider.width<top.width);
 assert.deepEqual(slide.scripture.translations,['RVR1960','KJV']);
});
test('all direct import paths connect to the new settings',()=>{
 for(const marker of ['HwpBilingualScriptureSettings,{bible:o.bible','bilingual?hwpApplyDualScriptureTemplate(hwpBilingualSlide(slide,group)','ready.push(await hwpPrepareBilingualScripture','const action=await hwpPrepareBilingualScripture','hwpBibleEditionGroups(selected,settings.bible)','hwpBilingualLookupTarget(target,before.state.doc.settings)'])assert.ok(html.includes(marker),marker);
});

test('existing combined bilingual slides upgrade once without changing the language order',()=>{
 const legacy={id:'legacy',scripture:{book:'Acts',chapter:2,verses:[38],hwpBilingualParts:[{translation:'KJV',text:'38 English'},{translation:'RVR1909',text:'38 Spanish'}]},objects:[{id:'r',binding:'reference',x:100,y:40,width:1720,height:90,text:'combined reference',textStyle:{fontSize:42}},{id:'l',binding:'lyrics',x:100,y:150,width:1720,height:800,text:'combined text',textStyle:{fontSize:70}}]};
 const updated=helpers.hwpEnsureBilingualLayout(legacy);
 assert.equal(updated.objects.find(o=>o.binding==='reference').text,'Acts 2:38 - KJV');
 assert.equal(updated.objects.find(o=>o.binding==='hwpBilingualReference').text,'Hechos 2:38 - RVR1909');
 assert.equal(helpers.hwpEnsureBilingualLayout(updated),updated);
 assert.equal(legacy.objects.length,2);
});

test('dedicated template populates live content instead of sample text and uses independent positions and styles',()=>{
 const theme={id:'hwp_dual_scripture_template',background:{type:'color',color:'#224466'},canvasObjects:['reference','lyrics','hwpBilingualReference','hwpBilingualLyrics'].map((binding,i)=>({id:'field'+i,binding,kind:'text',text:'sample',x:100+i*20,y:50+i*200,width:1400,height:120,textStyle:{fontSize:35+i*10,color:'#abcdef'},hwpTextScreens:{livestream:{x:50,y:10,width:400,height:100,text:'sample',textStyle:{fontSize:20}}}}))};
 const slide={id:'slide',scripture:{book:'Acts',chapter:2,verses:[38],hwpBilingualParts:[{translation:'RVR1909',text:'38 Spanish'},{translation:'KJV',text:'38 English'}]},objects:[]};
 const result=helpers.hwpApplyDualScriptureTemplate(slide,theme);
 assert.equal(result.background.color,'#224466');
 assert.deepEqual(result.objects.map(o=>o.text),['Hechos 2:38 - RVR1909','38 Spanish','Acts 2:38 - KJV','38 English']);
 assert.equal(result.objects[3].x,160);assert.equal(result.objects[3].textStyle.fontSize,65);
 assert.equal(result.objects[3].hwpTextScreens.livestream.text,'38 English');
 assert.equal(helpers.hwpApplyDualScriptureTemplate(result,theme),result);
 const revised={...theme,canvasObjects:theme.canvasObjects.map(o=>({...o,x:o.x+100}))};
 assert.equal(helpers.hwpApplyDualScriptureTemplate(result,revised).objects[0].x,200);
 assert.equal(helpers.hwpApplyDualScriptureTemplate({id:'single',scripture:{translation:'KJV'}},theme).id,'single');
 assert.equal(helpers.hwpStripBibleBadge({...slide,objects:[{id:'hwp_bible_badge_test',binding:'hwpBibleTranslationBadge'}]}).objects.length,0);
});

test('login migration preserves older or incomplete saved Scripture without throwing',()=>{
 const bad={id:'old',scripture:{verses:[1],hwpBilingualParts:[{translation:'KJV',text:'old'},{translation:'RVR1909',text:'old'}]},objects:[]};
 assert.equal(helpers.hwpNormalizeDualSlideSafely(bad,{themes:[]},1920,1080),bad);
 const valid={...bad,scripture:{...bad.scripture,book:'Acts',chapter:2},objects:[{binding:'lyrics',text:'older words'}]};
 assert.equal(helpers.hwpNormalizeDualSlideSafely(valid,{themes:[{id:'hwp_dual_scripture_template',canvasObjects:[null]}]},1920,1080),valid);
});
test('actual startup template creation accepts a legacy theme without decor or canvas objects',()=>{
 const a=html.indexOf('function T(){return{enabled:'),b=html.indexOf('function hwpBibleAbbreviation(',a);
 const design=html.slice(a,b);
 const actual=new Function('w','_e',design+';return {hwpEnsureDualScriptureTheme,hwpDefaultDualScriptureTheme}')( ()=> 'generated', (s,name,id,category)=>({id,name,category,background:s.background,canvasObjects:s.objects}));
 const doc={themes:[{id:'theme_scripture',category:'scripture',lyricsBox:{x:100,y:200,width:1500,height:700},textStyle:{fontSize:52}}],defaultScriptureThemeId:'theme_scripture'};
 const result=actual.hwpEnsureDualScriptureTheme(doc);
 const theme=result.themes.find(t=>t.id==='hwp_dual_scripture_template');
 assert.ok(theme);assert.equal(theme.canvasObjects.length,5);assert.ok(theme.canvasObjects.every(o=>o.textStyle.shadow&&o.textStyle.stroke&&o.stroke&&o.shadow));
 assert.equal(actual.hwpEnsureDualScriptureTheme(result),result);
});

test('actual library startup callback processes Scripture without referencing a shadowed presentation variable',()=>{
 const start=html.indexOf('let n=t.slides.map(slide=>{let e=hwpStripBibleBadge(slide);',html.indexOf('function Kt(e,'));
 const end=html.indexOf('n.some((t,n)=>',start);
 assert.ok(start>=0&&end>start);
 const normalize=new Function('t','configuredScriptureDoc','hwpStripBibleBadge','hwpNormalizeDualSlideSafely','Rt',html.slice(start,end)+'return n;');
 const presentation={width:1920,height:1080,slides:[{id:'scripture',scripture:{book:'Acts',chapter:2,verses:[38],translation:'KJV'},objects:[]},{id:'legacy',objects:[]},{id:'song',objects:[]}]};
 const output=normalize(presentation,{themes:[]},s=>s,(s,d,w,h)=>({...s,dimensions:[w,h]}),s=>s.id==='legacy'?{translation:'KJV'}:null);
 assert.deepEqual(output[0].dimensions,[1920,1080]);
 assert.equal(output[1].scripture.translation,'KJV');
 assert.equal(output[2],presentation.slides[2]);
});

test("multiple explicit selections keep their exact editions; only a dual pair follows the layout",async()=>{
 assert.deepEqual(helpers.hwpBilingualVersions([],cfg),[]);
 assert.deepEqual(helpers.hwpBilingualVersions(['KJV','NKJV'],cfg),['KJV','NKJV']);
 assert.deepEqual(helpers.hwpBilingualVersions(['NIV','RVR1960'],{...cfg,bilingualEnglishTranslation:'KJV',bilingualSpanishTranslation:'RVR1909'}),['RVR1960','NIV']);
 assert.deepEqual(helpers.hwpBilingualVersions(['RVR1960','NIV'],{...cfg,bilingualScripture:false,bilingualTopLanguage:'en'}),['NIV','RVR1960']);
 assert.deepEqual(helpers.hwpBilingualVersions(['NIV'],{...cfg,bilingualScripture:false}),['NIV']);
 assert.deepEqual(helpers.hwpBilingualVersions(['RVR1909','RVR1960'],cfg),['RVR1909','RVR1960']);
 assert.deepEqual(helpers.hwpBilingualVersions(['NIV','RVR1909','KJV','ESV'],cfg),['NIV','RVR1909','KJV','ESV']);
 const requested=['ESV','NIV','RVR1909','KJV'];
 const block=translation=>({translation,verses:[{n:38,text:translation+' exact'}]});
 const result=await helpers.hwpPrepareBilingualScripture({book:'Acts',chapter:2,translationSets:requested.map(block)},{bible:cfg});
 assert.deepEqual(result.translationSets,requested.map(block));
});

test("actual Bible preview slide builder renders same-language and 3–4 selections separately, and both bindings for an explicit bilingual pair",()=>{
 const start=html.indexOf('function hwpBuildScriptureSlides('),end=html.indexOf('async function hwpLoadBibleSelection(',start);
 const pStart=html.indexOf('function hwpBiblePreviewSlides('),pEnd=html.indexOf('function sr(){',pStart);
 const versions=[{id:"KJV",notice:"KJV"},{id:"NIV",notice:"NIV"},{id:"RVR1909",notice:"RVR1909"},{id:"ESV",notice:"ESV"}];
 const build=new Function('bt','hwpScriptureConfiguredLabel','w','hwpExplicitScripturePair','hwpBibleEditionGroups','hwpBilingualSettings','hwpBibleLanguage','Se','formatScriptureRef','fe','hwpDecorateBibleSlide','hwpApplyDualScriptureTemplate','hwpBilingualSlide','hwpDualTemplateForDoc','Ee','hwpOutputWithoutTranslationTag','hwpBibleDisplaySlide','De',html.slice(start,end)+html.slice(pStart,pEnd)+';return {build:hwpBuildScriptureSlides,preview:hwpBiblePreviewSlides}')(
  versions,()=>({id:'canonical',name:'Scripture',color:'#111111'}),()=> 'id',helpers.hwpExplicitScripturePair,helpers.hwpBibleEditionGroups,helpers.hwpBilingualSettings,v=>v.startsWith('RVR')?'es':'en',
  (groupId,theme,notice,text)=>({groupId,objects:[{binding:'reference'},{binding:'lyrics',text}]}),ref,o=>o,s=>s,s=>s,helpers.hwpBilingualSlide,()=>null,s=>s,s=>s,s=>s,(_p,slide)=>slide
 );
 const doc={themes:[{id:'theme_scripture'}],settings:{bible:cfg,screens:{}}};
 const block=translation=>({translation,verses:[{n:38,text:translation+' text'}]});
 const action={book:'Acts',chapter:2,translation:'KJV',reference:'Acts 2',perSlide:1};
 for(const editionIds of [['KJV','NIV'],['KJV','NIV','RVR1909'],['RVR1909','ESV','KJV','NIV']]){
  const editions=editionIds.map(block),added=build.build({doc},action,doc.themes[0],editions);
  const preview=build.preview(doc,{canonicalBook:'Acts',chapter:2,translationSets:editions},1);
  assert.equal(added.a.name,'Scripture');
  for(const slides of [added.s,preview]){
   assert.equal(slides.length,editionIds.length);
   assert.deepEqual(slides.map(s=>s.scripture.translation),editionIds);
   assert.deepEqual(slides.map(s=>s.objects.find(o=>o.binding==='lyrics').text),editionIds.map(v=>'38  '+v+' text'));
  }
 }
 for(const [enabled,top,picked,expected] of [
  [true,'es',['NIV','RVR1960'],['RVR1960','NIV']],
  [true,'en',['RVR1960','NIV'],['NIV','RVR1960']],
  [false,'es',['NIV','RVR1960'],['RVR1960','NIV']]
 ]){
  const layout={...doc,settings:{...doc.settings,bible:{bilingualScripture:enabled,bilingualTopLanguage:top,bilingualEnglishTranslation:'KJV',bilingualSpanishTranslation:'RVR1909'}}};
  const translationSets=picked.map(block);
  for(const slides of [build.build({doc:layout},action,layout.themes[0],translationSets).s,build.preview(layout,{canonicalBook:'Acts',chapter:2,translationSets},1)]){
   assert.equal(slides.length,1);
   assert.deepEqual(slides[0].scripture.hwpBilingualParts.map(p=>p.translation),expected);
   assert.equal(slides[0].objects.find(o=>o.binding==='lyrics').text,'38  '+expected[0]+' text');
   assert.equal(slides[0].objects.find(o=>o.binding==='hwpBilingualLyrics').text,'38  '+expected[1]+' text');
  }
 }
 const selected=['KJV','NIV'],selectedCfg={...cfg,bilingualEnglishTranslation:'KJV',bilingualSpanishTranslation:'RVR1909'};
 const selectedDoc={...doc,settings:{...doc.settings,bible:selectedCfg}};
 for(const picked of [selected,['RVR1960','NIV','KJV']]){
  const groups=helpers.hwpBibleEditionGroups(picked,selectedCfg);
  const translationSets=[...new Set(groups.flat())].map(block);
  const s1=build.build({doc:selectedDoc},{...action,bibleBaseEditions:picked},doc.themes[0],translationSets).s;
  const s2=build.preview(selectedDoc,{canonicalBook:'Acts',chapter:2,translationSets,bibleBaseEditions:picked},1);
  const wanted=picked.map(base=>base.startsWith('RVR')?[base,'KJV']:['RVR1909',base]);
  for(const result of [s1,s2]){
   assert.equal(result.length,picked.length);
   assert.deepEqual(result.map(s=>s.scripture.translations),wanted);
   assert.deepEqual(result.map(s=>s.objects.filter(o=>['reference','hwpBilingualReference'].includes(o.binding)).map(o=>o.text)),wanted.map(editions=>editions.map(v=>ref({chapter:2,verses:[38]},v))));
   assert.deepEqual(result.map(s=>s.objects.filter(o=>['lyrics','hwpBilingualLyrics'].includes(o.binding)).map(o=>o.text)),wanted.map(editions=>editions.map(v=>'38  '+v+' text')));
  }
 }

});

test("Bible Create and live shortcuts dispatch complete explicit translation arrays in their chosen order",async()=>{
 const start=html.indexOf('async function y(versions,start=h');
 const end=html.indexOf('const perSlide=Math.max(1,e.session.versesPerSlide',start);
 const events=[],loaded=[],chosen=['ESV','RVR1909','KJV'];
 // Bind the production function lexical scope exactly as sr() does.
 const bind=new Function('hwpBilingualVersions','e','f','r','h','g','bibleImportBusy','hwpActiveService','n','setCreating','setCreateError','hwpBiblePreviewKey','previewResult','viewTranslation','hwpLoadBibleSelection','t','setCreateOpen','setVerseMenu','hwpBibleChosenTranslations','bt','St','inlineBibleChoices','inlineBibleCount',
  html.slice(start,end)+';return {y,sendBibleSelection};');
 const book={name:'Acts'},selection={settings:{bible:cfg},playlists:[]};
 const {y,sendBibleSelection}=bind(helpers.hwpBilingualVersions,{doc:selection,session:{versesPerSlide:1,bibleChapter:2}},book,[book],38,38,{current:false},()=>({}),()=>{},()=>{},()=>{},()=> 'preview',null,'KJV',
  async(_books,_book,_view,chapter,_start,_end,editions)=>{loaded.push(editions);return {canonicalBook:'Acts',chapter,translationSets:editions.map(translation=>({translation,verses:[{n:38,text:translation}]}))}},
  action=>events.push(action),()=>{},()=>{},()=>chosen,chosen.map(id=>({id})),()=>true,chosen,3);
 await y(chosen);
 await y(['KJV','ESV'],38,38,true);
 await sendBibleSelection(38,38,true);
 await sendBibleSelection(38,38,false);
 await y(['NIV','RVR1960'],38,38,true,true);
 assert.deepEqual(loaded,[chosen,['KJV','ESV'],chosen,chosen,['NIV','RVR1960']]);
 assert.deepEqual(events.map(a=>[a.goLive,a.translationSets.map(v=>v.translation)]),[[false,chosen],[false,['KJV','ESV']],[true,chosen],[false,chosen],[true,['NIV','RVR1960']]]);
 assert.ok(html.includes('onDoubleClick:()=>sendBibleSelection(')||html.includes('onDoubleClick:()=>{sendBibleSelection(')||/onDoubleClick:[^\n]+sendBibleSelection/.test(html));
 assert.ok(html.includes('onCreate:versions=>y(versions'));
 assert.ok(html.includes('previewVersions=hwpBibleChosenTranslations'));
});


test('Bible selection fetches a shared configured companion once and fails atomically if it is unavailable',async()=>{
 const cut=html.slice(html.indexOf('async function hwpLoadBibleSelection('),html.indexOf('function hwpBiblePreviewKey'));
 const books=[{name:'Acts'}],seen=[],config={...cfg,bilingualEnglishTranslation:'KJV',bilingualSpanishTranslation:'RVR1909'};
 const add=new Function('Tt','bt','St','xt','Dt','hwpBibleEditionGroups',cut+';return hwpLoadBibleSelection')(
  async ()=>books,['KJV','NIV','RVR1909'].map(id=>({id})),()=>true,()=>({file:false}),
  async version=>{seen.push(version);return [{n:38,text:version+' text'}]},helpers.hwpBibleEditionGroups
 );
 const selected=['KJV','NIV'];
 const result=await add(books,books[0],'KJV',2,38,38,selected,{bible:config});
 assert.deepEqual(seen,['RVR1909','KJV','NIV']);
 assert.deepEqual(result.bibleBaseEditions,selected);
 const fail=new Function('Tt','bt','St','xt','Dt','hwpBibleEditionGroups',cut+';return hwpLoadBibleSelection')(
  async ()=>books,['KJV','NIV','RVR1909'].map(id=>({id})),()=>true,()=>({file:false}),
  async version=>version==='RVR1909'?[]:[{n:38,text:version}],helpers.hwpBibleEditionGroups
 );
 await assert.rejects(fail(books,books[0],'KJV',2,38,38,selected,{bible:config}),/RVR1909 did not return every selected verse/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=html.slice(html.indexOf('function hwpBilingualSettings('),html.indexOf('function hwpBibleAbbreviation('));
const ref=(r,v)=>(v.startsWith('RVR')?'Hechos':'Acts')+' '+r.chapter+':'+r.verses[0]+' - '+v;
const helpers=new Function('formatScriptureRef','xt','Tt','Mt','St','Dt',source+';return {hwpBilingualVersions,hwpPrepareBilingualScripture,hwpBilingualSlide,hwpBilingualSettings,hwpEnsureBilingualLayout,hwpApplyDualScriptureTemplate,hwpDualTemplateRevision,hwpStripBibleBadge,hwpNormalizeDualSlideSafely}')(ref,v=>({file:false}),null,null,()=>true,async (v,b,c,f,l)=>Array.from({length:l-f+1},(_,i)=>({n:f+i,text:v+' text'})));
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
 for(const marker of ['HwpBilingualScriptureSettings,{bible:o.bible','bilingual?hwpApplyDualScriptureTemplate(hwpBilingualSlide(slide,scriptureSets)','ready.push(await hwpPrepareBilingualScripture','const action=await hwpPrepareBilingualScripture','const selected=hwpBilingualVersions','hwpBilingualLookupTarget(target,before.state.doc.settings)'])assert.ok(html.includes(marker),marker);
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
 const start=html.indexOf('let n=t.slides.map(slide=>{let e=hwpStripBibleBadge(slide);',html.indexOf('function Kt(e){'));
 const end=html.indexOf('n.some((t,n)=>',start);
 assert.ok(start>=0&&end>start);
 const normalize=new Function('t','configuredScriptureDoc','hwpStripBibleBadge','hwpNormalizeDualSlideSafely','Rt',html.slice(start,end)+'return n;');
 const presentation={width:1920,height:1080,slides:[{id:'scripture',scripture:{book:'Acts',chapter:2,verses:[38],translation:'KJV'},objects:[]},{id:'legacy',objects:[]},{id:'song',objects:[]}]};
 const output=normalize(presentation,{themes:[]},s=>s,(s,d,w,h)=>({...s,dimensions:[w,h]}),s=>s.id==='legacy'?{translation:'KJV'}:null);
 assert.deepEqual(output[0].dimensions,[1920,1080]);
 assert.equal(output[1].scripture.translation,'KJV');
 assert.equal(output[2],presentation.slides[2]);
});

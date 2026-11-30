import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=html.slice(html.indexOf('function hwpBilingualSettings('),html.indexOf('function hwpBibleAbbreviation('));
const ref=(r,v)=>(v.startsWith('RVR')?'Hechos':'Acts')+' '+r.chapter+':'+r.verses[0]+' - '+v;
const helpers=new Function('formatScriptureRef','xt','Tt','Mt','St','Dt',source+';return {hwpBilingualVersions,hwpPrepareBilingualScripture,hwpBilingualSlide,hwpBilingualSettings}')(ref,v=>({file:false}),null,null,()=>true,async (v,b,c,f,l)=>Array.from({length:l-f+1},(_,i)=>({n:f+i,text:v+' text'})));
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
 assert.equal(slide.objects[0].text,'38  RVR1960 text\n\n38  English words');
 assert.equal(slide.objects[1].text,'Hechos 2:38 - RVR1960 | Acts 2:38 - KJV');
 assert.equal(slide.objects[0].scaleToFit,true);
 assert.deepEqual(slide.scripture.translations,['RVR1960','KJV']);
});
test('all direct import paths connect to the new settings',()=>{
 for(const marker of ['HwpBilingualScriptureSettings,{bible:o.bible','bilingual?hwpBilingualSlide(slide,scriptureSets)','ready.push(await hwpPrepareBilingualScripture','const action=await hwpPrepareBilingualScripture','const selected=hwpBilingualVersions','hwpBilingualLookupTarget(target,before.state.doc.settings)'])assert.ok(html.includes(marker),marker);
});

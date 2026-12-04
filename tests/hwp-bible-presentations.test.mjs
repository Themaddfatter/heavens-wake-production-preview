import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Script, createContext, runInContext} from "node:vm";

const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
  .map(match=>match[1]).filter(Boolean);

test("all inline JavaScript compiles before publishing",()=>{
 assert.ok(scripts.length>=3);
 for(const js of scripts)new Script(js);
});
test("account and library startup remain unchanged",()=>{
 const normalizer=html.slice(html.indexOf("function Kt(e,"),html.indexOf("function Kt(e,")+4000);
 assert.ok(normalizer.includes("t.presentations.map"),"existing normalizer still available");
 assert.ok(!normalizer.includes("hwpDecorateBibleSlide"),"do not modify saved slides during startup");
 assert.ok(html.includes("function HwpAccessGate({mode})"));
 assert.ok(html.includes("hwpCloudBoot().then(sys=>"));
});
const head=html.indexOf("function hwpBilingualSettings(bible={})");
const tail=html.indexOf("function de(e,t=24,n=24)",head);
assert.ok(head>0&&tail>head,"Scripture helpers must follow existing design functions");
const source=html.slice(head,tail);
const vm=createContext({D:obj=>obj,E:obj=>obj,Set,Array,Number,String,Math});
runInContext(source,vm);
const {hwpBibleAbbreviation:abbr,hwpBibleTranslationTagId:tagId,
       hwpDecorateBibleSlide:decorate,hwpDefineBibleTranslationTags:defineTags}=vm;
const slide=(translation,id="verse-1")=>({id,
 scripture:{book:"John",chapter:3,verses:[16],translation},
 tags:["custom-tag"],objects:[{id:"lyrics",binding:"lyrics",text:"For God so loved..."}]});
const defaults={translationBadgeVisible:true,translationBadgeSize:42,translationBadgePosition:"top-right"};

test("every translation has its own abbreviation tag, white background and black text",()=>{
 for(const version of ["KJV","NKJV","NIV","NLT","ESV","RVR1909","RVR1960"]){
  const enriched=decorate(slide(version),defaults,1920,1080);
  assert.equal(abbr(version),version);
  assert.ok(enriched.tags.includes(tagId(version)));
  assert.ok(enriched.tags.includes("custom-tag"),"preserve manual tags");
  assert.equal(enriched.objects.some(o=>o.binding==="hwpBibleTranslationBadge"),false);
  const definitions=defineTags([{id:"custom-tag",name:"Other",color:"#00ff00"}],[enriched]);
  const tag=definitions.find(o=>o.id===tagId(version));
  assert.equal(tag.name,version);
  assert.equal(tag.color,"#ffffff");
 }
});
test("translations remain separate on their respective Scripture slides",()=>{
 const original=["KJV","ESV","NIV"].map((v,i)=>slide(v,"verse-"+i));
 const output=original.map(s=>decorate(s,defaults,1920,1080));
 assert.deepEqual(Array.from(output,s=>s.scripture.translation),["KJV","ESV","NIV"]);
 assert.deepEqual(Array.from(output,s=>s.tags.at(-1)),["hwp_bible_translation_KJV","hwp_bible_translation_ESV","hwp_bible_translation_NIV"]);
});
test("re-applying tag styles never duplicates badges or tags",()=>{
 let s=slide("RVR1960");s.objects.push({id:"hwp_bible_badge_old",binding:"hwpBibleTranslationBadge",text:"RVR1960"});
 for(let i=0;i<4;i++)s=decorate(s,defaults,1920,1080);
 assert.equal(s.objects.filter(o=>o.binding==="hwpBibleTranslationBadge").length,0);
 assert.equal(s.tags.filter(t=>t.startsWith("hwp_bible_translation_")).length,1);
 const afterChange=decorate(s,{...defaults,translationBadgePosition:"bottom-left",translationBadgeSize:60},1920,1080);
 assert.equal(afterChange.objects.filter(o=>o.binding==="hwpBibleTranslationBadge").length,0);
});
test("turning badge visibility off preserves the actual translation tag",()=>{
 const enriched=decorate(slide("KJV"),{...defaults,translationBadgeVisible:false},1920,1080);
 assert.ok(enriched.tags.includes("hwp_bible_translation_KJV"));
 assert.equal(enriched.objects.filter(o=>o.binding==="hwpBibleTranslationBadge").length,0);
});
test("existing untagged slides and unrelated objects are not altered unless explicitly decorated",()=>{
 const ordinary={id:"text",objects:[{id:"one",binding:"lyrics"}],tags:["original"]};
 assert.equal(decorate(ordinary,defaults),ordinary);
 const existing=slide("ESV");
 const processed=decorate(existing,defaults);
 assert.equal(existing.objects.length,1,"inputs remain immutable");
 assert.equal(processed.objects[0],existing.objects[0],"preserve existing text object");
 const tags=defineTags([{id:tagId("ESV"),name:"Custom",color:"#333333"}],[processed]);
 assert.equal(tags.find(x=>x.id===tagId("ESV")).color,"#ffffff");
});
test("divider headings follow the same first/next group pattern as song headings",()=>{
 const start=html.indexOf("function hwpScriptureTranslationStart(");
 const end=html.indexOf("function Wi({cue:e",start);
 assert.ok(start>0&&end>start);
 runInContext(html.slice(start,end),vm);
 const group=[{slide:{id:"a",scripture:{translation:"KJV"}}},
              {slide:{id:"b",scripture:{translation:"KJV"}}},
              {slide:{id:"c",scripture:{translation:"ESV"}}}];
 const p={category:"scripture",translations:["KJV","ESV"]};
 assert.equal(vm.hwpScriptureTranslationStart(p,group,group[0],{}).version,"KJV");
 assert.equal(vm.hwpScriptureTranslationStart(p,group,group[0],{}).first,true);
 assert.equal(vm.hwpScriptureTranslationStart(p,group,group[1],{}),null);
 assert.equal(vm.hwpScriptureTranslationStart(p,group,group[2],{}).version,"ESV");
 assert.equal(vm.hwpScriptureTranslationStart(p,group,group[2],{}).first,false);
 assert.equal(vm.hwpScriptureTranslationStart(p,group,group[2],{translationDividers:false}),null);
 assert.equal(vm.hwpScriptureTranslationStart({category:"song"},group,group[2],{}),null);
});
test("Bible creation, settings controls and import still use the existing translation engine",()=>{
 assert.ok(html.includes("function HwpBibleTranslationDialog({available,onChoose,onClose,busy,error,viewTranslation,defaultCount=1})"));
 assert.ok(html.includes("defaultCount:e.doc.settings.bible.defaultTranslationCount||1"));
 assert.ok(html.includes("translationSets,perSlide:e.session.versesPerSlide"));
 assert.ok(html.includes('scriptureSets.map(block=>hwpBibleAbbreviation(block.translation)).join(" / ")'));
 assert.ok(html.includes("hwpDefineBibleTranslationTags(e.doc.tags,s)"));
 assert.ok(html.includes('case'+String.fromCharCode(96)+'hwp-sync-bible-styles'+String.fromCharCode(96)));
 assert.ok(html.includes("Apply translation tags to existing Scripture slides"));
});


test("ordinary Bible screen has directly usable multi-translation selection",()=>{
 assert.ok(html.includes('function HwpBibleInlineTranslationPicker('));
 assert.ok(html.includes('"Number of Bible translations"'));
 assert.ok(html.includes('"Bible translation "+(index+1)'));
 assert.ok(html.includes('onCreate:versions=>y(versions)'));
 assert.equal(html.includes('children:"More translation choices"'),false);
 assert.equal(html.includes("Click a verse, then shift-click to extend the range."),false);
 assert.equal(html.includes("Choose up to four translations. Each will be grouped on separate slides with its own heading and abbreviation tag."),false);
 const available=[{id:"KJV"},{id:"ESV"},{id:"NIV"},{id:"RVR1960"}];
 const chosen=vm.hwpBibleChosenTranslations(available,["ESV","ESV","NIV","RVR1960"],4);
 assert.deepEqual(Array.from(chosen),["ESV","KJV","NIV","RVR1960"]);
 assert.deepEqual(Array.from(vm.hwpBibleChosenTranslations(available,["KJV"],2)),["KJV","ESV"]);
});

test("old Scripture slides never display corner badges, without mutating saved data",()=>{
 const old=slide("NIV","legacy-bible-slide");old.objects.push({id:"hwp_bible_badge_old",binding:"hwpBibleTranslationBadge",text:"NIV"});
 assert.equal(old.objects.length,2);
 const projected={key:old.id,width:1920,height:1080,background:{type:"none"},objects:old.objects.slice()};
 const displayed=vm.hwpBibleDisplaySlide(projected,old,defaults);
 assert.equal(displayed.objects.length,1);
 assert.equal(displayed.objects[0].binding,"lyrics");
 assert.equal(old.objects.length,2,"stored library must remain untouched");
 assert.equal(projected.objects.length,2,"projection input must remain untouched");
 const hidden=vm.hwpBibleDisplaySlide(projected,old,{...defaults,translationBadgeVisible:false});
 assert.equal(hidden.objects.length,1);
 const nonBible={id:"song",objects:[{id:"lyrics"}]};
 assert.equal(vm.hwpBibleDisplaySlide(projected,nonBible,defaults),projected);
 assert.ok(html.includes("hwpBibleDisplaySlide(De(r,c.slide"));
 assert.ok(html.includes("hwpBibleVisibleObjects(e.slide,i.doc.settings.bible,o.width,o.height)"));
});

test("legacy Scripture labels migrate without changing the verse, slide, group, color or custom non-Scripture content",()=>{
 const start=html.indexOf("function hwpCanonicalScriptureLabelRegistry(");
 const end=html.indexOf("var Ge=[[",start);
 const alias=html.slice(html.indexOf("function hwpLegacyScriptureLabelLanguage("),html.indexOf("function hwpCategoryForLabel("));
 const cs=html.indexOf("function O(e){"),ce=html.indexOf("function we(",cs);
 const ctx=createContext({Ge:[],hwpCategoryForLabel:()=> "scripture",localStorage:{getItem:()=> "en"}});
 runInContext(alias+html.slice(start,end)+html.slice(cs,ce),ctx);
 const legacyLabels=[
  {id:"old-reading",name:"Reading",color:"#bbbbbb",categoryId:"scripture"},
  {id:"scripture-label",name:"Scripture",color:"#ca9f55",categoryId:"scripture"},
  {id:"legacy-spanish-id",name:"Lectura Bíblica",color:"#33aacc",categoryId:"scripture"},
  {id:"passage",name:"Passage",color:"#aabbcc",categoryId:"scripture"},
  {id:"verse",name:"Verse 3",color:"#aabbcc",categoryId:"songs"}
 ];
 const doc={labels:legacyLabels,settings:{appearance:{slideDefaults:{scripture:"Bible Reading"}}}};
 const registry=ctx.hwpCanonicalScriptureLabelRegistry(legacyLabels);
 assert.deepEqual(Array.from(registry,l=>l.name),["Scripture","Escritura","Passage","Verse 3"]);
 assert.equal(ctx.hwpScriptureConfiguredLabel(doc).id,"scripture-label");
 assert.equal(ctx.hwpScriptureConfiguredLabel(doc,"es").id,"legacy-spanish-id");
 assert.equal(ctx.hwpScriptureConfiguredLabel(doc,"es").color,"#33aacc");
 const group={id:"g-stable",name:"Reading",labelId:"old-reading",color:"#bd81ed"};
 const pointGroup={id:"p-stable",name:"Point",labelId:"point",color:"#001122"};
 const verseText={kind:"text",text:"Bible Reading is still part of my words"};
 const dual={id:"v-stable",groupId:group.id,hotkey:"M",labelId:"old-reading",labelName:"Reading",scripture:{translations:["RVR1909","KJV"],verses:[38]},objects:[verseText]};
 const es={...dual,id:"v-es",scripture:{translation:"RVR1909",verses:[38]}};
 const point={id:"point",groupId:pointGroup.id,hwpPointData:{textEn:"Reading example"},objects:[verseText]};
 const p={id:"incoming-hws",category:"scripture",groups:[group,pointGroup],slides:[dual,es,point],customSlideOrder:true};
 const projected=ctx.Ce(p,{allGroups:true});
 assert.deepEqual(Array.from(projected,c=>c.group.name),["Scripture","Escritura","Point"]);
 assert.deepEqual(Array.from(ctx.Ce(p,{allGroups:true,labelLanguage:"es"}),c=>c.group.name),["Escritura","Escritura","Point"]);
 assert.equal(p.groups[0].name,"Reading","render projection does not change the workspace");
 const next=ctx.hwpNormalizeScripturePresentationLabels(doc,p);
 assert.equal(next.groups[0].id,group.id);assert.equal(next.groups[0].name,"Scripture");assert.equal(next.groups[0].labelId,"scripture-label");assert.equal(next.groups[0].color,group.color);
 assert.equal(next.slides[0].id,dual.id);assert.equal(next.slides[0].groupId,dual.groupId);
 assert.equal(next.slides[0].labelId,"scripture-label");assert.equal(next.slides[1].labelName,"Escritura");
 assert.equal(next.slides[0].scripture,dual.scripture);assert.equal(next.slides[0].hotkey,"M");assert.equal(next.slides[0].objects,dual.objects);
 assert.equal(next.slides[2],point);assert.equal(next.groups[1],pointGroup);
 assert.equal(ctx.hwpNormalizeScripturePresentationLabels(doc,next),next);
 const header={id:"header",header:"Bible Reading"};
 const row={id:"row",hwpAllScriptureSources:[{row:{id:"body"},presentation:p}],hwpScriptureMerge:{sources:[{row:{id:"body"},presentation:p}]}};
 const snapshot=ctx.hwpNormalizeScriptureLabelSnapshots({...doc,playlists:[{id:"service",items:[header,row]}]});
 assert.equal(snapshot.playlists[0].items[0],header);
 assert.equal(snapshot.playlists[0].items[1].hwpAllScriptureSources[0].presentation.groups[0].name,"Scripture");
 assert.equal(snapshot.playlists[0].items[1].hwpScriptureMerge.sources[0].presentation.groups[0].name,"Scripture");
 assert.equal(snapshot.settings.appearance.slideDefaults.scripture,"Scripture");
 assert.equal(ctx.hwpNormalizeScriptureLabelSnapshots(snapshot),snapshot);
 assert.ok(html.includes("labelId:scriptureLabel.id"),"fresh Bible/Quick Scripture imports link to canonical label definitions");
});

test("audience and stage output hide translation badges while retaining saved edit tags",()=>{
 const start=html.indexOf("function hwpOutputWithoutTranslationTag(model){");
 const end=html.indexOf("function Oe(e){",start);
 assert.ok(start>0&&end>start);
 const scope=createContext({});
 runInContext(html.slice(start,end),scope);
 const saved={key:"slide-1",tags:["hwp_bible_translation_KJV","custom-tag"],objects:[
  {id:"hwp_bible_badge_123",binding:"hwpBibleTranslationBadge",text:"KJV"},
  {id:"verse-text",binding:"lyrics",text:"A Bible verse"}
 ]};
 const projected=scope.hwpOutputWithoutTranslationTag(saved);
 assert.deepEqual(Array.from(projected.objects,o=>o.id),["verse-text"]);
 assert.equal(saved.objects.length,2,"saved presentation remains untouched");
 assert.equal(saved.tags.length,2,"editing tags remain intact");
 assert.ok(html.includes("hwpOutputWithoutTranslationTag(hwpBibleDisplaySlide"),"both current and next output slides must filter badges");
});

test("slide editor media-fit choices reach correctly sized image and video output frames",()=>{
 const start=html.indexOf("function Pn({item:e,playing:t,quality:n})");
 const end=html.indexOf("function Fn({preset:e,playing:t})",start);
 assert.ok(start>0&&end>start,"media renderer is present");
 const scope=createContext({
  M:{jsx:(tag,props)=>({tag,props})},
  Ve:src=>src,jn:src=>src,Nn:()=>false
 });
 runInContext(html.slice(start,end),scope);
 for(const kind of ["image","video"]){
  const node=scope.Pn({item:{id:"test",src:"blob:example",kind},playing:false,quality:"draft"});
  assert.equal(node.tag,kind==="image"?"img":"video");
  assert.equal(node.props.style.width,"100%");
  assert.equal(node.props.style.height,"100%");
  assert.equal(node.props.style.position,"absolute");
  assert.equal(node.props.style.objectFit,"var(--media-fit, cover)");
  assert.equal(node.props.style.objectPosition,"var(--media-position, center)");
 }
 for(const choice of ["cover","contain","fill","none","scale-down"]){
  assert.ok(html.includes('["'+choice+'",'),choice+" remains in the media fit selector");
 }
 assert.ok(html.includes('onChange:e=>patch("fit",e.target.value)'));
 assert.ok(html.includes('onChange:e=>patch({mediaFit:e.target.value})'));
});
test("logo output obeys configured dissolve while retaining cached media and image/video prewarm",()=>{
 assert.ok(!html.includes('outMs:e.logoOn?0:c,inMs:e.logoOn?0:l'));
 assert.ok(html.includes('outMs:c,inMs:l,render:n=>n.hwpOverlay'));
 assert.ok(html.includes('const hwpResolvedLocalMedia=new Map()'));
 assert.ok(html.includes('function hwpFastResolve(src)')); assert.ok(html.includes('hwpLocalMediaUrl(src)'));
 assert.ok(html.includes('const hwpFastMediaUrls=new Map()'));
 assert.ok(html.includes('function HwpLogoPrewarm({media})'));
 assert.ok(html.includes('preload:"auto",muted:true,playsInline:true'));
 assert.ok(html.includes('loading:"eager",decoding:"async"'));
 assert.ok(html.includes('<link rel="preload" as="image" href="./hwp-logo.png"/>'));
});
test("slide edit right click has main slide view copy paste delete label tag and template operations",()=>{
 const menu=html.slice(html.indexOf('function HwpEditorSlideContextMenu('),html.indexOf('function gr(){',html.indexOf('function HwpEditorSlideContextMenu(')));
 assert.ok(menu.length>1500);
 for(const action of ['Duplicate slide','Copy slide','Paste slide','Delete slide','Edit','Templates','Label','Tag','Translation']){
  assert.ok(menu.includes(action),"missing menu action "+action);
 }
 for(const action of ['type:"paste-slide"','type:"set-slide-label"','type:"set-slide-tags"','type:"apply-theme"','type:"bulk-delete-selected-slides"']){
  assert.ok(menu.includes(action),"missing dispatched slide action "+action);
 }
 const film=html.slice(html.indexOf('function gr(){'),html.indexOf('function Er(){',html.indexOf('function gr(){')));
 assert.ok(film.includes('onContextMenu:event=>{event.preventDefault();event.stopPropagation();'));
 assert.ok(film.includes('setFilmMenu({slideId:i.id,x:event.clientX,y:event.clientY})'));
 assert.ok(film.includes('filmMenu&&(0,M.jsx)(HwpEditorSlideContextMenu'));
});


test("multi-select context actions preserve selected targets and batch undo",()=>{
 const start=html.indexOf("function hwpBatch("),end=html.indexOf("function qt(e,t){switch(t.type)",start);
 assert.ok(start>0&&end>start);
 const scope=createContext({});
 runInContext(html.slice(start,end),scope);
 assert.deepEqual(Array.from(scope.hwpContextSelection(["a","b"],"b")),["a","b"]);
 assert.deepEqual(Array.from(scope.hwpContextSelection(["a","b"],"c")),["c"]);
 assert.deepEqual(Array.from(scope.hwpContextToggle(["a"],"c",["a","b","c"],{shiftKey:true})),["a","b","c"]);
 assert.deepEqual(Array.from(scope.hwpContextToggle(["a","b"],"b",["a","b","c"],{metaKey:true})),["a"]);
 let action;scope.hwpBatch(a=>action=a,[{type:"delete-presentation",id:"a"},{type:"delete-presentation",id:"b"}]);
 assert.equal(action.history,"push");
 assert.deepEqual(Array.from(action.actions,a=>a.id),["a","b"]);
 const reducerStart=html.indexOf('case"hwp-batch-context":',end);
 const reducerEnd=html.indexOf('case"hwp-slide-menu-color":',reducerStart);
 const deletionStart=html.indexOf('case'+String.fromCharCode(96)+'delete-presentation'+String.fromCharCode(96)+':',reducerEnd);
 const deletionEnd=html.indexOf('case'+String.fromCharCode(96)+'duplicate-presentation'+String.fromCharCode(96)+':',deletionStart);
 const reducer=createContext({hwpServiceOrganize:items=>items});
 runInContext('function qt(e,t){switch(t.type){'+html.slice(reducerStart,reducerEnd)+html.slice(deletionStart,deletionEnd)+'default:return e}}',reducer);
 const state={doc:{presentations:[{id:"a"},{id:"b"},{id:"keep"}],playlists:[{items:[{id:"ra",presentationId:"a"},{id:"rb",presentationId:"b"},{id:"rk",presentationId:"keep"}]}]},session:{activePresentationId:"a",selectedSlideIds:[]},live:{presentationId:"b",slideId:"s",cueIndex:0}};
 const result=reducer.qt(state,action);
 assert.deepEqual(Array.from(result.doc.presentations,p=>p.id),["keep"]);
 assert.deepEqual(Array.from(result.doc.playlists[0].items,row=>row.id),["rk"]);
 assert.equal(result.live.presentationId,null);
 assert.equal(state.doc.presentations.length,3);
 assert.ok(html.includes('hwpPresentationClipboard=selectedPresentationRows().map'));
 assert.ok(html.includes('hwpSlideBatchOptions')||html.includes('HwpSlideBatchOptions'));
 assert.ok(html.includes('hwpContextToggle(e.session.selectedSlideIds,i.id,hwpEditorOrderedSlides'));
});

test("right-click presentation and slide menus resolve and render the same medley component",()=>{
 const start=html.indexOf("function hwpBatch("),end=html.indexOf("function qt(e,t){switch(t.type)",start);
 const M={jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props}),Fragment:"fragment"};
 const scope=createContext({M,N:()=>({toast:()=>{}}),xr:"item",br:"submenu",hwpServiceCanMedley:(p,a,b)=>a!==b,hwpIsMedleyMember:()=>true,hwpActiveService:playlists=>playlists[0],window:{confirm:()=>true}});
 runInContext(html.slice(start,end),scope);
 assert.equal(typeof scope.HwpContextMedleyMenu,"function");
 assert.ok(html.includes("(0,M.jsx)(HwpContextMedleyMenu,{state:e,playlist:i"));
 const playlist={id:"service",items:[{id:"a",presentationId:"p"},{id:"b",presentationId:"q"}]};
 const state={doc:{playlists:[playlist],presentations:[{id:"p",name:"Song A",category:"song"},{id:"q",name:"Song B",category:"song"}]},session:{}};
 let action,closed=false;
 const props={state,playlist,ids:["a"],dispatch:x=>action=x,onClose:()=>closed=true};
 const menu=scope.HwpContextMedleyMenu(props);
 const submenu=menu.props.children.find(x=>x?.props?.label==="Add to medley");
 submenu.props.children[0].props.onClick();
 assert.equal(action.actions[0].childId,"a");
 assert.equal(action.actions[0].rootId,"b");
 assert.equal(closed,true);
 const slide=scope.HwpSlideBatchOptions({...props,chosen:[{presentationId:"p",slide:{id:"s"}}]});
 assert.ok(slide.props.children.some(x=>x?.type===scope.HwpContextMedleyMenu));
 const translate=slide.props.children.find(x=>x?.props?.label==="Translate to");
 assert.deepEqual(Array.from(translate.props.children,x=>x.props.label),["English","Spanish"]);
});


test("existing HWS multi-translation presentations use the same ordered abbreviations as Bible imports",()=>{
 const original={category:"scripture",translation:"MUL",translations:["KJV","RVR1960"],slides:[slide("KJV"),slide("RVR1960"),slide("KJV")]};
 const repaired=vm.hwpScriptureEditionSummary(original);
 assert.equal(repaired.translation,"KJV / RVR1960");
 assert.deepEqual(Array.from(repaired.translations),["KJV","RVR1960"]);
 assert.equal(repaired.slides,original.slides);
 assert.equal(vm.hwpScriptureEditionSummary(repaired),repaired);
 const single={...original,slides:[slide("NKJV")]};
 assert.equal(vm.hwpScriptureEditionSummary(single).translation,"NKJV");
 assert.equal(vm.hwpScriptureEditionSummary({...original,category:"song"}).translation,"MUL");
 assert.equal(vm.hwpScriptureEditionSummary({...original,slides:[{}]}).translation,"MUL");
 assert.ok(html.includes("t=hwpScriptureEditionSummary(t)"));
});


test("whole-slide translation submits one batch only after every text box succeeds",async()=>{
 const begin=html.indexOf("async function hwpTranslateChosenSlides("),end=html.indexOf("function HwpSlideBatchOptions(",begin);
 const commands=[],messages=[],seen=[];
 let fail=false;
 const {translate}=new Function("hwpTranslateWords","hwpBatch","Ft",html.slice(begin,end)+";return {translate:hwpTranslateChosenSlides}")(
  async (text,lang)=>{seen.push([text,lang]);if(fail&&text==="Second")throw Error("Provider unavailable");return "ES "+text},
  (dispatch,actions)=>dispatch(actions),
  async (edition)=>"Bible "+edition);
 const chosen=[{presentationId:"p",slide:{id:"s",objects:[{id:"a",kind:"text",text:"First"},{id:"b",kind:"text",text:"Second"},{id:"c",kind:"rect",text:"unchanged"}]}}];
 await translate(chosen,{doc:{settings:{}}},a=>commands.push(a),m=>messages.push(m),"es");
 assert.equal(commands.length,1);assert.equal(commands[0][0].changes.length,2);
 assert.deepEqual(commands[0][0].changes[0],{id:"a",text:"ES First",expected:"First"});
 assert.deepEqual(seen,[["First","es"],["Second","es"]]);
 fail=true;await translate(chosen,{doc:{settings:{}}},a=>commands.push(a),m=>messages.push(m),"es");
 assert.equal(commands.length,1);assert.equal(messages.at(-1),"Provider unavailable");
});
test("text translation preserves line breaks, requests correct direction and rejects provider failure",async()=>{
 const begin=html.indexOf("async function hwpTranslateWords("),end=html.indexOf("function hwpTextTranslationSubmenu(",begin);
 const calls=[];
 let fail=false;
 const translate=new Function("globalThis","fetch","document",html.slice(begin,end)+";return hwpTranslateWords")(
  {},async url=>{const q=new URL(url);calls.push([q.searchParams.get("q"),q.searchParams.get("langpair")]);return {ok:!fail,json:async()=>({responseStatus:fail?500:200,responseData:{translatedText:"Translated "+q.searchParams.get("q")}})}},
  {createElement:()=>({set innerHTML(s){this.value=s}})});
 assert.equal(await translate("First\n\nSecond","es"),"Translated First\n\nTranslated Second");
 assert.deepEqual(calls,[["First","en|es"],["Second","en|es"]]);
 fail=true;await assert.rejects(()=>translate("First","es"),/Translation unavailable/);
});

test('slide context menus remove take, color and add-to-medley actions and gate paste on the matching clipboard',()=>{
 const start=html.indexOf('function HwpSlideBatchOptions('),end=html.indexOf('function hwpScriptureLayoutMode(',start);
 const slide=html.slice(start,end);
 for(const label of ['Background color','Font color','Reset colors','Add to medley'])assert.ok(!slide.includes(label));
 assert.ok(slide.includes('removeOnly:true'));
 assert.ok(!html.includes('Take slide'));
 assert.ok(html.includes('label:"Paste slide",disabled:!hwpSlideClipboard?.length'));
 assert.ok(html.includes('label:`Paste slide`,disabled:!hwpSlideClipboard?.length'));
 assert.ok(html.includes('label:`Paste presentation`,disabled:!hwpPresentationClipboard?.length'));
 assert.ok(html.includes('onClick:disabled?undefined:r'));
});

test("Bible settings save both double-click choices and default to the existing live behavior",()=>{
 const start=html.indexOf("function hwpBibleDoubleClickAction("),end=html.indexOf("function hwpBibleLanguage(",start);
 const settingsStart=html.indexOf("function Ue()"),settingsEnd=html.indexOf("\nvar hwpBaseLabelCategories=",settingsStart);
 const M={jsx:(tag,props)=>({tag,...props}),jsxs:(tag,props)=>({tag,...props})};
 const {HwpBibleDoubleClickSetting,We}=new Function("M",html.slice(start,end)+html.slice(settingsStart,settingsEnd)+";return {HwpBibleDoubleClickSetting,We}") (M);
 const previous=We({bible:{defaultTranslation:"NIV",bilingualScripture:true}}).bible;
 let saved;
 const draw=(bible)=>HwpBibleDoubleClickSetting({bible,onChange:value=>{saved=value}}).children[1];
 assert.equal(draw(previous).value,"go-live");
 assert.deepEqual(draw(previous).children.map(({value,children})=>[value,children]),[["go-live","Go Live and Send to Service"],["send-to-service","Send to Service"]]);
 draw(previous).onChange({target:{value:"send-to-service"}});
 assert.deepEqual(saved,{...previous,doubleClickAction:"send-to-service"});
 const reloaded=We(JSON.parse(JSON.stringify({bible:saved}))).bible;
 assert.equal(draw(reloaded).value,"send-to-service");
 draw(reloaded).onChange({target:{value:"go-live"}});
 assert.equal(saved.doubleClickAction,"go-live");
 assert.equal(draw({doubleClickAction:"invalid"}).value,"go-live");
 assert.ok(html.includes('M.jsx(HwpBibleDoubleClickSetting,{bible:o.bible,onChange:value=>c("bible",value)})'));
});

test("double-click imports the selected Scripture in both modes and only takes it live when selected",async()=>{
 const read=(first,last,from=0)=>{const start=html.indexOf(first,from),end=html.indexOf(last,start);assert.ok(start>=0&&end>start);return html.slice(start,end)};
 const start=html.indexOf("function sr()");
 const action=read("function hwpBibleDoubleClickAction(","function HwpBibleDoubleClickSetting(");
 const importer=read("async function y(versions","const perSlide=",start);
 const verseRows=read("m.map((", "}),(0,M.jsxs)(`label`,{className:`search-line`",html.indexOf("className:`verses`",start));
 const rangeSource=read("function hwpBibleRightClickRange(","function HwpBibleTranslationCascade(");
 const range=new Function(rangeSource+";return hwpBibleRightClickRange;")();
 const reducerCase=read("case`import-scripture`:", "case`update-theme`:");
 let nextId=0;
 const slide={id:"new-scripture-slide"},service={id:"service",hwpScheduleId:"schedule",items:[]};
 const reduce=new Function("hwpActiveService","hwpBuildScriptureSlides","hwpDefineBibleTranslationTags","hwpServiceAppendPresentation","hwpApplyScriptureLayout","w","Ee","Ce",
  "return (e,t)=>{switch(t.type){"+reducerCase+"}}")
  (()=>service,()=>({i:"Public domain",a:{id:"group"},s:[slide]}),tags=>tags,(p,id)=>({...p,items:[{id:"row",presentationId:id}]}),doc=>doc,()=>String(++nextId),p=>p,()=>[{index:0,slide}]);
 for(const [preference,goLive] of [[undefined,true],["go-live",true],["send-to-service",false]]){
  const bible={doubleClickAction:preference},live={slideId:"old-cue",presentationId:"old-presentation",audienceOn:true,stageOn:true,logoOn:true};
  const seed={doc:{presentations:[],themes:[{id:"theme_scripture"}],libraries:[{id:"library"}],playlists:[service],tags:[],settings:{bible,screens:{}}},session:{mode:"bible",playlistId:service.id,bibleChapter:1,versesPerSlide:2},live};
  const book={name:"John"},ready=[],M={jsx:(tag,props)=>({tag,...props}),jsxs:(tag,props)=>({tag,...props})};
  // Render the actual verse rows, including their lexical scope and click handlers.
  const make=new Function("e","t","hwpActiveService","hwpLoadBibleSelection","bt","St","hwpBibleChosenTranslations","hwpBibleRightClickRange","f","M",
   'const r=[f],h=2,g=4,m=["One","Two","Three","Four"],F=value=>value,viewTranslation="KJV",previewResult=null,bibleImportBusy={current:false},inlineBibleChoices=["KJV"],inlineBibleCount=1;const setCreating=()=>{},setCreateError=()=>{},setCreateOpen=()=>{},setVerseMenu=()=>{},n=()=>{},hwpBiblePreviewKey=()=>"";'+action+importer+";return "+verseRows);
  const downloads=[];
  const rows=make(seed,payload=>ready.push(payload),()=>service,async(books,entry,view,chapter,first,last)=>{
   downloads.push([first,last]);return {canonicalBook:"John",chapter,translationSets:[{translation:"KJV",verses:[{n:first,text:"Fixture verse"}]}]};
  },[{id:"KJV"}],()=>true,()=>["KJV"],range,book,M);
  assert.equal(rows[2].children.at(-1),"Three");
  rows[2].onDoubleClick({preventDefault(){}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(downloads,[[2,4]]);
  assert.equal(ready.length,1);
  assert.equal(ready[0].goLive,goLive);
  const result=reduce(seed,ready[0]);
  assert.equal(result.doc.playlists[0].items.length,1);
  assert.equal(result.session.mode,"bible");
  if(goLive){assert.equal(result.live.slideId,slide.id);assert.equal(result.live.logoOn,false)}
  else assert.equal(result.live,live,"send-only leaves all output state untouched");
 }
 assert.ok(html.includes('setVerseMenu(null);void sendBibleSelection(start,end,true)'),"explicit Send to Live still takes the slide");
});

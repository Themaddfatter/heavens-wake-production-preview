import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createContext,runInContext} from "node:vm";

const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const css=readFileSync(new URL("../hwp-access.css",import.meta.url),"utf8");
const start=html.indexOf("function hwpServiceZone(item){");
const end=html.indexOf("function qt(e,t){",start);
assert.ok(start>=0&&end>start,"service helper section exists");
let counter=0;
const ctx=createContext({w:()=> "generated-"+ ++counter,Map,Set,Math,String,Array});
runInContext(html.slice(start,end),ctx);
const presentations=[
 {id:"song-a",name:"Amazing Grace",category:"song"},
 {id:"song-b",name:"How Great",category:"song"},
 {id:"song-c",name:"Holy Is He",category:"song"},
 {id:"scripture",name:"Acts 2:8",category:"scripture"},
 {id:"other",name:"Announcements",category:"other"}
];
function get(row,p){return p.items.find(item=>item.presentationId===row)}
function byKey(p,key){return p.items.find(item=>item.permanentHeaderKey===key)}
function fixture(){
 let p=ctx.hwpEnsureServiceHeaders({id:"service",items:[]});
 for(const v of presentations)p=ctx.hwpServiceAppendPresentation(p,v.id,v.category);
 return p
}

test("new normal presentations are placed after Service End and never under boundary",()=>{
 const p=fixture(),a=get("other",p),song=get("song-a",p),reading=get("scripture",p);
 assert.equal(ctx.hwpServiceZone(a),"after");
 assert.equal(a.groupHeaderId,null);
 assert.equal(a.medleyParentId,null);
 assert.equal(song.groupHeaderId,byKey(p,"praise-songs").id);
 assert.equal(reading.groupHeaderId,byKey(p,"sermon").id);
 assert.equal(ctx.hwpServiceZone(song),"inside");
 assert.equal(ctx.hwpServiceZone(reading),"inside");
 assert.ok(!p.items.some(row=>row.header==="Service Start"||row.header==="Service End"),
  "boundaries are not ordinary linkable headers");
});
test("presentation position inside a real header determines its ownership",()=>{
 let p=fixture(),other=get("other",p),sermon=byKey(p,"sermon");
 p=ctx.hwpServiceMove(p,other.id,sermon.id,true);
 let moved=get("other",p);
 assert.equal(moved.groupHeaderId,sermon.id);
 assert.equal(ctx.hwpServiceZone(moved),"inside");
 p=ctx.hwpServiceMoveOutside(p,moved.id,"after");
 assert.equal(get("other",p).groupHeaderId,null);
 assert.equal(ctx.hwpServiceZone(get("other",p)),"after");
});
test("medley uses the first song name and indents members without renaming the library title",()=>{
 let p=fixture(),root=get("song-a",p),child=get("song-b",p),third=get("song-c",p);
 assert.equal(ctx.hwpServiceCanMedley(p,child.id,root.id,presentations),true);
 p=ctx.hwpServiceCreateMedley(p,child.id,root.id,presentations);
 p=ctx.hwpServiceCreateMedley(p,third.id,root.id,presentations);
 const items=p.items,parent=get("song-a",p);
 assert.equal(get("song-b",p).medleyParentId,parent.id);
 assert.equal(get("song-c",p).medleyParentId,parent.id);
 assert.equal(ctx.hwpServiceMedleyTitle(parent,presentations[0],items),"Amazing Grace Medley");
 assert.equal(presentations[0].name,"Amazing Grace");
 const at=items.findIndex(r=>r.id===parent.id);
 assert.deepEqual(Array.from(items.slice(at,at+3),row=>row.presentationId),["song-a","song-b","song-c"]);
});
test("medleys cannot contain themselves or presentations that are not songs",()=>{
 let p=fixture(),root=get("song-a",p),reading=get("scripture",p),other=get("other",p);
 assert.equal(ctx.hwpServiceCanMedley(p,root.id,root.id,presentations),false);
 assert.equal(ctx.hwpServiceCanMedley(p,reading.id,root.id,presentations),false);
 assert.equal(ctx.hwpServiceCanMedley(p,other.id,root.id,presentations),false);
 assert.equal(ctx.hwpServiceCanMedley(p,root.id,reading.id,presentations),false);
});
test("nested medleys and medley-parent cycles are blocked",()=>{
 let p=fixture(),a=get("song-a",p),b=get("song-b",p),c=get("song-c",p);
 p=ctx.hwpServiceCreateMedley(p,b.id,a.id,presentations);
 assert.equal(ctx.hwpServiceCanMedley(p,c.id,b.id,presentations),false);
 assert.equal(ctx.hwpServiceCanMedley(p,a.id,b.id,presentations),false);
 p=ctx.hwpServiceCreateMedley(p,c.id,b.id,presentations);
 assert.equal(get("song-c",p).medleyParentId,null);
});
test("moving a medley root into another header carries linked songs",()=>{
 let p=fixture(),a=get("song-a",p),b=get("song-b",p),sermon=byKey(p,"sermon");
 p=ctx.hwpServiceCreateMedley(p,b.id,a.id,presentations);
 p=ctx.hwpServiceMove(p,a.id,sermon.id,true);
 assert.equal(get("song-a",p).groupHeaderId,sermon.id);
 assert.equal(get("song-b",p).groupHeaderId,sermon.id);
 assert.equal(get("song-b",p).medleyParentId,a.id);
});
test("moving a medley member away unlinks it cleanly",()=>{
 let p=fixture(),a=get("song-a",p),b=get("song-b",p);
 p=ctx.hwpServiceCreateMedley(p,b.id,a.id,presentations);
 p=ctx.hwpServiceMoveOutside(p,b.id,"after");
 assert.equal(get("song-b",p).medleyParentId,null);
 assert.equal(get("song-b",p).groupHeaderId,null);
 assert.equal(ctx.hwpServiceZone(get("song-b",p)),"after");
 assert.equal(ctx.hwpServiceMedleyTitle(get("song-a",p),presentations[0],p.items),"Amazing Grace");
});
test("unlink a medley member without deleting or renaming its song",()=>{
 let p=fixture(),a=get("song-a",p),b=get("song-b",p);
 p=ctx.hwpServiceCreateMedley(p,b.id,a.id,presentations);
 p=ctx.hwpServiceRemoveFromMedley(p,b.id);
 assert.equal(get("song-b",p).medleyParentId,null);
 assert.equal(ctx.hwpServiceZone(get("song-b",p)),"inside");
 assert.equal(get("song-b",p).groupHeaderId,byKey(p,"praise-songs").id);
});
test("center shows all service zones in order without medley indentation",()=>{
 assert.ok(html.includes("hwpServiceMedleyTitle(item,presentation,pl?.items)"));
 assert.ok(html.includes("item.medleyParentId&&" + String.fromCharCode(96) + "service-medley-child" + String.fromCharCode(96)));
 assert.ok(html.includes('items.filter(item=>hwpServiceZone(item)==="after"&&!item.header)'));
 assert.ok(html.includes('"create-service-medley"'));
 assert.ok(html.includes('"remove-service-medley"'));
 assert.ok(css.includes(".service-presentation.service-medley-child"));
 assert.ok(css.includes(".all-service-presentation.service-medley-child > h3.all-pres-bar"));
 assert.ok(!html.includes("groupHeaderId&&pl?.items.some(row=>row.id===item.groupHeaderId"));
});
test("Bible instructions and alternate translation popup button are not displayed",()=>{
 for(const text of [
  "Click a verse, then shift-click to extend the range.",
  "More translation choices",
  "Choose up to four translations. Each will be grouped on separate slides with its own heading and abbreviation tag."
 ])assert.equal(html.includes(text),false,text);
});


test("selected songs are grouped under the first song in service order",()=>{
 let p=fixture();
 const selected=[get("song-a",p).id,get("song-b",p).id,get("song-c",p).id];
 p=selected.slice(1).reduce((current,id)=>ctx.hwpServiceCreateMedley(current,id,selected[0],presentations),p);
 const members=p.items.filter(row=>row.medleyParentId===selected[0]);
 assert.deepEqual(Array.from(members,row=>row.presentationId),["song-b","song-c"]);
 assert.ok(html.includes('Create medley from selected songs'));
 assert.ok(html.includes('create-service-medley-from-selection'));
});


const upcomingStart=html.indexOf("function hwpTodayServiceDay(");
const upcomingEnd=html.indexOf("function Nr(){",upcomingStart);
assert.ok(upcomingStart>=0&&upcomingEnd>upcomingStart,"upcoming published service filter is present");
const upcoming=createContext({Intl,Date,String,Array,Number});
runInContext(html.slice(upcomingStart,upcomingEnd),upcoming);

test("only today's and future published Ministry Connect schedules are shown in HWP",()=>{
 const today="2026-11-23";
 const entries=[
  {id:"old",name:"Sunday — Nov 22, 2026",hwpScheduleId:"s1",hwpScheduleDay:"2026-11-22",hwpSchedulePublished:true},
  {id:"today",name:"Monday — Nov 23, 2026",hwpScheduleId:"s2",hwpScheduleDay:today,hwpSchedulePublished:true},
  {id:"future",name:"Wednesday — Nov 25, 2026",hwpScheduleId:"s3",hwpScheduleDay:"2026-11-25",hwpSchedulePublished:true},
  {id:"draft",hwpScheduleId:"s4",hwpScheduleDay:"2026-11-24",hwpSchedulePublished:false},
  {id:"legacy-old",hwpScheduleId:"s5",name:"Saturday — Nov 21, 2026"},
  {id:"legacy-next",hwpScheduleId:"s6",name:"Friday — Nov 27, 2026"},
  {id:"unknown-date",hwpScheduleId:"s7",name:"Published but undated"},
  {id:"manual",name:"Manual service"}
 ];
 const visible=upcoming.hwpVisibleServices(entries,today);
 assert.deepEqual(Array.from(visible,x=>x.id),["today","future","legacy-next","manual"]);
 assert.equal(upcoming.hwpActiveService(entries,"old",today).id,"today");
 assert.equal(upcoming.hwpActiveService(entries,"future",today).id,"future");
 assert.equal(entries.length,8,"past services remain stored");
});
test("HWP service dates use America/Los_Angeles and do not expire during their day",()=>{
 assert.equal(upcoming.hwpTodayServiceDay(new Date("2026-11-24T07:59:00Z")),"2026-11-23");
 assert.equal(upcoming.hwpTodayServiceDay(new Date("2026-11-24T08:01:00Z")),"2026-11-24");
 const current={id:"today",hwpScheduleId:"s2",hwpScheduleDay:"2026-11-23",hwpSchedulePublished:true};
 assert.equal(upcoming.hwpVisibleServices([current],"2026-11-23").length,1);
 assert.equal(upcoming.hwpVisibleServices([current],"2026-11-24").length,0);
});

test("service picker is one compact native selector with service inside it",()=>{
 assert.ok(html.includes('className:`panel-head hwp-service-picker-head`'));
 assert.ok(html.includes('className:`hwp-service-dropdown`'));
 assert.ok(html.includes('children:serviceOptions.length?serviceOptions.map'));
 assert.ok(html.includes('children:e.name'));
 assert.ok(html.includes('title:i?.name||`No upcoming published services`'));
 assert.ok(html.includes('"aria-label":`Service`'));
 assert.ok(!html.includes('className:`hwp-service-dropdown-label`'));
 assert.ok(!html.includes('children:[(0,M.jsx)(`span`,{children:`Service`})'));
 assert.ok(css.includes('--left:232px!important'));
 assert.ok(css.includes('select.hwp-service-dropdown'));
 assert.ok(css.includes('height:32px'));
 assert.ok(css.includes('width:100%'));
});

test("Ministry Connect service types select the correct independent HWP theme",()=>{
 assert.equal(ctx.hwpServiceThemeType({hwpScheduleServiceType:"sunday-spanish",name:"Unknown"}),"sunday-spanish");
 assert.equal(ctx.hwpServiceThemeType({name:"Sunday English — Nov 29, 2026"}),"sunday-english");
 assert.equal(ctx.hwpServiceThemeType({hwpScheduleServiceType:"wednesday"}),"wednesday");
 assert.equal(ctx.hwpServiceThemeType({hwpScheduleServiceType:"tuesday"}),"consecration");
 assert.equal(ctx.hwpServiceThemeType({hwpScheduleServiceType:"thursday"}),"consecration");
 assert.equal(ctx.hwpServiceThemeType({name:"Unrecognized Special Service"}),null);
});
test("saved service theme preserves sermon and song ownership and applies header and boundary colors",()=>{
 const base={...fixture(),hwpScheduleId:"ministry_service",hwpScheduleServiceType:"sunday-spanish"};
 const themed={headers:[
  {key:"sermon",name:"Sermon",bgColor:"#244466",fontColor:"#ffffff"},
  {key:"praise-songs",name:"Praise Songs",bgColor:"#552266",fontColor:"#eeeeee"},
  {key:"custom-welcome",name:"Welcome",bgColor:"#227744",fontColor:"#ffffff"}
 ],boundaryStyles:{start:{bgColor:"#333333",fontColor:"#ffffff"},end:{bgColor:"#111111",fontColor:"#eeeeee"}}};
 const updated=ctx.hwpApplyServiceThemeToPlaylist(base,themed);
 assert.equal(updated.items.filter(x=>x.header)[0].header,"Sermon");
 assert.equal(updated.items.filter(x=>x.header)[1].header,"Praise Songs");
 assert.equal(updated.items.filter(x=>x.header)[2].header,"Welcome");
 assert.equal(byKey(updated,"praise-songs").bgColor,"#552266");
 assert.equal(byKey(updated,"sermon").bgColor,"#244466");
 assert.equal(get("song-a",updated).groupHeaderId,byKey(updated,"praise-songs").id);
 assert.equal(get("scripture",updated).groupHeaderId,byKey(updated,"sermon").id);
 assert.equal(updated.boundaryStyles.start.bgColor,"#333333");
 assert.equal(updated.boundaryStyles.end.bgColor,"#111111");
 assert.equal(ctx.hwpApplyServiceThemeToPlaylist(updated,themed),updated,"theme application is stable");
 assert.equal(ctx.hwpApplyServiceThemeToPlaylist(fixture(),themed).hwpScheduleId,undefined,"manual services are not overwritten");
});
test("service theme editor includes template selection, reorder, colors and save",()=>{
 assert.ok(html.includes('function HwpServiceThemeSettings()'));
 assert.ok(html.includes('i===`Service Themes`'));
 assert.ok(html.includes('Save Service Theme'));
 assert.ok(html.includes('Use current service layout'));
 assert.ok(html.includes('type:"save-service-theme"'));
 assert.ok(html.includes('case"save-service-theme"'));
 assert.ok(css.includes('.hwp-service-theme-editor .hwp-theme-header-row'));
});
test("expanded right preview removes clear buttons and transport and includes stage messages",()=>{
 const start=html.indexOf("function Ni("),end=html.indexOf("function Pi(){",start);
 assert.ok(start>0&&end>start);
 const preview=html.slice(start,end);
 assert.ok(preview.includes('className:`preview hwp-preview-redesign`'));
 assert.ok(preview.includes('className:`hwp-preview-meta-actions`'));
 assert.ok(preview.includes('HwpStageMessageComposer'));
 assert.ok(!preview.includes('className:`clears`'));
 assert.ok(!preview.includes('(0,M.jsx)(Pi,{})'));
 assert.ok(html.includes('function HwpStageFlash({message})'));
 assert.ok(html.includes('stageMessage:n.stageMessage??null'));
 assert.ok(html.includes('className:`hwp-stage-flash`'));
 assert.ok(css.includes('.preview.hwp-preview-redesign .program-frame'));
 assert.ok(css.includes('.stage-layout .hwp-stage-flash'));
 const audience=html.slice(html.indexOf('function tr({snap:e'),html.indexOf('function nr(',html.indexOf('function tr({snap:e')));
 assert.ok(!audience.includes('HwpStageFlash'),"audience must not show stage-only flashes");
});


test("left drag detaches only after intentional horizontal movement, not normal vertical reorder",()=>{
 const gesture={member:true,x:90,y:100};
 assert.equal(ctx.hwpMedleyDragDetach(gesture,65,104),true);
 assert.equal(ctx.hwpMedleyDragDetach(gesture,80,100),false);
 assert.equal(ctx.hwpMedleyDragDetach(gesture,65,155),false);
 assert.equal(ctx.hwpMedleyDragDetach(gesture,120,100),false);
 assert.equal(ctx.hwpMedleyDragDetach({...gesture,member:false},30,100),false);
 assert.equal(ctx.hwpMedleyDragDetach({member:true,x:15,y:100},3,100),true);
 assert.ok(html.includes("onDropCapture:event=>medleyDragCapture(event,true)"));
 assert.ok(html.includes('event.key==="ArrowLeft"'));
});
test("detaching root promotes next medley song without removing presentations",()=>{
 let p=fixture(),a=get("song-a",p),b=get("song-b",p),c=get("song-c",p);
 p=ctx.hwpServiceCreateMedley(p,b.id,a.id,presentations);
 p=ctx.hwpServiceCreateMedley(p,c.id,a.id,presentations);
 p=ctx.hwpServiceRemoveFromMedley(p,a.id);
 assert.equal(get("song-a",p).medleyParentId,null);
 assert.equal(get("song-b",p).medleyParentId,null);
 assert.equal(get("song-c",p).medleyParentId,b.id);
 assert.equal(get("song-a",p).groupHeaderId,byKey(p,"praise-songs").id);
 assert.equal(ctx.hwpServiceMedleyTitle(get("song-b",p),presentations[1],p.items),"How Great Medley");
 assert.equal(p.items.filter(row=>row.presentationId).length,5);
});
test("medleys have no special border or glow and keep left indentation",()=>{
 assert.doesNotMatch(html,/Medley glow color|Medley glow intensity|hwpMedleyGlowStyle/);
 assert.doesNotMatch(css,/--hwp-medley-glow|--hwp-medley-shadow/);
 assert.match(css,/\.service-list \.hwp-medley-frame,\.all-service-scroll \.hwp-medley-frame\{[^}]*border:0!important;box-shadow:none!important/);
 assert.match(css,/\.service-list \.hwp-medley-frame \.service-row\.service-presentation\.service-medley-child\{[^}]*margin-left:22px!important;[^}]*width:calc\(100% - 22px\)!important/);
 assert.ok(css.includes(".all-service-presentation.service-medley-child > h3.all-pres-bar{margin-left:0!important;width:100%!important"));
 assert.ok(html.includes("hwpMedleyDragDetach"));
 assert.ok(css.includes(".hwp-medley-join-target"));
});

test("normal reorder before or after a medley never joins it",()=>{let p=fixture();const a=get("song-a",p),b=get("song-b",p),c=get("song-c",p);p=ctx.hwpServiceCreateMedley(p,b.id,a.id,presentations);p=ctx.hwpServiceMove(p,c.id,a.id,true);assert.equal(get("song-c",p).medleyParentId,null);assert.deepEqual(Array.from(p.items.filter(x=>x.presentationId?.startsWith("song-")),x=>x.presentationId),["song-a","song-b","song-c"]);p=ctx.hwpServiceMove(p,c.id,b.id,false);assert.deepEqual(Array.from(p.items.filter(x=>x.presentationId?.startsWith("song-")),x=>x.presentationId),["song-c","song-a","song-b"]);assert.equal(get("song-c",p).medleyParentId,null);assert.ok(html.includes("hwp-medley-join-target"));assert.ok(!html.includes("},t.id),medleyDrop(item)]"));});

test("moving a child between siblings preserves its medley; standalone moves never join it",()=>{let p=fixture(),a=get("song-a",p),b=get("song-b",p),c=get("song-c",p);p=ctx.hwpServiceCreateMedley(p,b.id,a.id,presentations);p=ctx.hwpServiceCreateMedley(p,c.id,a.id,presentations);p=ctx.hwpServiceMove(p,c.id,b.id,false);assert.deepEqual(Array.from(p.items.filter(x=>x.presentationId?.startsWith("song-")),x=>x.presentationId),["song-a","song-c","song-b"]);assert.equal(get("song-c",p).medleyParentId,a.id);p=ctx.hwpServiceRemoveFromMedley(p,c.id);assert.equal(get("song-c",p).medleyParentId,null);});


test("Presenter Sound Mixer companion shares selected mix, channel levels, master and gain",()=>{
 const start=html.indexOf("function HwpCompanionSwitch("),end=html.indexOf("function hwpVisualFrame",start);
 const faderStart=html.indexOf("function hwpMixerDbPosition("),faderEnd=html.indexOf("function HwpSoundMixer(",faderStart);
 assert.ok(start>=0&&end>start&&faderStart>=0&&faderEnd>faderStart);
 const h=(tag,props,...children)=>({tag,props,children});
 let slots=[],cursor=0;
 const hooks={useState:v=>{const i=cursor++;if(!(i in slots))slots[i]=v;return [slots[i],x=>{slots[i]=typeof x==="function"?x(slots[i]):x}]},useRef:v=>({current:v}),useEffect:()=>{},useLayoutEffect:()=>{}};
 const scope=createContext({M:{jsx:(tag,props)=>({tag,props,children:props.children})},l:hooks,F:(...args)=>args.filter(Boolean).join(" "),hwpMixerNode:h,hwpMixerCategories:["Unassigned"],hwpAccentInk:()=>"#fff"});
 runInContext(html.slice(start,end)+html.slice(faderStart,faderEnd),scope);
 let data={buses:[{id:0,name:"Main",enabled:true,level:-80,on:false,color:"#123456"},{id:1,name:"Mix 01",enabled:true,level:-40,on:true,color:"#123456"}],channels:Array.from({length:4},(_,id)=>({id,name:id?"Input "+id:"Vocal",category:"Unassigned",color:"#123456",levels:[-80,-10],on:[false,true],ag:0,dg:0}))},mix=1;
 const render=()=>{cursor=0;return scope.HwpMixerCompanion({data,setData:fn=>{data=fn(data)},mix,setMix:v=>{mix=v}})};
 function flat(n,includeInactive=false){return !n||typeof n!=="object"||(!includeInactive&&n.props?.inert)?[]:[n,...(Array.isArray(n.children)?n.children:[n.children]).flatMap(child=>flat(child,includeInactive))]}
 let view=render();
 const find=label=>flat(view).find(n=>n.props?.["aria-label"]===label);
 assert.ok(find("Vocal fader"));assert.ok(find("Input 2 fader"));assert.equal(find("Input 3 fader"),undefined);
 assert.equal(find("Open full Sound Mixer"),undefined);
 const bankPositions=()=>flat(view,true).filter(n=>n.props?.["data-bank-index"]!==undefined).map(n=>[n.props["data-bank-index"],n.props.inert]);
 assert.deepEqual(bankPositions(),[[0,false],[1,true]]);
 find("Vocal fader").props.onChange({target:{value:String(scope.hwpMixerFaderInterpolate(-5.5,0,1))}});
 find("Mute Vocal").props.onClick();
 find("Master fader").props.onClick();view=render();
 assert.equal(find("Master fader").props["aria-pressed"],true);
 find("Mix 01 Master fader").props.onChange({target:{value:String(scope.hwpMixerFaderInterpolate(0,0,1))}});
 find("Master fader").props.onClick();view=render();assert.equal(find("Master fader").props["aria-pressed"],false);
 find("Gain: Vocal").props.onClick();view=render();assert.equal(find("Gain: Vocal").props["aria-pressed"],true);
 find("Vocal A.GAIN").props.onChange({target:{value:"12"}});
 find("Vocal D.GAIN").props.onChange({target:{value:"-6"}});
 find("Close gain").props.onClick();view=render();assert.equal(find("Gain: Vocal").props["aria-pressed"],false);
 find("EQ: Vocal").props.onClick();view=render();
 assert.equal(find("EQ: Vocal").props["aria-pressed"],true);
 const eqPanel=flat(view).find(n=>n.tag===scope.HwpMixerEqPanel);
 assert.ok(eqPanel);
 const eq=scope.hwpMixerEqDefault();eq.bands[2].gain=6;
 eqPanel.props.onChange(eq);
 assert.equal(data.channels[0].eq.bands[2].gain,6);
 assert.ok(Math.abs(scope.hwpMixerEqResponse(eq,2000)-6)<.00001);
 eq.enabled=false;assert.equal(scope.hwpMixerEqResponse(eq,2000),0);
 find("Close channel popup").props.onClick();view=render();
 find("Edit Vocal").props.onClick();view=render();
 const editPanel=flat(view).find(n=>n.tag===scope.HwpMixerCompanionChannelEdit);
 assert.ok(editPanel);editPanel.props.onChange({name:"Lead Vocal"});
 assert.equal(data.channels[0].name,"Lead Vocal");
 editPanel.props.onChange({name:"Vocal"});
 find("Close channel popup").props.onClick();view=render();
 assert.ok(html.includes("channelTool('EQ',name"));
 assert.ok(!html.includes("channelTool('Edit',name"));

 const nav=flat(view).find(n=>n.tag===scope.HwpFaderPageNav);
 const navView=scope.HwpFaderPageNav(nav.props);
 flat(navView).find(n=>n.props?.["aria-label"]==="Next fader bank").props.onClick();view=render();
 assert.equal(find("Vocal fader"),undefined);assert.ok(find("Input 3 fader"));
 assert.deepEqual(bankPositions(),[[0,true],[1,false]]);
 const nav2=flat(view).find(n=>n.tag===scope.HwpFaderPageNav);
 flat(scope.HwpFaderPageNav(nav2.props)).find(n=>n.props?.["aria-label"]==="Previous fader bank").props.onClick();view=render();
 assert.deepEqual(bankPositions(),[[0,false],[1,true]]);
 find("Mixer output").props.onChange({target:{value:"0"}});
 assert.equal(data.channels[0].levels[0],-80);
 assert.equal(data.channels[0].levels[1],-5.5);
 assert.equal(data.channels[0].on[1],false);
 assert.equal(data.channels[0].ag,12);assert.equal(data.channels[0].dg,-6);
 assert.equal(data.buses[1].level,0);
 assert.equal(data.buses[0].level,-80);
 assert.equal(mix,0);
 assert.equal(scope.hwpMixerPageSize(285,91,6),3);
 assert.equal(scope.hwpMixerPageSize(284,91,6),2);
 const tabs=scope.HwpCompanionSwitch({active:"mixer",onChange:()=>{}}).props.children;
 assert.equal(tabs.length,3);assert.equal(tabs.filter(tab=>tab.props["aria-pressed"]).length,1);
 assert.equal(tabs[2].props["aria-label"],"Sound Mixer Companion");
 assert.ok(html.includes("Ni,{mixerData,setMixerData,mixerMix,setMixerMix}"));
 assert.ok(!html.includes("className:`service-num`,children:`BG`"));
 assert.ok(html.includes("width:calc(100% + 24px)"));
 assert.ok(html.includes("hwpUseFaderPages(channels.length,category,null,width)"));
 assert.ok(html.includes("scroll-snap-type:y mandatory"));
 assert.ok(html.includes("scroll-snap-stop:normal"));
 assert.ok(html.includes("touch-action:pan-y"));
 assert.ok(html.includes("el.scrollTop=drag.top-dy"));
 assert.equal(scope.hwpMixerNearestPage(0,300,4),0);
 assert.equal(scope.hwpMixerNearestPage(780,300,4),3);
 assert.equal(scope.hwpMixerNearestPage(3000,300,4),4);
 assert.ok(html.includes("hwpFaderBank(pages,channels,strip,current.name+' channel faders',false"));
});

test("Mixer EQ confirms copy, paste and reset without changing the layout",()=>{
 const start=html.indexOf("const hwpMixerEqIcon"),end=html.indexOf("function HwpMixerCompanionChannelEdit",start);
 assert.ok(start>=0&&end>start);
 const h=(tag,props,...children)=>({tag,props,children});
 let slots=[],cursor=0,timers=new Map(),timerId=0;
 const hooks={useState:v=>{const i=cursor++;if(!(i in slots))slots[i]=v;return [slots[i],x=>{slots[i]=typeof x==="function"?x(slots[i]):x}]},useRef:v=>{const i=cursor++;if(!(i in slots))slots[i]={current:v};return slots[i]},useEffect:()=>{}};
 const scope=createContext({l:hooks,hwpMixerNode:h,setTimeout:fn=>{timers.set(++timerId,fn);return timerId},clearTimeout:id=>timers.delete(id)});
 runInContext(html.slice(start,end),scope);
 let channel={name:"Vocal",eq:scope.hwpMixerEqDefault()};channel.eq.bands[0].gain=4;
 const render=()=>{cursor=0;return scope.HwpMixerEqPanel({channel,onChange:eq=>{channel={...channel,eq}}})};
 function flat(n){return !n||typeof n!=="object"?[]:[n,...(Array.isArray(n.children)?n.children:[n.children]).flatMap(flat)]}
 let view=render();
 const button=label=>flat(view).find(n=>n.tag==="button"&&n.children[0]===label);
 const status=()=>flat(view).find(n=>n.props?.role==="status");
 assert.ok(button("Paste").props.disabled);
 button("Copy").props.onClick();view=render();
 assert.ok(!button("Paste").props.disabled);assert.ok(button("Copy").props.className.includes("hwp-eq-confirmed"));assert.equal(status().children[0].children[0],"✓ EQ copied");
 button("Reset").props.onClick();view=render();
 assert.equal(channel.eq.bands[0].gain,0);assert.equal(status().children[0].children[0],"✓ EQ reset");
 button("Paste").props.onClick();view=render();
 assert.equal(channel.eq.bands[0].gain,4);assert.equal(status().children[0].children[0],"✓ EQ pasted");
 for(const fn of timers.values())fn();view=render();assert.ok(!button("Paste").props.className.includes("hwp-eq-confirmed"));
 assert.ok(html.includes('id="hwp-matte-metal-fader-v1"'));
 assert.ok(!html.includes("Yamaha QL1 · Offline demo"));
});

test("Volume faders reserve thirty percent of travel above unity and keep gain linear",()=>{
 const start=html.indexOf("function hwpMixerDbPosition("),end=html.indexOf("function HwpSoundMixer(",start);
 const h=(tag,props,...children)=>({tag,props,children});
 const scope=createContext({hwpMixerNode:h});
 runInContext(html.slice(start,end),scope);
 for(let v=-80;v<=10;v+=.5)assert.ok(Math.abs(scope.hwpMixerFaderInterpolate(scope.hwpMixerFaderInterpolate(v,0,1),1,0)-v)<1e-8);
 assert.equal(scope.hwpMixerDbPosition(10,-80,10,true),0);
 assert.equal(scope.hwpMixerDbPosition(5,-80,10,true),15);
 assert.equal(scope.hwpMixerDbPosition(0,-80,10,true),30);
 assert.equal(scope.hwpMixerDbPosition(-80,-80,10,true),100);
 assert.equal(scope.hwpMixerDbPosition(0,-10,10),50);
 let level=0;
 const tree=scope.hwpMixerCalibratedFader({min:-80,max:10,step:.5,value:0,volumeScale:true,ticks:[10,5,0,-5,-10,-20,-40,-60,-80],label:"Volume",valueText:"0 dB",onChange:v=>level=v,formatTick:String});
 function flat(n){return !n||typeof n!=="object"?[]:[n,...(Array.isArray(n.children)?n.children:[n.children]).flatMap(flat)]}
 const nodes=flat(tree),input=nodes.find(n=>n.tag==="input"),cap=nodes.find(n=>n.props?.className==="hwp-mixer-calibrated-thumb"),tick=nodes.find(n=>n.tag==="span"&&n.children[0]==="0");
 assert.equal(input.props.value,700);assert.equal(cap.props.style.top,"30%");assert.equal(tick.props.style.top,"30%");
 input.props.onChange({target:{value:"850"}});assert.equal(level,5);
 input.props.onKeyDown({key:"ArrowUp",preventDefault:()=>{}});assert.equal(level,.5);
 input.props.onKeyDown({key:"End",preventDefault:()=>{}});assert.equal(level,10);
 input.props.onDoubleClick();assert.equal(level,0);
});

test('presentation selection and on-output status are distinct and stable for repeated items',()=>{
 const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const start=source.indexOf('function hwpPresentationRowId('),end=source.indexOf('function HwpPresentationLiveBadge(',start);
 const select=Function(source.slice(start,end)+';return hwpServiceSelection')();
 const playlist={hwpScheduleId:'service-a',items:[{id:'one',presentationId:'song'},{id:'two',presentationId:'song'},{id:'three',presentationId:'other'}]};
 const state={session:{activePresentationId:'song',serviceNavId:'two'},live:{slideId:'s',presentationId:'song',hwpScheduleId:'service-a',hwpServiceItemId:'one'}};
 assert.deepEqual(select(state,playlist),{selected:'two',onOutput:'one'});
 assert.deepEqual(select({...state,live:{...state.live,slideId:null}},playlist),{selected:'two',onOutput:null});
 assert.deepEqual(select({...state,live:{...state.live,hwpScheduleId:'service-b'}},playlist),{selected:'two',onOutput:null});
 assert.deepEqual(select({...state,session:{...state.session,serviceHeader:'header'}},playlist),{selected:null,onOutput:'one'});
 assert.match(source,/HwpPresentationLiveBadge,\{live:hwpIsLive\}/);
 assert.match(source,/selection\.selected===item\.id&&`hwp-presentation-selected`/);
 const css=readFileSync(new URL('../hwp-access.css',import.meta.url),'utf8');
 assert.match(css,/\.hwp-presentation-live-slot\s*\{[\s\S]*?flex:0 0 36px/);
 assert.match(css,/\.hwp-presentation-selected[\s\S]*?outline:2px solid var\(--service-border,#e2a04a\)!important;/);
 assert.match(css,/\.hwp-presentation-selected[\s\S]*?outline-offset:-2px!important;/);
 assert.match(source,/"--service-border":e\.doc\.settings\.appearance\.serviceBorder/);
 assert.doesNotMatch(css,/\.all-service-presentation\.hwp-presentation-selected/);
 assert.match(source,/hwp-access\.css\?v=[^"\s]*selection-v2/);
});

test("pane resizers remain independent of removed medley appearance controls",()=>{assert.ok(html.includes("hwp-pane-resize-left"));assert.ok(html.includes("hwp-pane-resize-right"));});

test("recurring theme presentations surround fixed boundaries and preserve service imports",()=>{
 const base={...fixture(),hwpScheduleId:"schedule"};
 const theme={headers:[{key:"praise-songs",name:"Praise Songs"},{key:"sermon",name:"Sermon"}],presentations:[
  {key:"welcome",presentationId:"welcome",zone:"before"},
  {key:"intro",presentationId:"intro",zone:"inside"},
  {key:"offering",presentationId:"offering",zone:"inside",headerKey:"praise-songs"},
  {key:"goodbye",presentationId:"goodbye",zone:"after"}
 ]};
 const library=[...presentations,...["welcome","intro","offering","goodbye"].map(id=>({id}))];
 const updated=ctx.hwpApplyServiceThemeToPlaylist(base,theme,library);
 assert.equal(ctx.hwpServiceZone(get("welcome",updated)),"before");
 assert.equal(get("intro",updated).groupHeaderId,null);
 assert.equal(get("offering",updated).groupHeaderId,byKey(updated,"praise-songs").id);
 assert.equal(ctx.hwpServiceZone(get("goodbye",updated)),"after");
 assert.equal(get("song-a",updated).id,get("song-a",base).id);
 assert.equal(ctx.hwpApplyServiceThemeToPlaylist(updated,theme,library),updated);
 assert.equal(ctx.hwpApplyServiceThemeToPlaylist(updated,{...theme,presentations:[]},library).items.some(row=>row.hwpThemePresentationKey),false);
 assert.equal(get("welcome",ctx.hwpApplyServiceThemeToPlaylist(base,theme,library.filter(p=>p.id!=="welcome"))),undefined);
});

test("theme editor uses identical header controls for both fixed boundaries and ordinary headers",()=>{
 const section=html.slice(html.indexOf("function HwpServiceThemeSettings(){"),html.indexOf("function HwpPlaylistSettings(){"));
 assert.ok(section.includes('function boundary(marker){return headerRow('));
 assert.ok(section.includes('headerRow(row,index)'));
 assert.ok(section.includes('boundary("start")')&&section.includes('boundary("end")'));
 assert.ok(section.includes('fixed?(0,M.jsx)("span"'));
 assert.ok(!section.includes('aria-label":"Add presentation "+label'));
});
test("theme search opens the original slide preview and adds one presentation at a time",()=>{
 const browser=html.slice(html.indexOf("function HwpPresentationBrowser("),html.indexOf("var Yi="));
 const editor=html.slice(html.indexOf("function HwpServiceThemeSettings(){"),html.indexOf("function HwpPlaylistSettings(){"));
 assert.ok(browser.includes('placeholder:`Search names and slide text`'));
 assert.ok(browser.includes('if(themePicker){setSelected([p.id]);setPreview(p.id);return}'));
 assert.ok(browser.includes('onChoosePresentation(chosen.id)'));
 assert.ok(browser.includes('themePicker?`Add to service theme`:`Add to service`'));
 assert.ok(!browser.includes('Add selected presentations'));
 assert.ok(editor.includes('onChoosePresentation:id=>addPresentation(picker.zone,picker.headerKey,id)'));
 assert.ok(editor.includes('" Add presentation"'));
});
test("theme drag and drop moves headers with their entries and reassigns presentation zones",()=>{
 const theme={headers:[{key:"praise-songs"},{key:"sermon"},{key:"offering"}],presentations:[{key:"a",presentationId:"a",zone:"before",headerKey:null},{key:"b",presentationId:"b",zone:"inside",headerKey:"sermon"},{key:"c",presentationId:"c",zone:"inside",headerKey:"sermon"}]};
 const moved=ctx.hwpMoveServiceThemeItem(theme,{kind:"header",key:"offering"},{kind:"header",key:"praise-songs",after:false});
 assert.deepEqual(Array.from(moved.headers,h=>h.key),["offering","praise-songs","sermon"]);
 assert.equal(moved.presentations,theme.presentations);
 const cross=ctx.hwpMoveServiceThemeItem(moved,{kind:"presentation",key:"a"},{kind:"presentation",key:"c",zone:"inside",headerKey:"sermon",after:false});
 assert.deepEqual(Array.from(cross.presentations,p=>p.key),["b","a","c"]);
 assert.equal(cross.presentations[1].headerKey,"sermon");
 const after=ctx.hwpMoveServiceThemeItem(cross,{kind:"presentation",key:"b"},{kind:"section",zone:"after",headerKey:null});
 assert.equal(after.presentations[2].zone,"after");
 assert.equal(after.presentations[2].headerKey,null);
 const outside=ctx.hwpMoveServiceThemeItem(theme,{kind:"header",key:"sermon"},{kind:"section",zone:"before"});
 assert.equal(outside.headers.find(h=>h.key==="sermon").zone,"before");
 assert.equal(outside.presentations.find(p=>p.key==="b").zone,"before");
});

test("service themes support headers and linked presentations before and after fixed boundaries",()=>{
 let base={...fixture(),hwpScheduleId:"schedule"};
 base=ctx.hwpServiceCreateMedley(base,get("song-b",base).id,get("song-a",base).id,presentations);
 const theme={headers:[{key:"praise-songs",name:"Praise Songs",zone:"before"},{key:"sermon",name:"Sermon",zone:"after"},{key:"announcements",name:"Announcements",zone:"after"}],presentations:[{key:"welcome",presentationId:"welcome",zone:"before",headerKey:"praise-songs"},{key:"goodbye",presentationId:"goodbye",zone:"after",headerKey:"announcements"}]};
 const lib=[...presentations,{id:"welcome"},{id:"goodbye"}];
 const updated=ctx.hwpApplyServiceThemeToPlaylist(base,theme,lib);
 assert.equal(ctx.hwpServiceZone(byKey(updated,"praise-songs")),"before");
 assert.equal(ctx.hwpServiceZone(get("song-a",updated)),"before");
 assert.equal(get("song-b",updated).medleyParentId,get("song-a",updated).id);
 assert.equal(get("welcome",updated).groupHeaderId,byKey(updated,"praise-songs").id);
 assert.equal(ctx.hwpServiceZone(byKey(updated,"sermon")),"after");
 assert.equal(ctx.hwpServiceZone(get("scripture",updated)),"after");
 assert.equal(get("scripture",updated).groupHeaderId,byKey(updated,"sermon").id);
 assert.equal(ctx.hwpApplyServiceThemeToPlaylist(updated,theme,lib),updated);
 const ensured=ctx.hwpEnsureServiceHeaders(updated);
 assert.equal(ctx.hwpServiceZone(byKey(ensured,"praise-songs")),"before");
 assert.equal(ctx.hwpServiceZone(byKey(ensured,"sermon")),"after");
 const appended=ctx.hwpServiceAppendPresentation(ensured,"new-song","song");
 assert.equal(ctx.hwpServiceZone(get("new-song",appended)),"before");
 const returned=ctx.hwpMoveServiceThemeItem(theme,{kind:"header",key:"praise-songs"},{kind:"section",zone:"inside",atStart:true});
 assert.equal(returned.presentations.find(p=>p.key==="welcome").zone,"inside");
 const standalone=ctx.hwpMoveServiceThemeItem(theme,{kind:"presentation",key:"welcome"},{kind:"section",zone:"after",headerKey:null});
 assert.equal(standalone.presentations.find(p=>p.key==="welcome").headerKey,null);
 assert.equal(standalone.presentations.find(p=>p.key==="welcome").zone,"after");
});

test("service theme copy and paste preserve independent layout and presentation colors",()=>{
 const theme={headers:[{key:"praise-songs",name:"Praise Songs"},{key:"sermon",name:"Sermon"}],presentations:[{key:"r",presentationId:"p",zone:"before",headerKey:null}],boundaryStyles:{start:{bgColor:"#123456"}}};
 const doc={presentations:[{id:"p",category:"song"}],playlists:[{id:"src",hwpScheduleId:"src",hwpScheduleTemplateId:"sunday-english",items:[{id:"row",presentationId:"p",hwpThemePresentationKey:"r",serviceZone:"before",bgColor:"#123456",fontColor:"#abcdef"}]}],settings:{appearance:{serviceStyles:{song:{bg:"#999999",font:"#000000"}}}}};
 const copy=ctx.hwpCopyServiceTheme(doc,"sunday-english",theme),paste=ctx.hwpPasteServiceTheme(copy);
 assert.equal(copy.presentations[0].bgColor,"#123456");
 assert.equal(copy.presentations[0].fontColor,"#abcdef");
 assert.equal(theme.presentations[0].bgColor,undefined);
 assert.equal(paste.boundaryStyles.start.bgColor,"#123456");
 paste.headers[0].name="changed";
 assert.equal(copy.headers[0].name,"Praise Songs");
 const dest={id:"dst",hwpScheduleId:"dst",items:[{id:"old",presentationId:"p",hwpThemePresentationKey:"r",serviceZone:"before",bgColor:"#000000",fontColor:"#ffffff"}]};
 const applied=ctx.hwpApplyServiceThemeToPlaylist(dest,paste,doc.presentations),row=applied.items.find(r=>r.presentationId==="p");
 assert.equal(row.bgColor,"#123456");
 assert.equal(row.fontColor,"#abcdef");
 assert.equal(ctx.hwpApplyServiceThemeToPlaylist(applied,paste,doc.presentations),applied);
 assert.ok(html.includes('style:presentationColors(row)'));
 assert.ok(html.includes('children:`Copy Theme`'));
 assert.ok(html.includes('children:`Paste Theme`'));
});

test("HWW song headers share theme colors and schedule deletions are preserved",()=>{
 const theme=runInContext('hwpDefaultSongTheme({songHeaderStyle:{bgColor:"#123456",fontColor:"#eeeeee"}})',ctx);
 const base={id:"slots",hwpScheduleId:"schedule",items:[]};
 const first=ctx.hwpApplyServiceThemeToPlaylist(base,theme,[]);
 assert.deepEqual(Array.from(first.items.filter(r=>r.header),r=>r.header),["Praise Song 1","Praise Song 2","Praise Song 3","Tithes and Offering","Sermon","Altar Call Songs"]);
 assert.ok(first.items.filter(r=>r.hwwSongHeader).every(r=>r.bgColor==="#123456"&&r.fontColor==="#eeeeee"));
 const deleted={...first,hwwSongHeadersConfigured:true,items:first.items.filter(r=>r.themeHeaderKey!=="praise-song-2")};
 assert.equal(ctx.hwpApplyServiceThemeToPlaylist(deleted,theme,[]).items.some(r=>r.themeHeaderKey==="praise-song-2"),false);
 assert.equal(ctx.hwpEnsureServiceHeaders(first).items.some(r=>r.permanentHeaderKey==="praise-songs"),false);
});


test("center multiview hides only headers outside the service boundaries",()=>{
 const start=html.indexOf("function hwpServiceZone("),end=html.indexOf("function hwpPermanentServiceName(",start);
 const rows=new Function(html.slice(start,end)+";return hwpCenterMultiviewRows")();
 const playlist={items:[{id:"before-header",header:"Before",serviceZone:"before"},{id:"before-slide",presentationId:"a",serviceZone:"before"},{id:"inside-header",header:"Praise Song 1",serviceZone:"inside"},{id:"inside-slide",presentationId:"b",serviceZone:"inside"},{id:"after-header",header:"After",serviceZone:"after"},{id:"after-slide",presentationId:"c",serviceZone:"after"}]};
 assert.deepEqual(rows(playlist).map(row=>row.id),["before-slide","__start","inside-header","inside-slide","__end","after-slide"]);
 assert.equal(playlist.items.length,6);
 assert.ok(html.includes("hwpRenderMedleyGroups(!all?singleMedley:hwpWithTemporarySermonHeaders(pl,hwpCenterMultiviewRows(pl)"));
});

test('selecting an outside header or presentation switches to single view and returning inside restores auto',()=>{
 const start=html.indexOf('function hwpServiceZone('),end=html.indexOf('function hwpPermanentServiceName(',start);
 const view=new Function(html.slice(start,end)+';return hwpServiceSelectionView')();
 const playlist={items:[{id:'before',header:'Before',serviceZone:'before'},{id:'after',presentationId:'x',serviceZone:'after'},{id:'inside',presentationId:'y',serviceZone:'inside'}]};
 assert.equal(view(playlist,{hwpPresentationView:'all'},'before'),'single');
 assert.equal(view(playlist,{hwpPresentationView:'all'},'after'),'single');
 assert.equal(view(playlist,{hwpPresentationView:'single',serviceNavId:'after'},'inside'),'auto');
 assert.equal(view(playlist,{hwpPresentationView:'single',serviceHeader:'before'},'__start'),'auto');
});

test("cloud-published Sermon Title survives a recurring Service Theme rebuild and renders the generated bilingual cue",()=>{
 const backendSlide={id:"generated-acts-title",groupId:"server-title-group",enabled:true,
  hwpSermonTitleData:{hwpSermonTitleEn:"Faith in action",hwpSermonTitleEs:"Fe en acción"},
  objects:[
   {kind:"text",binding:"hwpSermonTitleEn",text:"Faith in action"},
   {kind:"text",binding:"hwpSermonTitleEs",text:"Fe en acción"}
  ]};
 const shared={id:"shared-title-template",name:"Sermon Title",slides:[{id:"shared-placeholder",enabled:true,objects:[
  {kind:"text",text:"Título del sermón — Español"},
  {kind:"text",text:"Sermon Title — English"},
  {kind:"text",text:"Speaker Name"}
 ]}]};
 const generated={id:"isolated-title",name:"Sermon Title",hwpSermonTitleServiceId:"dec-06-en",slides:[...shared.slides,backendSlide]};
 const theme={headers:[{key:"sermon",name:"Sermon"}],presentations:[
  {key:"recurring-title",headerKey:"sermon",presentationId:shared.id},
  {key:"announcements",headerKey:"sermon",presentationId:"unrelated-template"}
 ]};
 const cloud=JSON.parse(JSON.stringify({presentations:[shared,generated,{id:"unrelated-template"},{id:"scripture"},{id:"points"}],playlists:[
  {id:"sun-en",hwpScheduleId:"dec-06-en",hwpScheduleDay:"2026-12-06",items:[
   {id:"sermon-header",header:"Sermon",themeHeaderKey:"sermon",permanentHeaderKey:"sermon",serviceZone:"inside"},
   {id:"original-theme-title-row",groupHeaderId:"sermon-header",serviceZone:"inside",presentationId:generated.id,hwpThemePresentationKey:"recurring-title",hwpScheduleSync:"sermon-title",hwpSermonTitleSlideId:backendSlide.id},
   {id:"actual-acts",groupHeaderId:"sermon-header",presentationId:"scripture",hwpScheduleSync:"sermon"},
   {id:"actual-points",groupHeaderId:"sermon-header",presentationId:"points",hwpScheduleSync:"sermon"}
  ]}
 ]}));
 const raw=cloud.playlists[0],hydrated=ctx.hwpApplyServiceThemeToPlaylist(raw,theme,cloud.presentations);
 const row=hydrated.items.find(r=>r.id==="original-theme-title-row");
 assert.equal(row?.presentationId,generated.id,"do not regenerate the shared placeholder template over the server's isolated deck");
 assert.equal(row.hwpSermonTitleSlideId,backendSlide.id);
 assert.equal(row.hwpThemePresentationKey,"recurring-title");
 assert.equal(hydrated.items.filter(r=>r.hwpThemePresentationKey==="recurring-title").length,1);
 assert.equal(hydrated.items.some(r=>r.presentationId===shared.id),false);
 assert.ok(hydrated.items.some(r=>r.presentationId==="unrelated-template"),"regular recurrence still runs");
 assert.ok(hydrated.items.findIndex(r=>r.id===row.id)<hydrated.items.findIndex(r=>r.id==="actual-acts"));
 assert.ok(hydrated.items.findIndex(r=>r.id==="actual-acts")<hydrated.items.findIndex(r=>r.id==="actual-points"));
 assert.equal(ctx.hwpApplyServiceThemeToPlaylist(hydrated,theme,cloud.presentations),hydrated,"repeated cloud normalization is idempotent");
 assert.equal(cloud.presentations[0].slides[0].id,"shared-placeholder","leave the shared template untouched");
 const begin=html.indexOf("function hwpServiceRowPermitsSlide("),stop=html.indexOf("function hwpSermonRows(",begin);
 const getCues=new Function(html.slice(begin,stop)+"\nfunction Ce(p){return p.slides.map((slide,index)=>({slide,index}));}\nreturn hwpServiceRowCues;")();
 const [cue,...rest]=getCues(cloud.presentations.find(p=>p.id===row.presentationId),row);
 assert.deepEqual(rest,[]);
 assert.equal(cue.index,1,"generated cue keeps its actual index in the deck");
 assert.deepEqual(cue.slide.objects.map(o=>o.text),["Faith in action","Fe en acción"]);
 const wrongDeck={...generated,hwpSermonTitleServiceId:"different-day"};
 const foreign=ctx.hwpApplyServiceThemeToPlaylist(raw,theme,[shared,wrongDeck,{id:"unrelated-template"}]);
 assert.equal(foreign.items.find(r=>r.hwpThemePresentationKey==="recurring-title")?.presentationId,shared.id,"a title from another service never hijacks a recurring slot");
 const noLongerPublished={...raw,items:raw.items.map(r=>r.id!=="original-theme-title-row"?r:{...r,hwpScheduleSync:undefined,hwpSermonTitleSlideId:undefined})};
 const reset=ctx.hwpApplyServiceThemeToPlaylist(noLongerPublished,theme,cloud.presentations);
 assert.equal(reset.items.find(r=>r.hwpThemePresentationKey==="recurring-title")?.presentationId,shared.id,"normal recurrence resumes after unpublish");
 const secondSlide={...backendSlide,id:"second-speaker-title",hwpSermonTitleData:{hwpSermonTitleEn:"Mercy",hwpSermonTitleEs:"Misericordia"},objects:[{kind:"text",text:"Mercy"},{kind:"text",text:"Misericordia"}]};
 const sharedDeck={...generated,slides:[...generated.slides,secondSlide]};
 const secondRow={...row,id:"second-speaker-row",hwpThemePresentationKey:undefined,hwpSermonTitleSlideId:secondSlide.id,hwpSermonSpeakerId:"second",speakerPosition:2};
 const positioned={...raw,items:raw.items.flatMap(item=>item.id==="original-theme-title-row"?[{...item,hwpSermonSpeakerId:"first",speakerPosition:1}]:item.id==="actual-acts"?[item,secondRow]:[item])};
 const withPositions=ctx.hwpApplyServiceThemeToPlaylist(positioned,theme,[shared,sharedDeck,{id:"unrelated-template"}]);
 const titleRows=withPositions.items.filter(item=>item.hwpScheduleSync==="sermon-title");
 assert.deepEqual(Array.from(titleRows,r=>r.id),[row.id,secondRow.id]);
 assert.equal(withPositions.items.some(r=>r.presentationId===shared.id),false);
 assert.deepEqual(Array.from(titleRows,r=>getCues(sharedDeck,r)[0].slide.id),[backendSlide.id,secondSlide.id]);
 assert.equal(ctx.hwpApplyServiceThemeToPlaylist(withPositions,theme,[shared,sharedDeck,{id:"unrelated-template"}]),withPositions);
});

test("episode dividers show at the first true later speaker row and disappear when unpublishing a speaker or the service",()=>{
 const header={id:"permanent-sermon",permanentHeaderKey:"sermon",header:"Sermon",bgColor:"#ae745f",serviceZone:"inside"};
 const manage=(id,speakerPosition,hwpSermonSpeakerId,kind="sermon")=>({id,presentationId:id,groupHeaderId:header.id,speakerPosition,hwpSermonSpeakerId,hwpScheduleSync:kind,serviceZone:"inside"});
 const a=manage("speaker-1-title",1,"speaker-1","sermon-title");
 const b={...manage("speaker-2-main",2,"speaker-2"),hwpSermonMainScripture:true},bTitle=manage("speaker-2-title",2,"speaker-2","sermon-title");
 const d=manage("speaker-4-title",4,"speaker-4","sermon-title"),dPoint=manage("speaker-4-point",4,"speaker-4");
 const template={id:"original-untouched",presentationId:"original",hwpThemePresentationKey:"title",groupHeaderId:header.id};
 const normal={id:"manual-slide",groupHeaderId:header.id,speakerPosition:3,hwpSermonSpeakerId:"not-managed",presentationId:"native-manual"};
 const archived={id:"archive",hwpSchedulePublished:false,items:[header,a,b,bTitle,d,dPoint,template]};
 const active={...archived,id:"active",hwpSchedulePublished:true,items:[header,template,a,normal,b,bTitle,d,dPoint]};
 const available=new Set(active.items.map(r=>r.presentationId).filter(Boolean));
 const render=rows=>Array.from(rows,x=>x.temporarySermonDivider?x.header:x.id);
 const observed=ctx.hwpWithTemporarySermonHeaders(active,active.items,available);
 assert.deepEqual(render(observed),[header.id,template.id,a.id,normal.id,"Sermon 2",b.id,bTitle.id,"Sermon 4",d.id,dPoint.id]);
 assert.equal(observed.find(r=>r.temporarySermonDivider).bgColor,header.bgColor);
 assert.equal(observed.find(r=>r.temporarySermonDivider).presentationId,undefined,"divider can never become a presentation cue");
 assert.equal(active.items.length,8,"never changes the canonical queue");
 assert.ok(!active.items.some(r=>r.temporarySermonDivider));
 const unpublish2={...active,items:active.items.filter(r=>r.hwpSermonSpeakerId!=="speaker-2")};
 assert.deepEqual(render(ctx.hwpWithTemporarySermonHeaders(unpublish2,unpublish2.items,available)),[header.id,template.id,a.id,normal.id,"Sermon 4",d.id,dPoint.id]);
 const staleEnd=ctx.hwpWithTemporarySermonHeaders(archived,archived.items,available);
 assert.equal(staleEnd,archived.items,"old detached rows cannot emit temporary dividers after archive");
 const ended={...archived,items:[header,template]};
 assert.deepEqual(render(ctx.hwpWithTemporarySermonHeaders(ended,ended.items)),[header.id,template.id],"original Theme item stays singular");
 const sourceMissing=new Set([...available].filter(id=>id!==b.presentationId));
 assert.deepEqual(render(ctx.hwpWithTemporarySermonHeaders(active,active.items.filter(r=>r.id!==b.id),sourceMissing)).slice(4,6),["Sermon 2",bTitle.id],"first actually visible cue gets the divider");
 const component=html.slice(html.indexOf("function HwpTemporarySermonHeading("),html.indexOf("function hwpServiceSortMedleyMembers("));
 assert.doesNotMatch(component,/dispatch|onClick|onContextMenu|draggable/);
 assert.match(html,/item\.temporarySermonDivider\)return M\.jsx\(HwpTemporarySermonHeading/);
});

test("HWP service dropdown orders by exact startAt across offsets without changing active service or archived eligibility",()=>{
 const fixture=[
  {id:"manual-first",name:"Manual A"},
  {id:"fri-late",hwpScheduleId:"late",hwpScheduleDay:"2026-12-04",name:"Friday English"},
  {id:"tomorrow",hwpScheduleId:"sat",hwpScheduleDay:"2026-12-05",name:"Saturday"},
  {id:"unpublished",hwpScheduleId:"draft",hwpScheduleDay:"2026-12-04",hwpSchedulePublished:false,name:"Draft"},
  {id:"fri-early",hwpScheduleId:"early",hwpScheduleDay:"2026-12-04",name:"Friday Spanish"},
  {id:"fri-same",hwpScheduleId:"tie",hwpScheduleDay:"2026-12-04",name:"Friday Other"},
  {id:"unknown-time",hwpScheduleId:"unknown",hwpScheduleDay:"2026-12-05",name:"Untimed"},
  {id:"past",hwpScheduleId:"past",hwpScheduleDay:"2026-12-03",name:"Old"},
  {id:"manual-last",name:"Manual B"}
 ];
 const times=upcoming.hwpServiceStartTimes([
  {id:"early",startAt:"2026-12-04T10:00:00-08:00",audienceOn:true},
  {id:"late",startAt:"2026-12-04T19:15:00Z"},
  {id:"tie",startAt:"2026-12-04T13:15:00-06:00"},
  {id:"sat",startAt:"2026-12-05T09:30:00-08:00"},
  {id:"unknown",startAt:"2026-12-05T08:00:00"},
  {id:"draft",startAt:"2026-12-04T08:00:00-08:00"}
 ]);
 assert.equal(times.get("early"),Date.parse("2026-12-04T18:00:00Z"));
 assert.equal(times.get("late"),times.get("tie"));
 assert.equal(times.has("unknown"),false,"an absent time zone must not be guessed");
 const visible=upcoming.hwpVisibleServices(fixture,"2026-12-04");
 const sorted=at=>Array.from(upcoming.hwpSortServiceDropdown(visible,times,Date.parse(at)),s=>s.id);
 assert.deepEqual(sorted("2026-12-04T17:00:00Z"),["fri-early","fri-late","fri-same","tomorrow","unknown-time","manual-first","manual-last"]);
 assert.deepEqual(sorted("2026-12-04T18:30:00Z"),["fri-late","fri-same","tomorrow","unknown-time","fri-early","manual-first","manual-last"]);
 assert.equal(upcoming.hwpActiveService(fixture,"fri-early","2026-12-04"),fixture[4],"sort never resets the selected ID");
 assert.deepEqual(Array.from(upcoming.hwpSortServiceDropdown(visible,new Map()),s=>s.id).slice(0,4),["fri-late","fri-early","fri-same","tomorrow"],"stable date-only fallback");
 assert.ok(!Array.from(visible,s=>s.id).includes("past")&&!Array.from(visible,s=>s.id).includes("unpublished"));
});

test("removing a generated title never clears an already-live cue or retains extra titles in the service queue",()=>{
 const from=html.indexOf("function hwpResolveLivePresentation("),to=html.indexOf("function Oe(e)",from);
 const {resolve,hold}=new Function(html.slice(from,to)+";return {resolve:hwpResolveLivePresentation,hold:hwpHoldRemovedLiveSermonTitle}")();
 const group={id:"g",name:"Sermon Title"},original={id:"template",groupId:group.id},cue={id:"generated",groupId:group.id,hwpSermonTitleData:{hwpSermonTitleEn:"The sermon"}};
 const first={id:"deck",groups:[group],slides:[original,cue,{...cue,id:"later"}]};
 const pointer={slideId:cue.id,presentationId:first.id,hwpServiceItemId:"speaker-2",cueIndex:3,audienceOn:true};
 const retained={...first,slides:[original]},next=[retained];
 const live=hold(pointer,{presentations:[first]},next);
 assert.equal(live.presentationId,pointer.presentationId);assert.equal(live.slideId,pointer.slideId);assert.equal(live.cueIndex,pointer.cueIndex);
 assert.equal(live.hwpServiceItemId,pointer.hwpServiceItemId);assert.equal(live.audienceOn,true);
 assert.equal(resolve(next,live).slides[0],cue);
 assert.equal(resolve(next,live).slides.length,1,"do not hold later titles");
 assert.equal(next[0],retained);assert.deepEqual(retained.slides,[original]);
 assert.equal(resolve([first],pointer),first);
 assert.equal(hold(pointer,{presentations:[first]},[first]),pointer,"leave still-published live cue alone");
 const unrelated={...pointer,slideId:original.id};
 assert.equal(hold(unrelated,{presentations:[first]},[]),unrelated,"no unrelated cue injected into local output state");
 assert.equal(resolve(next,{...live,slideId:null}),retained,"normal operator clear/take still has its original behavior");
});

test("out-of-order shared title rows render inside their own speaker sections after explicit raw and combined Main Scripture",()=>{
 const header={id:"sermon",header:"Sermon",permanentHeaderKey:"sermon"};
 const base=(id,n,kind="sermon")=>({id,presentationId:id,groupHeaderId:header.id,hwpScheduleSync:kind,hwpSermonSpeakerId:"speaker-"+n,speakerPosition:n});
 const main1={...base("main-1",1),hwpSermonMainScripture:true},p1=base("point-1",1),v1=base("verse-1",1);
 const main2={id:"main-2",presentationId:"main-2",groupHeaderId:header.id,hwpAllScriptureSources:[{row:{...base("main2-a",2),hwpSermonMainScripture:true}},{row:{...base("main2-b",2),hwpSermonMainScripture:true}}]},p2=base("point-2",2);
 const main4={...base("main-4",4),hwpSermonMainScripture:true},v4=base("verse-4",4);
 const title=n=>({...base("title-"+n,n,"sermon-title"),presentationId:"shared-title",hwpSermonTitleSlideId:"cue-"+n});
 const t1=title(1),t2=title(2),t4=title(4);
 const manual={id:"manual",presentationId:"manual-note",groupHeaderId:header.id};
 const misplaced=[header,t1,main1,manual,p1,v1,main2,p2,main4,v4,t2,t4];
 const service={hwpSchedulePublished:true,items:misplaced};
 const ordered=ctx.hwpOrderPresenterSermonRows(service,misplaced);
 const ids=rows=>Array.from(rows,r=>r.id);
 assert.deepEqual(ids(ordered),[header.id,main1.id,t1.id,manual.id,p1.id,v1.id,main2.id,t2.id,p2.id,main4.id,t4.id,v4.id]);
 assert.equal(ordered[3],manual,"manual slot position is unchanged");
 assert.deepEqual(ids(service.items),ids(misplaced),"read-only projection never updates underlying workspace");
 assert.equal(ctx.hwpOrderPresenterSermonRows(service,ordered),ordered);
 const rows=ctx.hwpWithTemporarySermonHeaders(service,misplaced);
 assert.deepEqual(Array.from(rows,x=>x.temporarySermonDivider?x.header:x.id),[header.id,main1.id,t1.id,manual.id,p1.id,v1.id,"Sermon 2",main2.id,t2.id,p2.id,"Sermon 4",main4.id,t4.id,v4.id]);
 const deck={id:"shared-title",slides:[{id:"authored"},{id:"cue-1"},{id:"cue-2"},{id:"cue-4"}]};
 const begin=html.indexOf("function hwpServiceRowPermitsSlide("),end=html.indexOf("function hwpSermonRows(",begin);
 const cueRows=new Function(html.slice(begin,end)+"\nfunction Ce(p){return p.slides.map((slide,index)=>({slide,index}));}\nreturn hwpServiceRowCues;")();
 assert.deepEqual(Array.from(rows.filter(r=>r.hwpScheduleSync==="sermon-title"),r=>cueRows(deck,r).map(c=>[c.slide.id,c.index])),[[["cue-1",1]],[["cue-2",2]],[["cue-4",3]]]);
 assert.ok(html.includes("a=hwpOrderPresenterSermonRows(i,")&&html.includes("withSermonHeaders:hwpWithTemporarySermonHeaders"));
 assert.ok(readFileSync(new URL("../sync-staging/hwp-mobile-companion.mjs",import.meta.url),"utf8").includes("const rows=orderSermonRows(service,"));
});

test("ended-service retirement is one authorized selected-service deadline with no output or polling action",async()=>{
 const start=html.indexOf("const hwpSelectedRetirementInFlight="),end=html.indexOf("function hwpActiveService(",start);
 assert.ok(start>=0&&end>start);
 const source=html.slice(start,end);
 assert.doesNotMatch(source,/setInterval|clearInterval|type:\s*["'](?:trigger|clear)/);
 const at=Date.parse("2026-12-04T12:15:00-08:00");let now=at-500,broadcast={status:"stopped"},response={retirementDeferred:true},ended=0,tick=0;
 const requests=[],timers=new Map(),windowEvents=new Map(),documentEvents=new Map(),cleanups=[];
 const context=createContext({
  l:{useState:(init)=>[init(),()=>{}],useRef:value=>({current:value}),useEffect:effect=>{const done=effect();if(done)cleanups.push(done)}},
  li:()=>broadcast,ci:()=>()=>{},Date:{now:()=>now},
  hwpCloudBoot:async()=>({auth:{firebaseAuth:{currentUser:{}},workspace:async req=>{requests.push(req);return response}}}),
  window:{setTimeout:(fn,delay)=>{timers.set(++tick,{fn,delay});return tick},clearTimeout:id=>timers.delete(id),
   addEventListener:(name,fn)=>windowEvents.set(name,fn),removeEventListener:name=>windowEvents.delete(name)},
  document:{hidden:false,addEventListener:(name,fn)=>documentEvents.set(name,fn),removeEventListener:name=>documentEvents.delete(name)}
 });
 runInContext(source,context);
 const service={id:"local-row",hwpScheduleId:"authoritative-id",items:[{id:"title",hwpScheduleSync:"sermon-title"},{id:"body",hwpScheduleSync:"sermon"}]};
 assert.equal(context.hwpSelectedRetirementPlan(service,"other-selected",at),null);
 assert.equal(context.hwpSelectedRetirementPlan(service,service.id,null),null);
 assert.equal(context.hwpSelectedRetirementPlan({...service,hwpSchedulePublished:false},service.id,at),null);
 assert.equal(context.hwpSelectedRetirementPlan({...service,items:[service.items[1]]},service.id,at),null);
 const expected=context.hwpSelectedRetirementPlan(service,service.id,at);
 assert.equal(context.hwpRetirementMayRun(expected,expected,{},at-1,true),false);
 assert.equal(context.hwpRetirementMayRun(expected,expected,{audienceOn:true},at,true),false);
 assert.equal(context.hwpRetirementMayRun(expected,expected,{stageOn:true},at,true),false);
 assert.equal(context.hwpRetirementMayRun(expected,expected,{broadcasting:true},at,true),false);
 assert.equal(context.hwpRetirementMayRun(expected,expected,{},at,false),false);
 assert.equal(context.hwpRetirementMayRun(expected,expected,{},at,true),true);
 context.hwpUseSelectedServiceRetirement(service,service.id,at,{slideId:"internal-preview-only"},()=>ended++);
 assert.equal(timers.size,1);assert.equal([...timers.values()][0].delay,500);assert.equal(requests.length,0);
 now=at;broadcast={status:"live"};
 const timer=[...timers.values()][0];timers.clear();timer.fn();await new Promise(setImmediate);
 assert.equal(requests.length,0,"broadcast became active after deadline was scheduled");
 broadcast={status:"stopped"};windowEvents.get("focus")();await new Promise(setImmediate);
 assert.equal(requests.length,1);assert.deepEqual({...requests[0]},{action:"syncSermonTitle",serviceId:"authoritative-id",retireEnded:true});
 assert.equal(timers.size,0,"server deferral does not launch a polling loop");
 assert.equal(ended,0,"no output/requested cue change on server deferral");
 response={synced:true};windowEvents.get("focus")();await new Promise(setImmediate);
 assert.equal(requests.length,2);assert.equal(ended,1);
 windowEvents.get("focus")();await new Promise(setImmediate);
 assert.equal(requests.length,2,"a confirmed retirement is not sent twice");
 cleanups.forEach(fn=>fn());
 assert.equal(timers.size,0);assert.equal(windowEvents.has("focus"),false);
});

test("existing schedule read retains only trusted numeric end deadlines",()=>{
 const at=Date.parse("2026-12-04T12:15:00-08:00");
 const dates=upcoming.hwpServiceEndTimes([{id:"configured",endAt:at,audienceOn:true},{id:"stale",endAt:String(at)},{id:"unknown",endAt:null}]);
 assert.equal(dates.size,1);assert.equal(dates.get("configured"),at);
});

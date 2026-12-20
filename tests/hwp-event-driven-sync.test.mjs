import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=html.slice(html.indexOf('function HwpSharedLiveAgent('),html.indexOf('function hwpMergeScheduleWorkspace('));
function harness(service=false){
 let now=Date.now(),id=0,revision=0,cue=null,observe,signal,health,error,cleanup,command=null;
 const timers=new Map(),events=new Map(),actions=[],dispatch=[],state={doc:{},session:{},live:{}},published={hwpScheduleId:'service-1'};
 const auth={firebaseAuth:{currentUser:{uid:'fake'}},observe(fn){observe=fn;fn(auth.firebaseAuth.currentUser);return()=>{}},watchWorshipSignal(_,fn,fail,ok){signal=fn;health=ok;error=fail;return()=>{}},async workspace(x){
  actions.push(x);
  if(x.action==='live.get')return {revision,cue,source:'remote'};
  if(x.action==='live.set'){cue=x.cue;return {revision:++revision}}
  if(x.action==='worshipControlHeartbeat'||x.action==='worshipControlPoll'){const result={owner:true,command};command=null;return result}
  return {owner:true};
 }};
 const window={
  setTimeout(fn,delay){timers.set(++id,{at:now+delay,fn});return id},
  clearTimeout(id){timers.delete(id)},
  addEventListener(name,fn){events.set(name,fn)},removeEventListener(name){events.delete(name)},
  dispatchEvent(event){events.get(event.type)?.(event)}
 };
 const document={visibilityState:'visible',addEventListener(){},removeEventListener(){}};
 const output=x=>{dispatch.push(x);if(x.type==='hwp-worship-trigger')state.live={hwpScheduleId:x.serviceId,hwpServiceItemId:x.target.itemId,presentationId:x.target.presentationId,slideId:x.target.slideId,cueIndex:x.target.cueIndex}},context={
  N:()=>({dispatch:output}),l:{useEffect(fn){cleanup=fn()},useRef:current=>({current})},
  hwpCloudBoot:async()=>({auth}),hwpApplySharedLiveCue:(_s,c)=>c?.unavailable?_s:{..._s,live:c},w:()=> 'local',
  window,document,navigator:{onLine:true},console,Date:{now:()=>now},
  CustomEvent:class{constructor(type,opts){this.type=type;this.detail=opts.detail}},
  hwpWorshipReceiverId:()=> 'fake-receiver',hwpWorshipReceiverService:()=>published,
  hwpWorshipManifest:()=>[],hwpSermonManifest:()=>[],hwpSermonActive:()=>null,hwpWorshipActive:()=>null,
  hwpLookupActive:()=>null,hwpWorshipPreviewSnapshot:()=>'',hwpWorshipTarget:(_,s,t)=>t
 };
 vm.runInNewContext(source,context);
 if(service)context.HwpWorshipServiceAgent({getLatest:()=>state,serviceId:'service-1'});
 else context.HwpSharedLiveAgent({getLatest:()=>state});
 async function settle(){for(let i=0;i<18;i++)await Promise.resolve()}
 async function advance(ms){await settle();const end=now+ms;while(true){const next=Array.from(timers).filter(([,t])=>t.at<=end).sort(([,a],[,b])=>a.at-b.at)[0];if(!next)break;now=next[1].at;timers.delete(next[0]);next[1].fn();await settle()}now=end;await settle();}
 return {actions,dispatch,settle,advance,calls:(action)=>actions.filter(x=>x.action===action).length,stop:()=>cleanup(),signal:data=>signal(data),health:ok=>health(ok),error:()=>error(Error('test')),cue:value=>{cue=value;return ++revision},command:value=>{command=value},logout(){auth.firebaseAuth.currentUser=null;observe(null)}};
}
test('healthy shared slides stay idle and take changed revisions immediately',async()=>{
 const h=harness();await h.settle();h.health(true);await h.advance(60000);
 assert.equal(h.calls('live.get'),1);
 const revision=h.cue({slideId:'verse-1'});h.signal({revision});await h.settle();
 assert.equal(h.calls('live.get'),2);assert.equal(h.dispatch[0]?.cue.slideId,'verse-1');
 h.signal({revision});await h.advance(3000);assert.equal(h.calls('live.get'),2);
 h.stop();await h.advance(6000);assert.equal(h.calls('live.get'),2);
});
test('shared slides fall back after loss, recover, and stop when signed out',async()=>{
 const h=harness();await h.settle();h.health(true);
 h.error();await h.settle();const before=h.calls('live.get');
 const revision=h.cue({slideId:'fallback'});await h.advance(1500);
 assert.equal(h.calls('live.get'),before+1);assert.equal(h.dispatch[0]?.cue.slideId,'fallback');
 h.health(true);h.signal({revision});await h.advance(6000);assert.equal(h.calls('live.get'),before+1);
 h.logout();await h.advance(6000);assert.equal(h.calls('live.get'),before+1);
 h.stop();
});
test('physical receiver keeps its lease without idle command polling',async()=>{
 const h=harness(true);await h.settle();h.health(true);await h.advance(60000);
 assert.equal(h.calls('worshipControlHeartbeat'),3);assert.equal(h.calls('worshipControlPoll'),0);
 h.command({id:'test-1',scope:'song',target:{slideId:'one',presentationId:'two',itemId:'three',cueIndex:0}});
 h.signal({commandId:'test-1'});await h.settle();
 assert.equal(h.calls('worshipControlPoll'),1);assert.equal(h.dispatch[0]?.target.slideId,'one');
 assert.equal(h.calls('worshipControlAck'),1);assert.equal(h.actions.find(x=>x.action==='worshipControlAck').applied,true);
 h.health(false);await h.advance(2200);assert.ok(h.calls('worshipControlPoll')>=3);
 h.stop();
});

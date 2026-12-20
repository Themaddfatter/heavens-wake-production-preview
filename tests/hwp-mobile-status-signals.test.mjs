import test from 'node:test';
import assert from 'node:assert/strict';
import {startMobileStatusRefresh} from '../sync-staging/hwp-mobile-companion.mjs';

function harness({legacy=false,online=true}={}){
 let now=10000,serial=0,count=0,serverOnline=online,running=true,change,fail,health,stopped=false;
 const timers=new Map(),received=[];
 const setTimer=(callback,ms)=>{timers.set(++serial,{at:now+ms,callback});return serial};
 const controller=startMobileStatusRefresh({
  request:async()=>{count++;return {online:serverOnline,updatedAt:10000,serverTime:now,stageOn:count%2===0}},
  subscribe(onChange,onError,onHealth){change=onChange;fail=onError;health=onHealth;return()=>{stopped=true}},
  onStatus:status=>received.push(status),onError:()=>{},canRun:()=>running,setTimer,clearTimer:id=>timers.delete(id)
 });
 const flush=async()=>{for(let i=0;i<15;i++)await Promise.resolve()};
 async function tick(ms){await flush();const end=now+ms;while(true){const next=[...timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;now=next[1].at;timers.delete(next[0]);next[1].callback();await flush()}now=end}
 function ready(){health(true);change(legacy?{revision:'legacy'}:{revision:'initial',mobileStatusVersion:2})}
 return {controller,received,ready,tick,flush,count:()=>count,change,fail,health,stopped:()=>stopped,visible:x=>{running=x;controller.wake()},serverOnline:x=>{serverOnline=x}};
}
test('v2 healthy mobile status does not poll; revisions refresh immediately and silent lease expiry is checked',async()=>{
 const h=harness();h.ready();await h.flush();const started=h.count();
 await h.tick(89900);assert.equal(h.count(),started);
 h.change({revision:'changed-stage',mobileStatusVersion:2});await h.flush();assert.equal(h.count(),started+1);
 h.serverOnline(false);await h.tick(450);assert.equal(h.received.at(-1).online,false);
 const off=h.count();await h.tick(30000);assert.equal(h.count(),off);
 h.controller.stop();assert.equal(h.stopped(),true);
});
test('legacy signal and denied or degraded subscriptions retain short fallback',async()=>{
 const legacy=harness({legacy:true});legacy.ready();await legacy.flush();let baseline=legacy.count();
 await legacy.tick(3600);assert.equal(legacy.count(),baseline+3);legacy.controller.stop();
 const broken=harness();broken.ready();await broken.flush();broken.fail(Error('permission-denied'));await broken.flush();baseline=broken.count();
 await broken.tick(2400);assert.equal(broken.count(),baseline+2);broken.controller.stop();
});
test('hidden phone ignores signals and stops timers; resumes once visible',async()=>{
 const h=harness();h.ready();await h.flush();const started=h.count();h.visible(false);
 h.change({revision:'changed-lookup',mobileStatusVersion:2});await h.tick(120000);assert.equal(h.count(),started);
 h.visible(true);await h.flush();assert.equal(h.count(),started+1);
 h.controller.stop();
});

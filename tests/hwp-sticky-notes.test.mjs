import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeStickyBoard,applyStickyOperations,stickyBoardTransport,DEFAULT_STYLE} from '../sync-staging/hwp-sticky-notes.mjs';
const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const fixed=(id,fields={})=>({id,body:'',...DEFAULT_STYLE,x:null,y:80,...fields});
test('same Ministry Connect note schema and typography, coordinates and defaults survive reload',()=>{
 const saved={notes:[fixed('one',{body:'Plan',color:'#ffd5e6',fontColor:'#ffffff',fontSize:24,x:163,y:128})],defaultStyle:{color:'#e8dafa',fontColor:'#111827',fontSize:18}};
 assert.deepEqual(normalizeStickyBoard(saved),saved);
 assert.deepEqual(normalizeStickyBoard({notes:[{id:'safe',color:'invalid',x:NaN}]}).notes,[fixed('safe')]);
});
test('creating, moving, styling and closing notes preserves unrelated concurrent changes',()=>{
 const other=fixed('other',{body:'Ministry Connect edit'});
 const board=applyStickyOperations({notes:[fixed('n',{fontSize:28}),other]},[
  {kind:'patch',id:'n',patch:{body:'HWP edit',x:19,y:92}},
  {kind:'style',patch:{color:'#ffd5e6'}},
  {kind:'add',note:fixed('new',{color:'#ffd5e6'})}
 ]);
 assert.deepEqual(board.notes,[fixed('n',{fontSize:28,body:'HWP edit',x:19,y:92}),other,fixed('new',{color:'#ffd5e6'})]);
 assert.equal(board.defaultStyle.color,'#ffd5e6');
 assert.deepEqual(applyStickyOperations(board,[{kind:'close',ids:['n','new']},{kind:'patch',id:'n',patch:{body:'Stale edit'}}]).notes,[other]);
});
test('idempotent queued adds and bounded payload obey the existing Firestore contract',()=>{
 const full={notes:Array.from({length:99},(_,i)=>fixed(String(i)))};
 const large=fixed('large',{body:'x'.repeat(4100)});
 const next=applyStickyOperations(full,[{kind:'add',note:large},{kind:'add',note:large},{kind:'add',note:fixed('overflow')}]);
 assert.equal(next.notes.length,100);
 assert.equal(next.notes.at(-1).body.length,4000);
});
test('uses only the signed-in owner’s existing Firestore board and server timestamp',async()=>{
 const auth={app:{},currentUser:{uid:'owner'}}, db={}, ref={}, stamp={}, data={notes:[fixed('existing')]};
 let snapshot,write;
 const fs={getFirestore(app){assert.equal(app,auth.app);return db},
  doc(...path){assert.deepEqual(path,[db,'users','owner','stickyNotes','board']);return ref},
  onSnapshot(target,opts,next){assert.equal(target,ref);assert.equal(opts.includeMetadataChanges,true);snapshot=next;return ()=>{}},
  serverTimestamp:()=>stamp,runTransaction(target,action){assert.equal(target,db);return action({
   get:async key=>{assert.equal(key,ref);return {exists:()=>true,data:()=>data}},
   set(key,value,opts){write=value;assert.equal(key,ref);assert.deepEqual(opts,{merge:true})}
  })}
 };
 const transport=stickyBoardTransport(auth,'owner',fs),seen=[];
 transport.subscribe(board=>seen.push(board),()=>{throw Error('Unexpected listener error')});
 snapshot({exists:()=>false,metadata:{fromCache:true}});assert.equal(seen.length,0);
 snapshot({exists:()=>true,data:()=>data,metadata:{fromCache:false}});assert.equal(seen[0].notes.length,1);
 const result=await transport.commit([{kind:'add',note:fixed('hwp')}]);
 assert.equal(result.notes.length,2);assert.equal(write.updatedAt,stamp);
 auth.currentUser={uid:'another-member'};
 assert.throws(()=>transport.commit([]),/account changed/i);
 assert.throws(()=>transport.subscribe(()=>{},()=>{}),/account changed/i);
 snapshot({exists:()=>true,data:()=>data,metadata:{fromCache:false}});assert.equal(seen.length,1);
});
test('desktop and companion headers expose the same operator-only render without touching screens',()=>{
 const html=source('index.html'), mobile=source('sync-staging/hwp-mobile-companion.mjs');
 assert.match(html,/hwp-sticky-notes\.css\?v=[0-9]+/);
 assert.match(html,/M\.jsx\(HwpStickyHeader,\{\}\),\(0,M\.jsx\)\(HwpTeamMessages/);
 assert.match(html,/Chat:HwpTeamMessages,Sticky:HwpStickyHeader/);
 assert.match(mobile,/Sticky&&h\(Sticky,\{language\}\)/);
 assert.ok(html.indexOf("if(mode==='stage')return(0,M.jsx)(Vr")<html.indexOf('M.jsx(HwpStickyAccount.Provider'));
 const js=source('sync-staging/hwp-sticky-notes.mjs');
 for(const label of ['New sticky note','Close all sticky notes','Sticky Note Color Default','Drag to move note','Notes','onContextMenu','onTouchStart'])
  assert.ok(js.includes(label),label);
});


test('sticky sync warning leaves foreground controls clickable',()=>{
 const css=readFileSync(new URL('../hwp-sticky-notes.css',import.meta.url),'utf8');
 assert.match(css,/\.zion-sticky-sync-warning\{position:fixed;right:12px;bottom:[^}]+pointer-events:none/);
 assert.match(css,/body:has\(#root :is\(\.modal-back,\[aria-modal="true"\]\)\) \.zion-sticky-sync-warning\{visibility:hidden\}/);
});

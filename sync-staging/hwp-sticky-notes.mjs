// Ministry Connect's private sticky-note board, rendered in the HWP operator header.
export const DEFAULT_STYLE={color:'#fff2a8',fontColor:'#111827',fontSize:16};
const COLORS=[
 ['Yellow','#fff2a8'],['Pink','#ffd5e6'],['Blue','#ccecff'],['Green','#d9f8cd'],
 ['Orange','#ffe0b1'],['Purple','#e8dafa'],['Mint','#c8f2ea'],['Peach','#ffdacd'],
 ['White','#ffffff'],['Gray','#e5e7eb']
];
const SIZES=[12,14,16,18,20,24,28];
const color=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(value||'')?value:fallback;
const style=value=>({color:color(value?.color,DEFAULT_STYLE.color),fontColor:color(value?.fontColor,DEFAULT_STYLE.fontColor),
 fontSize:SIZES.includes(value?.fontSize)?value.fontSize:16});
const number=(value,fallback)=>Number.isFinite(value)?value:fallback;
const note=value=>({id:value.id,body:String(value.body??'').slice(0,4000),...style(value),
 x:number(value.x,null),y:number(value.y,80)});
export function normalizeStickyBoard(data){
 return {notes:(Array.isArray(data?.notes)?data.notes:[]).filter(n=>typeof n?.id==='string'&&n.id).slice(0,100).map(note),defaultStyle:style(data?.defaultStyle)};
}
export function applyStickyOperations(current,operations){
 const board=normalizeStickyBoard(current);
 for(const op of operations){
  if(op.kind==='add'){if(board.notes.length<100&&!board.notes.some(n=>n.id===op.note.id))board.notes.push(note(op.note))}
  if(op.kind==='patch')board.notes=board.notes.map(n=>n.id===op.id?note({...n,...op.patch,id:n.id}):n);
  if(op.kind==='close')board.notes=board.notes.filter(n=>!op.ids.includes(n.id));
  if(op.kind==='style')board.defaultStyle=style({...board.defaultStyle,...op.patch});
 }
 return board;
}
export function stickyBoardTransport(auth,uid,fs){
 const ref=fs.doc(fs.getFirestore(auth.app),'users',uid,'stickyNotes','board');
 const own=()=>auth.currentUser?.uid===uid;
 const unavailable=()=>Error('The Ministry Connect account changed.');
 return {
  subscribe(next,onError){
   if(!own())throw unavailable();
   return fs.onSnapshot(ref,{includeMetadataChanges:true},snapshot=>{
    if(!own()||(!snapshot.exists()&&snapshot.metadata.fromCache))return;
    next(normalizeStickyBoard(snapshot.exists()?snapshot.data():null));
   },error=>{if(own())onError(error)});
  },
  commit(operations){
   if(!own())throw unavailable();
   return fs.runTransaction(fs.getFirestore(auth.app),async transaction=>{
    const snapshot=await transaction.get(ref);
    if(!own())throw unavailable();
    const next=applyStickyOperations(snapshot.exists()?snapshot.data():null,operations);
    transaction.set(ref,{...next,updatedAt:fs.serverTimestamp()},{merge:true});
    return next;
   });
  }
 };
}
const PATHS={
 sticky:['M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z','M15 3v5a1 1 0 0 0 1 1h5'],
 plus:['M5 12h14','M12 5v14'],close:['m18 6-12 12','m6 6 12 12'],check:['m20 6-11 11-5-5'],
 palette:['M12 3a9 9 0 1 0 0 18h1.5a1.5 1.5 0 0 0 1.2-2.4 1.5 1.5 0 0 1 1.2-2.4H18a3 3 0 0 0 3-3 9 9 0 0 0-9-10Z','M7 12h.01M9 7.5h.01M15 7.5h.01M17 12h.01']
};
const makeId=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const key=uid=>'hwp-sticky-pending-v1:'+uid;
function read(uid){
 try{const data=JSON.parse(localStorage.getItem(key(uid))||'[]');return Array.isArray(data)?data.filter(x=>x&&typeof x.kind==='string'):[]}
 catch{return []}
}
function save(uid,items){try{if(items.length)localStorage.setItem(key(uid),JSON.stringify(items));else localStorage.removeItem(key(uid))}catch{}}
function coalesce(queue,op,min){
 const prev=queue.at(-1);
 if(queue.length>min&&prev&&op.kind===prev.kind&&
  (op.kind==='style'||(op.kind==='patch'&&op.id===prev.id)))return [...queue.slice(0,-1),{...op,patch:{...prev.patch,...op.patch}}];
 return [...queue,op];
}
export function createStickyNotes({React,portal}){
 const {createElement:h,useEffect,useRef,useState}=React;
 const icon=(name,size)=>h('svg',{viewBox:'0 0 24 24',width:size,height:size,fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},...PATHS[name].map((d,i)=>h('path',{key:i,d})));
 return function StickyNotes({uid,lang,openTransport}){
  const say=(en,es)=>lang==='es'?es:en;
  const [board,setBoard]=useState(null),[error,setError]=useState(''),[menu,setMenu]=useState(false),
    [styleFor,setStyleFor]=useState(null),[editingAll,setEditingAll]=useState(false),[attempt,setAttempt]=useState(0),
    [queued,setQueued]=useState(()=>read(uid)),[target,setTarget]=useState(()=>document.fullscreenElement||document.body);
  const transport=useRef(null),pending=useRef(queued),writing=useRef(0),life=useRef(0);
  const drag=useRef(null),hold=useRef(null),skipClick=useRef(false),trigger=useRef(null),settings=useRef(null);
  const shown=applyStickyOperations(board,queued);
  useEffect(()=>{
   let alive=true,stop;
   const epoch=++life.current;
   transport.current=null;writing.current=0;
   const fail=err=>{if(alive)setError(err?.message||String(err))};
   Promise.resolve().then(openTransport).then(value=>{
    if(!alive)return;
    transport.current=value;
    stop=value.subscribe(next=>{if(alive){setBoard(next);setError('')}},fail);
   }).catch(fail);
   return()=>{alive=false;if(life.current===epoch)life.current++;stop?.();transport.current=null;writing.current=0};
  },[openTransport,attempt]);
  useEffect(()=>{
   if(!board||!queued.length||!transport.current||writing.current)return;
   const epoch=life.current;
   const timer=setTimeout(()=>{
    if(epoch!==life.current||writing.current||!transport.current)return;
    const batch=pending.current.slice();writing.current=batch.length;
    Promise.resolve().then(()=>transport.current.commit(batch)).then(next=>{
     if(epoch!==life.current)return;
     pending.current=pending.current.slice(batch.length);save(uid,pending.current);
     writing.current=0;setBoard(next);setQueued(pending.current);setError('');
    }).catch(err=>{if(epoch===life.current){writing.current=0;setError(err?.message||String(err))}});
   },450);
   return()=>clearTimeout(timer);
  },[board,queued,uid,attempt]);
  useEffect(()=>{
   const change=()=>setTarget(document.fullscreenElement||document.body);
   const online=()=>setAttempt(value=>value+1);
   document.addEventListener('fullscreenchange',change);
   window.addEventListener('online',online);
   return()=>{document.removeEventListener('fullscreenchange',change);window.removeEventListener('online',online);clearTimeout(hold.current)};
  },[]);
  const mutate=op=>{
   if(!board)return;
   pending.current=coalesce(pending.current,op,writing.current);
   save(uid,pending.current);setQueued(pending.current);
  };
  const patch=(id,patch)=>mutate({kind:'patch',id,patch});
  const add=()=>{
   if(!board||shown.notes.length>=100)return;
   const header=trigger.current?.closest('header');
   const y=Math.max(70,(header?.getBoundingClientRect().bottom||70)+10)+(shown.notes.length%5)*26;
   mutate({kind:'add',note:{id:makeId(),body:'',...shown.defaultStyle,x:null,y}});
   setMenu(false);
  };
  function stopHold(){clearTimeout(hold.current);hold.current=null}
  const openMenu=()=>{setEditingAll(false);setStyleFor(null);setMenu(true)};
  const closeMenu=()=>{setMenu(false);trigger.current?.focus()};
  useEffect(()=>{if(menu)settings.current?.focus()},[menu]);
  const startDrag=(event,id)=>{
   if(event.target.closest('button')||(event.pointerType==='mouse'&&event.button!==0))return;
   const rect=event.currentTarget.parentElement.getBoundingClientRect();
   drag.current={id,pointer:event.pointerId,startX:event.clientX,startY:event.clientY,x:rect.left,y:rect.top,width:rect.width};
   event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const moveDrag=event=>{
   const d=drag.current;if(d?.pointer!==event.pointerId)return;
   patch(d.id,{x:Math.max(4,Math.min(d.x+event.clientX-d.startX,innerWidth-d.width-4)),
    y:Math.max(64,Math.min(d.y+event.clientY-d.startY,innerHeight-120))});
  };
  const stopDrag=event=>{if(drag.current?.pointer===event.pointerId)drag.current=null};
  const button=(label,children,action,props={})=>h('button',{type:'button',title:label,'aria-label':label,onClick:action,...props},children);
  const palette=(value,change)=>h('div',{className:'zion-sticky-palette'},
   h('div',{className:'zion-sticky-colors'},...COLORS.map(([name,hex])=>button(name,value.color===hex&&icon('check',13),()=>change({color:hex}),
    {key:hex,className:value.color===hex?'selected':'',style:{background:hex},'aria-pressed':value.color===hex}))),
   h('div',{className:'zion-sticky-options'},
    h('label',null,say('Text','Texto'),' ',h('select',{value:value.fontColor,onChange:e=>change({fontColor:e.target.value})},
     h('option',{value:'#111827'},say('Black','Negro')),h('option',{value:'#ffffff'},say('White','Blanco')))),
    h('label',null,say('Size','Tamaño'),' ',h('select',{value:value.fontSize,onChange:e=>change({fontSize:Number(e.target.value)})},
     ...SIZES.map(v=>h('option',{key:v,value:v},v+'px'))))));
  const layer=h('div',{className:'zion-sticky-layer','aria-label':say('Sticky notes','Notas adhesivas'),onKeyDown:e=>e.stopPropagation()},
   error&&h('div',{className:'zion-sticky-sync-warning',role:'alert'},say('Sticky notes could not sync.','No se pudieron sincronizar las notas.'),
    button(say('Retry','Reintentar'),say('Retry','Reintentar'),()=>setAttempt(n=>n+1))),
   ...shown.notes.map(n=>h('section',{key:n.id,className:'zion-sticky-note',style:{
    ...(n.x==null?{right:12}:{left:'clamp(4px, '+n.x+'px, calc(100vw - min(270px, 100vw - 12px) - 4px))'}),
    top:'clamp(65px, '+n.y+'px, calc(100dvh - 120px))',background:n.color,color:n.fontColor}},
    h('div',{className:'zion-sticky-grip','aria-label':say('Drag to move note','Arrastra para mover la nota'),onPointerDown:e=>startDrag(e,n.id),
      onPointerMove:moveDrag,onPointerUp:stopDrag,onPointerCancel:stopDrag,onLostPointerCapture:stopDrag},
     button(say('New note','Nueva nota'),icon('plus',18),add),
     button(say('Note appearance','Apariencia de nota'),h('span',{'aria-hidden':true},'*'),()=>setStyleFor(id=>id===n.id?null:n.id)),
     button(say('Close note','Cerrar nota'),icon('close',18),()=>{mutate({kind:'close',ids:[n.id]});setStyleFor(null)})),
    styleFor===n.id&&palette(n,change=>patch(n.id,change)),
    h('textarea',{spellCheck:true,maxLength:4000,'aria-label':say('Sticky note text','Texto de nota adhesiva'),
     placeholder:say('Write a note…','Escribe una nota…'),value:n.body,style:{color:n.fontColor,fontSize:n.fontSize+'px'},
     onChange:e=>patch(n.id,{body:e.target.value})}))),
   menu&&h('div',{className:'zion-sticky-modal-backdrop',onMouseDown:e=>{if(e.target===e.currentTarget)closeMenu()}},
    h('div',{className:'zion-sticky-settings',role:'dialog','aria-modal':true,'aria-label':say('Sticky note options','Opciones de notas'),
      ref:settings,tabIndex:-1,onKeyDown:e=>{if(e.key==='Escape'){e.preventDefault();closeMenu()}}},
     h('header',null,h('strong',null,say('Sticky Notes','Notas Adhesivas')),button(say('Close','Cerrar'),icon('close',18),closeMenu)),
     button(say('Close all sticky notes','Cerrar todas las notas adhesivas'),say('Close all sticky notes','Cerrar todas las notas adhesivas'),
      ()=>{mutate({kind:'close',ids:shown.notes.map(n=>n.id)});closeMenu()}),
     button(say('Sticky Note Color Default','Color predeterminado de notas adhesivas'),
      [icon('palette',17),say('Sticky Note Color Default','Color predeterminado de notas adhesivas')],()=>setEditingAll(v=>!v)),
     editingAll&&palette(shown.defaultStyle,change=>mutate({kind:'style',patch:change})))));
  return h(React.Fragment,null,button(say('New sticky note','Nueva nota adhesiva'),icon('sticky',19),()=>{
   if(skipClick.current){skipClick.current=false;return}add();
  },{ref:trigger,className:'iconbtn hwp-mobile-icon hwp-sticky-button',title:say('New sticky note (hold for options)','Nueva nota (mantén pulsado para opciones)'),
    'data-tip':say('New sticky note (hold for options)','Nueva nota (mantén pulsado para opciones)'),
    'aria-disabled':!board||shown.notes.length>=100,onContextMenu:e=>{e.preventDefault();openMenu()},
    onTouchStart:e=>{stopHold();skipClick.current=false;if(e.touches.length===1)hold.current=setTimeout(()=>{skipClick.current=true;openMenu()},540)},
    onTouchMove:stopHold,onTouchEnd:stopHold,onTouchCancel:stopHold,
    onKeyDown:e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();openMenu()}}}),
   target&&portal(layer,target));
 };
}

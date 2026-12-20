const css = '.hwchat-cluster{display:inline-flex;align-items:center;gap:6px;flex:0 0 auto;vertical-align:middle;min-width:0}.hwchat{display:inline-flex;flex:none;align-items:center;--hwchat-accent:#245b91;--hwchat-panel:#fff;--hwchat-field:#f3f6fa;--hwchat-ink:#172b40;--hwchat-muted:#607387;--hwchat-border:#ced9e5;--hwchat-own:#245b91;--hwchat-own-ink:#fff}.hwchat[data-app=hww]{--hwchat-accent:#7136ad;--hwchat-own:#7136ad;--hwchat-field:#f5effb;--hwchat-border:#e5deec;--hwchat-ink:#2d223b;--hwchat-muted:#71667b}.hwchat[data-app=hws]{--hwchat-accent:#287044;--hwchat-own:#287044;--hwchat-field:#edf6ef;--hwchat-border:#c9dece;--hwchat-ink:#173823;--hwchat-muted:#526d59}.hwchat[data-theme=dark]{--hwchat-panel:#242932;--hwchat-field:#313945;--hwchat-ink:#f2f5fa;--hwchat-muted:#b8c4d3;--hwchat-border:#465364;--hwchat-own:#315f91}.hwchat[data-app=hww][data-theme=dark]{--hwchat-panel:#271934;--hwchat-field:#382747;--hwchat-ink:#f5effb;--hwchat-muted:#b9a9ca;--hwchat-border:#574267;--hwchat-own:#7046a0;--hwchat-accent:#b08be6}.hwchat[data-app=hws][data-theme=dark]{--hwchat-panel:#1c3024;--hwchat-field:#294437;--hwchat-border:#43634d;--hwchat-ink:#eff8f0;--hwchat-muted:#afc8b5;--hwchat-own:#347a4d;--hwchat-accent:#a6dfac}:root[data-hwp-appearance=dark] .hwchat[data-app=hwp],:root:not([data-hwp-appearance=light]) .hwchat[data-app=hwp]{--hwchat-panel:#242932;--hwchat-field:#313945;--hwchat-ink:#f2f5fa;--hwchat-muted:#b8c4d3;--hwchat-border:#465364;--hwchat-own:#315f91;--hwchat-accent:#8ab8e8}.hwchat .hwchat-icon{position:relative;display:grid;place-items:center;width:34px;height:34px;min-width:34px;min-height:34px;padding:0!important;flex:none;background:transparent;border:1px solid transparent;color:inherit;border-radius:7px;cursor:pointer;box-sizing:border-box;line-height:1}.hwchat .hwchat-icon:hover,.hwchat .hwchat-icon:focus-visible{background:#80808022;border-color:currentColor}.hwchat .hwchat-icon svg{width:24px!important;height:24px!important;display:block}.hwchat-badge{position:absolute;right:-5px;top:-5px;min-width:17px;height:17px;padding:0 3px;box-sizing:border-box;display:flex;justify-content:center;align-items:center;border:1px solid #fff;border-radius:12px;background:#d02635;color:#fff;font:700 10px/1 system-ui;pointer-events:none}.hwchat-flash{animation:hwchat-pulse 1s ease-in-out infinite!important}@keyframes hwchat-pulse{0%,100%{background:#bd2036;color:white;border-color:#e45666;box-shadow:0 0 0 2px #e4566655}50%{background:transparent;color:#dc253c;border-color:#dc253c;box-shadow:none}}.hwchat-backdrop{position:fixed!important;inset:0!important;z-index:2147483000!important;background:#10182788;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;white-space:normal;text-align:left;line-height:1.4}.hwchat-dialog{width:min(520px,100%);height:min(620px,90dvh);display:flex;flex-direction:column;overflow:hidden;border:1px solid var(--hwchat-border);border-radius:15px;box-shadow:0 22px 70px #0007;background:var(--hwchat-panel);color:var(--hwchat-ink);font:14px/1.4 system-ui,sans-serif;box-sizing:border-box}.hwchat-dialog *{box-sizing:border-box}.hwchat-dialog .hwchat-head{flex:none;display:flex;align-items:center;gap:12px;padding:13px 16px;border-bottom:1px solid var(--hwchat-border);background:var(--hwchat-panel);color:var(--hwchat-ink);position:static;height:auto;min-height:0;max-height:none}.hwchat-head strong{display:block;font-size:16px;color:inherit}.hwchat-head small{display:block;color:var(--hwchat-muted);font-size:12px}.hwchat-dialog button{font:inherit;cursor:pointer;color:var(--hwchat-ink);background:transparent;border:1px solid var(--hwchat-border);border-radius:8px;min-height:32px;padding:5px 10px;box-shadow:none}.hwchat-head .hwchat-close{margin-left:auto;font-size:23px;padding:0 10px;line-height:1}.hwchat-scroll{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:14px;display:flex;flex-direction:column;gap:12px}.hwchat-empty{text-align:center;color:var(--hwchat-muted);margin:auto;font-size:13px}.hwchat-row{display:flex;flex-direction:column;align-items:flex-start;max-width:85%;align-self:flex-start;gap:4px}.hwchat-row.own{align-self:flex-end;align-items:flex-end}.hwchat-meta{font-size:11px;color:var(--hwchat-muted);display:flex;gap:7px;flex-wrap:wrap;align-items:center}.hwchat-meta strong{font-weight:650;color:var(--hwchat-ink)}.hwchat-bubble{border-radius:13px 13px 13px 4px;background:var(--hwchat-field);color:var(--hwchat-ink);padding:9px 12px;white-space:pre-wrap;overflow-wrap:anywhere;max-width:100%;text-align:left}.hwchat-row.own .hwchat-bubble{background:var(--hwchat-own);color:var(--hwchat-own-ink);border-radius:13px 13px 4px 13px}.hwchat-compose{flex:none;padding:12px;border-top:1px solid var(--hwchat-border);display:flex;gap:8px;align-items:flex-end;background:var(--hwchat-panel);position:relative}.hwchat-compose textarea{flex:1;min-width:0;resize:vertical;max-height:120px;min-height:40px;border:1px solid var(--hwchat-border);border-radius:12px;background:var(--hwchat-field);color:var(--hwchat-ink);font:inherit;padding:10px;outline:none}.hwchat-compose textarea:focus{border-color:var(--hwchat-accent)}.hwchat-compose .hwchat-send{background:var(--hwchat-own);color:#fff;border-color:transparent;width:40px;height:40px;display:grid;place-items:center;padding:0}.hwchat-compose button:disabled{opacity:.45;cursor:default}.hwchat-emoji{position:absolute;bottom:64px;left:12px;display:grid;grid-template-columns:repeat(5,1fr);gap:4px;padding:7px;border:1px solid var(--hwchat-border);border-radius:10px;background:var(--hwchat-panel);box-shadow:0 6px 18px #0003;z-index:2}.hwchat-emoji button{border:none;font-size:19px;padding:6px}.hwchat-error{margin:0;padding:8px 13px;color:#b42335;background:#fce8eb;font-size:12px;flex:none}.hwchat-history{align-self:center}.hwchat-dialog .hwchat-history{font-size:12px;color:var(--hwchat-muted)}.toolbar:has(.hwchat-backdrop){z-index:10060!important}.scs-preacher-five-header:has(.hwchat-backdrop){overflow:visible!important;z-index:10060!important}.scs-preacher-five-header .scs-preacher-leading:has(.hwchat){overflow:visible!important}.hwchat[data-app=hww] .hwchat-icon{color:inherit}@media(max-width:620px){.hwchat .hwchat-icon{width:32px;height:32px;min-width:32px}.hwchat-dialog{width:100%;height:min(740px,94dvh)}.hwchat-cluster{gap:3px}}';
const accountCss='.hwchat-person{width:100%;display:flex;align-items:center;justify-content:space-between;text-align:left;gap:10px;min-height:54px!important}.hwchat-person strong,.hwchat-person small{display:block}.hwchat-person small{color:var(--hwchat-muted);font-size:12px}.hwchat-person .hwchat-count{background:#d02635;color:#fff;border-radius:20px;padding:2px 8px;font-size:11px}.hwchat-directory{gap:8px}.hwchat-back{min-width:32px}.hwchat-online-dot{display:inline-block;background:#36a568;width:7px;height:7px;border-radius:50%;margin-right:5px}.hwchat-dialog .hwchat-group-note{font-size:11px;color:var(--hwchat-muted);padding:6px 14px;border-bottom:1px solid var(--hwchat-border)}';
const sessions={};
export function accountSession(app){return sessions[app]||(sessions[app]=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'_'+Math.random().toString(36).slice(2)+'_'+Math.random().toString(36).slice(2))}
export function createChatControls({jsx:h,useState,useEffect,useRef,portal}){
 const label=(lang,en,es)=>lang==='es'?es:en;
 const names={hwp:"Heaven's Wake Production",hww:"Heaven's Wake Worship",hws:"Heaven's Wake Sermon"};
 const icon=kind=>h('svg',{viewBox:'0 0 24 24',width:24,height:24,fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true,children:h('path',{d:kind==='send'?'M22 2 9 15M22 2 15 22 9 15 2 9z':'M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l2-4a8.5 8.5 0 1 1 15-4.5ZM8 11h.01M12 11h.01M16 11h.01'})});
 return function ChatControls({app,transport,theme='light',lang='en'}){
  const [directory,setDirectory]=useState(null),[unread,setUnread]=useState(0),[open,setOpen]=useState(false),[peer,setPeer]=useState(null),[rows,setRows]=useState([]),[body,setBody]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[flash,setFlash]=useState(false);
  const prevUnread=useRef(null),flashTimer=useRef(null),lastRenewed=useRef(0),syncBadge=useRef(null),scroll=useRef(null),nearBottom=useRef(true),retry=useRef(null),peerRef=useRef(null),epoch=useRef(0);
  const session=accountSession(app),title=label(lang,'Messages','Mensajes');
  const request=data=>transport.request({app,session,...data}),fail=e=>setError(String(e?.message||e||'Messaging unavailable').replace(/^Firebase:\s*/,''));
  useEffect(()=>{setDirectory(null);setRows([]);setPeer(null);peerRef.current=null;setOpen(false);setBody('');prevUnread.current=null;lastRenewed.current=0;setUnread(0);return()=>{clearTimeout(flashTimer.current);epoch.current++}},[transport,app]);
  useEffect(()=>{
   if(!transport)return;
   let alive=true,timer,inFlight=false,repeat=false;
   const includePeople=open&&!peer;
   const poll=async()=>{
    clearTimeout(timer);
    if(!alive||document.hidden)return;
    if(inFlight){repeat=true;return}
    inFlight=true;
    const renewPresence=Date.now()-lastRenewed.current>=30000;
    try{
     const next=await request({action:includePeople?'accountDirectory':'accountStatus',renewPresence});
     if(!alive)return;
     if(renewPresence)lastRenewed.current=Date.now();
     if(includePeople){setDirectory(next);setError('')}
     const count=next.unread||0;
     setUnread(count);
     if(count>(prevUnread.current??0)&&!open){clearTimeout(flashTimer.current);setFlash(true);flashTimer.current=setTimeout(()=>setFlash(false),15000)}
     prevUnread.current=count;
    }catch(e){if(alive&&includePeople)fail(e)}
    finally{inFlight=false;if(alive&&!document.hidden){timer=setTimeout(poll,repeat?0:30000);repeat=false}}
   };
   const wake=()=>{if(document.hidden)clearTimeout(timer);else void poll()};
   syncBadge.current=wake;
   document.addEventListener('visibilitychange',wake);window.addEventListener('online',wake);
   void poll();
   return()=>{alive=false;clearTimeout(timer);if(syncBadge.current===wake)syncBadge.current=null;document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',wake)};
  },[transport,app,open,peer]);
  useEffect(()=>{
   if(!open||!peer||!transport)return;
   let alive=true,timer,inFlight=false,revision,seen=new Set();
   const key={peerUid:peer.uid,peerApp:peer.app};
   const poll=async()=>{
    clearTimeout(timer);
    if(!alive||document.hidden||inFlight)return;
    inFlight=true;
    try{
     const next=await request({action:'accountMessages',...key,knownRevision:revision});
     if(!alive)return;
     const incoming=next.rows;
     if(incoming){
      setRows(incoming);
      const ids=incoming.filter(m=>!m.own&&!m.read&&!seen.has(m.id)).map(m=>m.id),through=incoming.reduce((n,m)=>Math.max(n,m.createdAt||0),0);
      if(ids.length){
       await request({action:'accountRead',...key,ids,through});
       if(!alive)return;
       seen=new Set(incoming.map(m=>m.id));syncBadge.current?.();
      }
     }
     revision=next.revision;setReady(true);setError('');
    }catch(e){if(alive)fail(e)}
    finally{inFlight=false;if(alive&&!document.hidden)timer=setTimeout(poll,3000)}
   };
   const wake=()=>{if(document.hidden)clearTimeout(timer);else void poll()};
   document.addEventListener('visibilitychange',wake);window.addEventListener('online',wake);
   void poll();return()=>{alive=false;clearTimeout(timer);document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',wake)};
  },[open,peer,transport,app]);
  useEffect(()=>{if(open&&nearBottom.current&&scroll.current)scroll.current.scrollTop=scroll.current.scrollHeight},[open,rows]);
  const back=()=>{epoch.current++;peerRef.current=null;setPeer(null);setRows([]);setBody('');setError('');setReady(false);setBusy(false);retry.current=null};
  const close=()=>{back();setOpen(false)};
  useEffect(()=>{if(!open)return;const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}};document.addEventListener('keydown',key,true);return()=>document.removeEventListener('keydown',key,true)},[open]);
  const select=p=>{epoch.current++;peerRef.current=p;setPeer(p);setRows([]);setBody('');setError('');setReady(false);setBusy(false);nearBottom.current=true;retry.current=null};
  const send=async()=>{const text=body.trim(),p=peerRef.current;if(!p||!text||busy||!ready)return;const generation=epoch.current,key={peerUid:p.uid,peerApp:p.app};setBusy(true);setError('');const nonce=retry.current?.body===text?retry.current.nonce:(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'_'+Math.random().toString(36).slice(2)+'_'+Math.random().toString(36).slice(2));retry.current={body:text,nonce};
   try{await request({action:'accountSend',...key,body:text,nonce});if(epoch.current!==generation)return;setBody(v=>v.trim()===text?'':v);retry.current=null;nearBottom.current=true;const next=await request({action:'accountMessages',...key});if(epoch.current===generation)setRows(next.rows||[])}catch(e){if(epoch.current===generation)fail(e)}finally{if(epoch.current===generation)setBusy(false)}
  };
  const person=(p,count,group=false)=>h('button',{type:'button',className:'hwchat-person',onClick:()=>select(p),children:[h('span',{children:[h('strong',{children:p.name}),h('small',{children:group?label(lang,'Everyone currently online','Todos los usuarios conectados'):[h('span',{className:'hwchat-online-dot'}),names[p.app]||p.app]})]}),count>0&&h('span',{className:'hwchat-count',children:String(count)})]},group?'all':p.uid+'-'+p.app);
  const group=peer?.uid==='all',groupName=label(lang,'All Systems','Todos los sistemas');
  const dialog=open&&h('div',{className:'hwchat-backdrop',onMouseDown:e=>{e.stopPropagation();if(e.target===e.currentTarget)close()},onClick:e=>e.stopPropagation(),onKeyDown:e=>e.stopPropagation(),children:h('section',{className:'hwchat-dialog',role:'dialog','aria-modal':true,'aria-label':title,children:[
   h('div',{className:'hwchat-head',children:[peer&&h('button',{type:'button',className:'hwchat-back',title:label(lang,'Back','Atrás'),onClick:back,children:'‹'}),h('div',{children:[h('strong',{children:peer?.name||title}),h('small',{children:peer?(group?label(lang,'All systems conversation','Conversación de todos los sistemas'):names[peer.app]):label(lang,'Online in other systems','Conectados en otros sistemas')})]}),h('button',{type:'button',className:'hwchat-close','aria-label':label(lang,'Close','Cerrar'),onClick:close,children:'×'})]}),
   !peer?h('div',{className:'hwchat-scroll hwchat-directory',children:[person({uid:'all',name:groupName},directory?.groupUnread||0,true),...(directory?.people||[]).map(p=>person(p,p.unread)),!directory?h('div',{className:'hwchat-empty',children:label(lang,'Connecting…','Conectando…')}):!directory.people.length?h('div',{className:'hwchat-empty',children:label(lang,'No other users online.','No hay otros usuarios conectados.')}):null]}):[
    group&&h('div',{className:'hwchat-group-note',children:label(lang,'Messages expire within 24 hours.','Los mensajes caducan en 24 horas.')}),h('div',{className:'hwchat-scroll',ref:scroll,role:'log','aria-live':'polite',onScroll:e=>{const t=e.currentTarget;nearBottom.current=t.scrollHeight-t.scrollTop-t.clientHeight<90},children:[!ready||!rows.length?h('div',{className:'hwchat-empty',children:!ready?label(lang,'Connecting…','Conectando…'):label(lang,'No messages yet.','Aún no hay mensajes.')}):null,...rows.map(m=>h('div',{className:'hwchat-row'+(m.own?' own':''),children:[h('div',{className:'hwchat-meta',children:[h('strong',{children:m.sender}),h('span',{children:m.senderApp?.toUpperCase()}),h('span',{children:new Date(m.createdAt).toLocaleTimeString(lang==='es'?'es-US':'en-US',{hour:'numeric',minute:'2-digit'})})]}),h('div',{className:'hwchat-bubble',children:m.body})]},m.id))]}),
    h('div',{className:'hwchat-compose',children:[h('textarea',{value:body,rows:1,maxLength:1000,placeholder:label(lang,'Write a message…','Escriba un mensaje…'),'aria-label':title,onChange:e=>setBody(e.target.value),onKeyDown:e=>{e.stopPropagation();if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();void send()}}}),h('button',{type:'button',className:'hwchat-send',title:label(lang,'Send message','Enviar mensaje'),disabled:busy||!ready||!body.trim(),onClick:send,children:icon('send')})]})
   ],error&&h('div',{className:'hwchat-error',role:'alert',children:error})]})});
  const wrap=content=>h('div',{className:'hwchat','data-app':app,'data-theme':theme,children:content});
  return h('div',{className:'hwchat-cluster',children:[h('style',{children:css+accountCss}),h('div',{className:'hwchat','data-app':app,'data-theme':theme,children:[h('button',{type:'button',className:'hwchat-icon'+(flash?' hwchat-flash':''),title,'aria-label':title+(unread?' ('+unread+' unread)':''),'aria-expanded':open,disabled:!transport,onClick:()=>{clearTimeout(flashTimer.current);setFlash(false);if(open)close();else setOpen(true)},children:[icon('messages'),unread>0&&h('span',{className:'hwchat-badge',children:unread>99?'99+':String(unread)})]}),dialog&&(portal?portal(wrap(dialog),document.fullscreenElement||document.body):dialog)]})]});
 };
}

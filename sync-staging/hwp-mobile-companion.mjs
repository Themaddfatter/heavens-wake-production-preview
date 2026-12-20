export function normalizeAppearance(prefs={}) {
 return {appearance:prefs?.appearance==='light'?'light':'dark',accent:/^#[0-9a-f]{6}$/i.test(prefs?.accent||'')?prefs.accent.toLowerCase():'#e2a04a'};
}
// Authenticated, read-only companion foundation. Never mount the desktop receiver,
// output audio or document autosave in this view.
export function isCompanionDevice(query, media) {
  const mode = new URLSearchParams(query).get('companion');
  if (mode === '0') return false;
  if (mode === '1') return true;
  return media('(pointer: coarse) and (max-width: 1366px)').matches;
}
export function visibleSchedules(doc, visibleServices) {
  return visibleServices(doc?.playlists || []).filter(s => s.hwpScheduleId && s.hwpSchedulePublished !== false);
}
// Only stop rapid reads after the server confirms it signals all mobile fields.
export function startMobileStatusRefresh({request,subscribe,onStatus,onError,canRun,setTimer=setTimeout,clearTimer=clearTimeout}){
 let alive=true,healthy=false,supported=false,busy=false,queued=false,timer,stop=()=>{},failures=0;
 async function read(){
  if(!alive||!canRun())return;
  if(busy){queued=true;return}
  busy=true;queued=false;
  let nextDelay;
  try{
   const status=await request();if(!alive)return;
   failures=0;onStatus(status);
   // A receiver may close without releasing the lease. The relative server
   // timestamps keep expiry correct even if this phone's clock is wrong.
   if(status.online&&Number.isFinite(status.updatedAt)&&status.updatedAt>0&&Number.isFinite(status.serverTime)){
    nextDelay=Math.max(250,status.updatedAt+90000-status.serverTime+150);
   }else if(status.online){
    // Older callables may not include timing metadata.
    nextDelay=45000;
   }
  }catch(error){
   if(!alive)return;failures++;onError(error);
   nextDelay=Math.min(15000,1200*2**(failures-1));
  }finally{
   busy=false;
   if(alive&&canRun()){
    if(queued){queued=false;void read()}
    else if(failures||!healthy||!supported||nextDelay!==undefined){
     timer=setTimer(read,failures?nextDelay:healthy&&supported?nextDelay:1200);
    }
   }
  }
 }
 function wake(){clearTimer(timer);if(alive&&canRun())void read()}
 try{
  if(subscribe)stop=subscribe(data=>{supported=data?.mobileStatusVersion===2;wake()},()=>{healthy=false;wake()},ok=>{if(healthy!==ok){healthy=ok;wake()}});
 }catch{healthy=false}
 wake();
 return {wake,stop(){alive=false;clearTimer(timer);stop()}};
}
export function sameMobileStatus(a,b){if(!a||!b)return false;const keys=['serviceId','online','audienceOn','stageOn','screenCapable','lookupCapable','addLookupCapable','songs','active','lookupActive','command'];return keys.every(k=>JSON.stringify(a[k]??null)===JSON.stringify(b[k]??null))}
export function sameCue(a,b) {
  return !!a && !!b && ['itemId','presentationId','slideId','cueIndex'].every(k => a[k] === b[k]);
}
export function searchSongs(presentations,query){
 const q=String(query||'').trim().toLocaleLowerCase();if(!q)return [];
 const titles=[],lyrics=[];
 for(const p of presentations||[]){if(p.category!=='song')continue;
  if(String(p.name||'').toLocaleLowerCase().includes(q))titles.push(p);
  else if(p.slides?.some(s=>s.objects?.some(o=>o.kind==='text'&&!o.hidden&&o.binding!=='copyright'&&o.binding!=='reference'&&String(o.text||'').toLocaleLowerCase().includes(q))))lyrics.push(p);
 }
 return [...titles,...lyrics].slice(0,50);
}
export function sameLookup(a,b){return !!a&&!!b&&a.kind===b.kind&&(a.kind==='service'?['itemId','presentationId','slideId','cueIndex'].every(k=>a[k]===b[k]):a.kind==='song'?['presentationId','slideId','cueIndex'].every(k=>a[k]===b[k]):['id','book','chapter','verse','translation','text'].every(k=>a[k]===b[k]))}
export function remoteCue(status,target) {
  return !!status?.online && (status.songs || []).some(p =>
    p.itemId === target.itemId && p.presentationId === target.presentationId &&
    (p.slides || []).some(s => s.slideId === target.slideId && s.cueIndex === target.cueIndex && s.enabled !== false));
}
// Keep navigation independent from the shared live output and from other clients.
export function selectAvailable(rows,id) {
 return rows.find(row=>row.id===id)||rows[0]||null;
}
export function cameraRoster(doc) {
 return (Array.isArray(doc?.cameraViews)?doc.cameraViews:[]).filter(v=>v?.id&&typeof v.name==='string'&&v.name.trim()).map(v=>({id:v.id,name:v.name.trim(),color:typeof v.color==='string'?v.color:null}));
}
export function commandFeedback(status,command,now=Date.now()) {
 if(!command||status?.serviceId!==command.serviceId)return null;
 const result=status.command;
 if(result?.id===command.id&&result.status==='applied'&&(command.scope==='addLookup'?true:command.scope==='screen'?status[command.target.role==='audience'?'audienceOn':'stageOn']===command.target.on:command.scope==='lookup'?sameLookup(status.lookupActive,command.target):sameCue(status.active,command.target)))return 'applied';
 if(result?.id===command.id&&['rejected','expired'].includes(result.status)||now>=command.expiresAt)return 'rejected';
 return null;
}
export function createMobileCompanion({h,React,boot,visibleServices,sortServices=(services=>services),startTimes=(()=>new Map()),endTimes=(()=>new Map()),useServiceRetirement=(()=>{}),orderSermonRows=((service,rows)=>rows),withSermonHeaders=((service,rows)=>rows),cues,renderCue,lookupScripture,buildLookup,Chat,Sticky,Icon,accentInk,translations,signOut,cachePreferences}) {
 const {useState,useEffect,useRef,useMemo}=React;
 const labels={
  en:{addToService:'Add to Service',addedToService:'Added to service on production computer',alreadyAdded:'In service',screens:'Output screens',audience:'Audience screen',stage:'Stage screen',screenOn:'On',screenOff:'Off',screenUnavailable:'Open the matching service on the updated production computer.',appearance:'Appearance',light:'Light',dark:'Dark',accent:'Accent color',savingAppearance:'Saving appearance…',savedAppearance:'Appearance saved',appearanceError:'Appearance applied here. Cloud save failed; retry.',presenter:'Presenter',livestream:'Livestream',mixer:'Sound Mixer',settings:'Settings',service:'Service',presentation:'Presentation',preview:'Active cue preview',lookup:'Quick lookup',slides:'Slides',song:'Song',scripture:'Scripture',search:'Search songs',reference:'Scripture reference',find:'Find',none:'No published services',choose:'Choose a presentation',connected:'Receiver connected',disconnected:'Receiver not connected',checking:'Checking receiver…',unknown:'Receiver status unavailable',notLive:'Audience off',on:'Audience on',noCue:'No active song cue reported',readOnly:'Preview only · remote action not yet supported',unavailable:'Remote connection is not available in this build. Use the production computer for live controls.',close:'Close',logout:'Sign out',loading:'Loading shared library…',refresh:'Refresh',empty:'No matches',sent:'Request sent; waiting for receiver',applied:'Receiver confirmed',rejected:'Receiver rejected or command expired',failed:'Could not send cue',language:'Language',size:'Slide size',noWorkspace:'Shared workspace is not initialized',lookupNote:'Tap a slide to send it live without adding it to the service.',pending:'Sending…',retry:'Retry',control:'Control',grid:'Grid',cameras:'Camera views',noCameras:'No camera views configured',program:'Program',previewCamera:'Preview',noVideo:'Remote video feed not connected',cameraNote:'These are saved camera views, not live feeds. Camera switching requires a connected production receiver.',mixerConnection:'Yamaha QL1 connection',mixerOffline:'Console bridge not connected',mixerNote:'Live faders, meters and CUE require the production mixer bridge. No console commands are sent from this device.',syncError:'Shared library update failed; showing last loaded data.',noService:'Select a published service'},
  es:{addToService:'Agregar al servicio',addedToService:'Agregado al servicio en la computadora de producción',alreadyAdded:'En el servicio',screens:'Pantallas de salida',audience:'Pantalla del público',stage:'Pantalla del escenario',screenOn:'Encendida',screenOff:'Apagada',screenUnavailable:'Abra el servicio correspondiente en la computadora de producción actualizada.',appearance:'Apariencia',light:'Claro',dark:'Oscuro',accent:'Color de acento',savingAppearance:'Guardando apariencia…',savedAppearance:'Apariencia guardada',appearanceError:'Apariencia aplicada aquí. No se guardó en la nube; reintente.',presenter:'Presentación',livestream:'Transmisión',mixer:'Mezclador',settings:'Ajustes',service:'Servicio',presentation:'Presentación',preview:'Vista de diapositiva activa',lookup:'Búsqueda rápida',slides:'Diapositivas',song:'Canción',scripture:'Escritura',search:'Buscar canciones',reference:'Referencia bíblica',find:'Buscar',none:'No hay servicios publicados',choose:'Elija una presentación',connected:'Receptor conectado',disconnected:'Receptor desconectado',checking:'Comprobando receptor…',unknown:'Estado del receptor no disponible',notLive:'Pantalla apagada',on:'Pantalla encendida',noCue:'No hay canción activa',readOnly:'Solo vista previa · acción remota no disponible',unavailable:'La conexión remota no está disponible en esta versión. Use la computadora de producción.',close:'Cerrar',logout:'Cerrar sesión',loading:'Cargando biblioteca…',refresh:'Actualizar',empty:'Sin resultados',sent:'Solicitud enviada; esperando receptor',applied:'Receptor confirmó',rejected:'Solicitud rechazada o vencida',failed:'No se pudo enviar',language:'Idioma',size:'Tamaño',noWorkspace:'Biblioteca compartida sin inicializar',lookupNote:'Toque una diapositiva para mostrarla en vivo sin agregarla al servicio.',pending:'Enviando…',retry:'Reintentar',control:'Control',grid:'Cuadrícula',cameras:'Vistas de cámara',noCameras:'No hay vistas de cámara configuradas',program:'Programa',previewCamera:'Vista previa',noVideo:'Fuente de video remota sin conexión',cameraNote:'Estas son vistas guardadas, no transmisiones en vivo. El cambio de cámara requiere un receptor conectado.',mixerConnection:'Conexión Yamaha QL1',mixerOffline:'Puente de consola sin conexión',mixerNote:'Los faders, medidores y CUE en vivo requieren el puente del mezclador. No se envían órdenes a la consola desde este dispositivo.',syncError:'No se pudo actualizar la biblioteca; se muestran los últimos datos.',noService:'Seleccione un servicio publicado'}
 };
 return function HwpMobileCompanion(){
  const [language,setLanguage]=useState(()=>{try{return sessionStorage.getItem('hwp-companion-language')==='es'?'es':'en'}catch{return 'en'}});
  const L=labels[language], [mode,setMode]=useState('presenter'),[settings,setSettings]=useState(false),[doc,setDoc]=useState(null),[error,setError]=useState(''),[refresh,setRefresh]=useState(0),[serviceId,setServiceId]=useState(''),[rowId,setRowId]=useState(''),[status,setStatus]=useState(null),[statusError,setStatusError]=useState(false),[kind,setKind]=useState('song'),[query,setQuery]=useState(''),[translation,setTranslation]=useState(()=>window.hwpAccountPreferences?.defaultTranslation||'KJV'),[lookup,setLookup]=useState(null),[lookupError,setLookupError]=useState(''),[lookupBusy,setLookupBusy]=useState(false),[openedSong,setOpenedSong]=useState(''),[size,setSize]=useState(170),[tab,setTab]=useState('slides'),[command,setCommand]=useState(null),[feedback,setFeedback]=useState(''),[liveTab,setLiveTab]=useState('control'),[cameraId,setCameraId]=useState(''),[syncError,setSyncError]=useState(false);
  const [appearance,setAppearance]=useState(()=>normalizeAppearance(window.hwpAccountPreferences)),[appearanceStatus,setAppearanceStatus]=useState('');
  const appearanceRef=useRef(appearance),appearanceQueue=useRef(null),appearanceBusy=useRef(false),appearanceTimer=useRef(null);
  useEffect(()=>{document.documentElement.classList.add('hwp-mobile-active');return()=>document.documentElement.classList.remove('hwp-mobile-active')},[]);
  useEffect(()=>{document.documentElement.dataset.hwpAppearance=appearance.appearance;const chrome=appearance.appearance==='light'?'#ffffff':'#202328';document.documentElement.style.setProperty('--hwp-native-chrome',chrome);document.querySelector('meta[name="theme-color"]')?.setAttribute('content',chrome);try{localStorage.setItem('hwp-appearance',appearance.appearance)}catch{}},[appearance.appearance]);
  useEffect(()=>()=>clearTimeout(appearanceTimer.current),[]);
  async function saveAppearance(){
   if(appearanceBusy.current||!appearanceQueue.current)return;
   appearanceBusy.current=true;setAppearanceStatus('savingAppearance');
   const next=appearanceQueue.current;
   try{
    const system=await boot();
    const result=await system.auth.workspace({action:'preferences.appearance',preferences:next});
    if(!result?.preferences)throw Error('Missing preference confirmation');
    if(appearanceQueue.current===next){appearanceQueue.current=null;cachePreferences?.(result.preferences);setAppearanceStatus('savedAppearance')}
   }catch{setAppearanceStatus('appearanceError')}
   finally{appearanceBusy.current=false;if(appearanceQueue.current&&appearanceQueue.current!==next)void saveAppearance()}
  }
  function changeAppearance(patch){
   const next=normalizeAppearance({...appearanceRef.current,...patch});appearanceRef.current=next;setAppearance(next);appearanceQueue.current=next;
   cachePreferences?.({...window.hwpAccountPreferences,...next});
   setAppearanceStatus('savingAppearance');clearTimeout(appearanceTimer.current);appearanceTimer.current=setTimeout(saveAppearance,250);
  }
  const [selectedTile,setSelectedTile]=useState('');const [tap,setTap]=useState(null);const tapSequence=useRef(0),tapTimer=useRef(null);useEffect(()=>()=>clearTimeout(tapTimer.current),[]);
  const request=useRef(null),lock=useRef(false),lookupVersion=useRef(0),generation=useRef(0),revision=useRef(null),hasWorkspace=useRef(false);
  useEffect(()=>{
   let alive=true,timer,signalTimer,working=false,system,stopSignal=()=>{},watching=false,signalAvailable=false,signalRevision=-1;
   function refreshSignaledWorkspace(){
    clearTimeout(signalTimer);
    if(!alive||signalRevision<=(revision.current??-1))return;
    if(working){signalTimer=setTimeout(refreshSignaledWorkspace,250);return}
    clearTimeout(timer);void pollLibrary();
   }
   async function pollLibrary(){
    if(!alive||working)return;working=true;
    try{
     system=system||await boot();
     if(!alive)return;
     request.current=data=>system.auth.workspace(data);
     if(!watching&&typeof system.auth.watchWorkspaceSignal==='function'){
      watching=true;
      stopSignal=system.auth.watchWorkspaceSignal(next=>{signalAvailable=true;if(Number.isSafeInteger(next)&&next>=0){signalRevision=Math.max(signalRevision,next);refreshSignaledWorkspace()}},()=>{signalAvailable=false},ok=>{signalAvailable=ok});
     }
     const result=await system.createController().inspect();
     if(!alive)return;
     if(!result.workspace){if(!hasWorkspace.current){setError('noWorkspace');setDoc(null);revision.current=null}else setSyncError(true);return}
     if(!hasWorkspace.current||revision.current!==result.revision){revision.current=result.revision;hasWorkspace.current=true;setDoc(result.workspace)}
     setError('');setSyncError(false);
    }catch(e){if(alive){if(!hasWorkspace.current)setError(e?.message||String(e));else setSyncError(true)}}
    finally{working=false;if(alive){clearTimeout(timer);timer=setTimeout(pollLibrary,document.hidden||signalAvailable?60000:2000)}}
   }
   void pollLibrary();
   return()=>{alive=false;clearTimeout(timer);clearTimeout(signalTimer);stopSignal()};
  },[refresh]);
  const [schedule,setSchedule]=useState(()=>({times:new Map(),ends:new Map(),now:Date.now()}));
 const availableServices=visibleSchedules(doc,visibleServices),service=selectAvailable(availableServices,serviceId),services=sortServices(availableServices,schedule.times,schedule.now);
  const rows=orderSermonRows(service,(service?.items||[]).filter(r=>r.header||doc?.presentations?.some(p=>p.id===r.presentationId)));
  const presentations=rows.filter(r=>!r.header),row=selectAvailable(presentations,rowId);
  const p=doc?.presentations?.find(p=>p.id===row?.presentationId);
  const slideCues=p?cues(p,row,language):[];
  const sid=service?.hwpScheduleId||'';
  useServiceRetirement(service,serviceId,status?.serviceId===sid&&!statusError?schedule.ends.get(sid):null,status?.serviceId===sid?status:null,()=>setRefresh(value=>value+1));
  const scheduleList=availableServices.map(service=>service.id).join("|");
  useEffect(()=>{
   if(!doc||!request.current||!scheduleList)return;
   let alive=true,timer,busy=false,queued=false,stopSignal=()=>{};
   const visible=()=>alive&&!document.hidden&&navigator.onLine!==false;
   async function discover(){
    if(!visible())return;
    if(busy){queued=true;return}
    busy=true;
    try{
     const result=await request.current({action:'worshipControlMobileServices'});
     if(!alive)return;
     setSchedule({times:startTimes(result.services),ends:endTimes(result.services),now:Date.now()});
     if(!serviceId){
      const capable=(result.services||[]).filter(s=>s.online&&s.lookupCapable),best=capable.find(s=>s.audienceOn)||capable[0],match=availableServices.find(s=>s.hwpScheduleId===best?.id);
      if(match)setServiceId(old=>old||match.id);
     }
    }catch{}finally{
     busy=false;
     if(visible()){if(queued){queued=false;void discover()}else timer=setTimeout(discover,serviceId?90000:5000)}
    }
   }
   function wake(){clearTimeout(timer);if(visible())void discover()}
   // Availability changes wake the service chooser immediately. Keep a
   // bounded retry for old servers, receiver expiry, and restricted accounts.
   boot().then(({auth})=>{if(alive&&auth.watchWorshipRefreshSignal)stopSignal=auth.watchWorshipRefreshSignal('services',wake,()=>{})}).catch(()=>{});
   document.addEventListener('visibilitychange',wake);window.addEventListener('online',wake);window.addEventListener('offline',wake);
   wake();return()=>{alive=false;clearTimeout(timer);stopSignal();document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',wake);window.removeEventListener('offline',wake)};
  },[!!doc,scheduleList,serviceId]);
  useEffect(()=>{generation.current++;setStatus(null);setStatusError(false);setFeedback('');setCommand(null);lock.current=false;if(!sid)return;
   let alive=true,stopSubscription=()=>{};
   const refresher=startMobileStatusRefresh({
    canRun:()=>!document.hidden&&navigator.onLine!==false,
    async request(){try{return await request.current({action:'worshipControlMobileStatus',serviceId:sid})}catch(error){if(error?.code!=='functions/invalid-argument')throw error;return request.current({action:'worshipControlStatus',serviceId:sid})}},
    subscribe(change,fail,health){
     boot().then(({auth})=>{if(alive&&auth.watchWorshipRefreshSignal)stopSubscription=auth.watchWorshipRefreshSignal('live-'+sid,change,fail,health)}).catch(error=>{if(alive)fail(error)});
     return()=>stopSubscription();
    },
    onStatus(result){setStatus(old=>{const next={...result,serviceId:sid};return sameMobileStatus(old,next)?old:next});setStatusError(false)},
    onError(){setStatusError(true)}
   });
   const wake=()=>refresher.wake();
   document.addEventListener('visibilitychange',wake);window.addEventListener('online',wake);window.addEventListener('offline',wake);
   return()=>{alive=false;refresher.stop();document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',wake);window.removeEventListener('offline',wake)};
  },[sid]);
  useEffect(()=>{if(!command||command.serviceId!==sid)return;const feedback=commandFeedback(status,command);
   if(feedback){setFeedback(feedback==='applied'&&command.scope==='addLookup'?'addedToService':feedback);if(feedback==='applied'&&command.scope==='addLookup')setRefresh(v=>v+1);setCommand(null);lock.current=false}
  },[command,status,sid]);
  useEffect(()=>{if(!command)return;const timer=setTimeout(()=>{setFeedback('rejected');setCommand(null);lock.current=false},Math.max(0,command.expiresAt-Date.now()+100));return()=>clearTimeout(timer)},[command]);
  const currentSid=useRef(sid);currentSid.current=sid;
  async function take(cue){
   const target={itemId:row.id,presentationId:p.id,slideId:cue.slide.id,cueIndex:cue.index};
   setSelectedTile('service:'+row.id+':'+cue.index);const touch=++tapSequence.current;setTap({rowId:row.id,index:cue.index,sequence:touch});clearTimeout(tapTimer.current);tapTimer.current=setTimeout(()=>setTap(null),420);
   if(lock.current||cue.slide.enabled===false)return;
   if(!remoteCue(status,target)){await takeLookup({kind:'service',...target},row.id+':'+cue.index,true);return}
   const attempt=generation.current;lock.current=true;setFeedback('pending');
   try{const result=await request.current({action:'worshipControlSelect',serviceId:sid,target});
     if(currentSid.current!==sid||generation.current!==attempt)return;
     if(!result.commandId||!Number.isFinite(result.expiresAt))throw Error('Invalid command response');
     setCommand({id:result.commandId,expiresAt:result.expiresAt,target,serviceId:sid});setFeedback('sent')
   }catch(e){if(currentSid.current===sid&&generation.current===attempt){setFeedback('failed');lock.current=false}}
  }
  async function takeLookup(target,key,fromService=false){
   if(!fromService)setSelectedTile('lookup:'+key);const touch=++tapSequence.current;setTap({rowId:key,index:0,sequence:touch});clearTimeout(tapTimer.current);tapTimer.current=setTimeout(()=>setTap(null),420);
   if(lock.current)return;if(!sid||!request.current){setFeedback('screenUnavailable');return}
   const attempt=generation.current;lock.current=true;setFeedback('pending');
   try{const result=await request.current({action:'worshipControlLookup',serviceId:sid,target});
    if(currentSid.current!==sid||generation.current!==attempt)return;
    if(!result.commandId||!Number.isFinite(result.expiresAt))throw Error('Invalid lookup command response');
    setCommand({id:result.commandId,expiresAt:result.expiresAt,target,serviceId:sid,scope:'lookup'});setFeedback('sent')
   }catch(error){if(currentSid.current===sid&&generation.current===attempt){setFeedback(error?.message||'failed');lock.current=false}}
  }
  async function addToService(target){
   if(lock.current)return;if(!sid||!request.current){setFeedback('screenUnavailable');return}
   const attempt=generation.current;lock.current=true;setFeedback('pending');
   try{const result=await request.current({action:'worshipControlAddLookup',serviceId:sid,target});
    if(currentSid.current!==sid||generation.current!==attempt)return;
    if(!result.commandId||!Number.isFinite(result.expiresAt))throw Error('Invalid add command response');
    setCommand({id:result.commandId,expiresAt:result.expiresAt,target,serviceId:sid,scope:'addLookup'});setFeedback('sent');
   }catch(error){if(currentSid.current===sid&&generation.current===attempt){setFeedback(error?.message||'failed');lock.current=false}}
  }
  async function toggleScreen(role,on){
   if(lock.current||!sid||status?.serviceId!==sid||!status.online||!status.screenCapable)return;
   const attempt=generation.current;lock.current=true;setFeedback('pending');
   const target={role,on};
   try{
    const result=await request.current({action:'worshipControlScreen',serviceId:sid,target});
    if(currentSid.current!==sid||generation.current!==attempt)return;
    if(!result.commandId||!Number.isFinite(result.expiresAt))throw Error('Invalid screen command response');
    setCommand({id:result.commandId,expiresAt:result.expiresAt,target,serviceId:sid,scope:'screen'});setFeedback('sent');
   }catch{if(currentSid.current===sid&&generation.current===attempt){setFeedback('failed');lock.current=false}}
  }
  useEffect(()=>{
   const version=++lookupVersion.current;setLookup(null);setLookupError('');setLookupBusy(false);
   // Never fetch an entire chapter while a verse reference is still being typed.
   if(kind!=='scripture'||!doc||!/:\s*\d+\s*(?:[-–]\s*\d+)?\s*$/.test(query.trim()))return;
   setLookupBusy(true);
   const timer=setTimeout(async()=>{try{const result=await lookupScripture(query,translation,doc.settings);if(version===lookupVersion.current){setLookup(result?{...result,id:crypto.randomUUID()}:null);if(!result?.verses?.length)setLookupError('empty')}}catch(e){if(version===lookupVersion.current)setLookupError(e?.message||String(e))}finally{if(version===lookupVersion.current)setLookupBusy(false)}},350);
   return()=>{clearTimeout(timer);lookupVersion.current++};
  },[kind,query,translation,!!doc]);
  const search=query.trim().toLowerCase();
  const found=kind==='song'?searchSongs(doc?.presentations,search):[];
  const active=status?.serviceId===sid&&status.online?status.active:null;
  const liveLookup=status?.serviceId===sid&&status.online?status.lookupActive:null;
  const lookupIdentity=JSON.stringify(liveLookup);const activeP=useMemo(()=>liveLookup&&doc?buildLookup(doc,liveLookup,service):doc?.presentations?.find(p=>p.id===active?.presentationId),[doc,lookupIdentity,active?.presentationId,service?.id]);
  const activeCue=activeP&&cues(activeP,null,language).find(c=>liveLookup?.kind==='scripture'?c.index===0:liveLookup?.kind==='song'||liveLookup?.kind==='service'?c.index===liveLookup.cueIndex&&c.slide.id===liveLookup.slideId:c.index===active?.cueIndex&&c.slide.id===active?.slideId);
  const accent=appearance.accent;
  const btn=(text,onClick,props={})=>h('button',{type:'button',onClick,...props},text);
  const icon=(name,title,onClick,props={})=>btn(h(Icon,{name,size:23}),onClick,{className:'hwp-mobile-icon',title,'aria-label':title,...props});
  const modeIcons={presenter:'audience',livestream:'video',mixer:'audio'};
  function selectRow(id){setRowId(id);setTab('slides')}
  function selectService(id){if(id===sid||id===service?.id)return;generation.current++;setServiceId(id);setRowId('');setSelectedTile('');setTab('slides')}
  const picker=h('select',{'aria-label':L.presentation,value:row?.id||'',onChange:e=>selectRow(e.target.value)},...(presentations.length?presentations.map(r=>h('option',{key:r.id,value:r.id},doc.presentations.find(p=>p.id===r.presentationId)?.name||r.id)):[h('option',{value:''},L.choose)]));
  const serviceList=h('aside',{className:'hwp-mobile-setlist'},h('h2',null,L.presentation),...withSermonHeaders(service,rows,new Set((doc?.presentations||[]).map(p=>p.id))).map(r=>r.header?h('div',{key:r.id,className:'hwp-mobile-section',...(r.temporarySermonDivider?{role:'heading','aria-level':3}:{}),style:{background:r.bgColor||undefined,color:r.fontColor||undefined}},r.header):btn(doc.presentations.find(p=>p.id===r.presentationId)?.name||r.id,()=>selectRow(r.id),{key:r.id,className:'hwp-mobile-row'+(row?.id===r.id?' selected':''),'aria-pressed':row?.id===r.id})));
  const preview=h('section',{className:'hwp-mobile-preview'},h('div',{className:'hwp-mobile-caption'},h('strong',null,L.preview),h('span',null,activeP?.name||'')),h('div',{className:'hwp-mobile-artboard'},activeCue?renderCue(doc,activeP,activeCue):h('span',null,L.noCue)));
  const slideGrid=h('section',{className:'hwp-mobile-slides'},h('div',{className:'hwp-mobile-caption'},h('strong',null,p?.name||L.choose),h('label',null,L.size,' ',h('input',{type:'range',min:120,max:260,step:10,value:size,onChange:e=>setSize(Number(e.target.value))}))),h('div',{className:'hwp-mobile-slide-grid',style:{'--hwp-mobile-tile':size+'px'}},...slideCues.map(c=>{const target={itemId:row.id,presentationId:p.id,slideId:c.slide.id,cueIndex:c.index},live=sameCue(active,target)||sameLookup(liveLookup,{kind:'service',...target}),enabled=status?.serviceId===sid&&(remoteCue(status,target)||status.online&&status.lookupCapable&&c.slide.enabled!==false),color=(doc.labels||[]).find(l=>String(l.name).toLowerCase()===String(c.group.name).toLowerCase())?.color||c.group.color;return btn(h('span',{className:'hwp-mobile-slide-content'},h('span',{className:'hwp-mobile-artboard'},renderCue(doc,p,c),live&&h('span',{className:'live-tag hwp-mobile-live-tag'},'LIVE'),tap?.rowId===row.id&&tap.index===c.index&&h('span',{key:tap.sequence,className:'hwp-mobile-tap-flash','aria-hidden':true})),h('span',{className:'hwp-mobile-slide-label',style:color?{background:color,color:accentInk(color)}:undefined},c.group.name)),()=>take(c),{key:c.index,className:'hwp-mobile-slide'+(live?' live':'')+(selectedTile==='service:'+row.id+':'+c.index?' selected':''),'aria-disabled':!enabled||!!command||feedback==='pending','aria-label':c.group.name+(enabled?'':': '+L.readOnly),title:enabled?c.group.name:L.readOnly})})),p&&slideCues.length>0&&!status?.lookupCapable&&!slideCues.some(c=>remoteCue(status,{itemId:row.id,presentationId:p.id,slideId:c.slide.id,cueIndex:c.index}))&&h('p',{className:'hwp-mobile-note'},L.readOnly));
  function lookupTile(p,c,target,key){
   const live=sameLookup(liveLookup,target),enabled=status?.serviceId===sid&&status.online&&status.lookupCapable&&c.slide.enabled!==false;
   const color=(doc.labels||[]).find(l=>String(l.name).toLowerCase()===String(c.group.name).toLowerCase())?.color||c.group.color;
   const label=target.kind==='scripture'?target.book+' '+target.chapter+':'+target.verse+' · '+target.translation:c.group.name;
   return btn(h('span',{className:'hwp-mobile-slide-content'},h('span',{className:'hwp-mobile-artboard'},renderCue(doc,p,c),live&&h('span',{className:'live-tag hwp-mobile-live-tag'},'LIVE'),tap?.rowId===key&&h('span',{key:tap.sequence,className:'hwp-mobile-tap-flash','aria-hidden':true})),h('span',{className:'hwp-mobile-slide-label',style:color?{background:color,color:accentInk(color)}:undefined},label)),()=>{if(c.slide.enabled!==false)takeLookup(target,key)},{key,className:'hwp-mobile-slide'+(live?' live':'')+(selectedTile==='lookup:'+key?' selected':''),'aria-disabled':!enabled||!!command||feedback==='pending','aria-label':label,title:label});
  }
  const scriptureTiles=useMemo(()=>lookup&&doc?lookup.verses.flatMap(v=>{const target={kind:'scripture',id:lookup.id+'_'+v.n,book:lookup.book,chapter:lookup.chapter,verse:v.n,translation,text:v.text},p=buildLookup(doc,target,service);return p?cues(p,null,language).map(c=>({p,c,target})):[]}):[],[lookup,doc,translation,service?.id,language]);
  const lookupGrid=tiles=>h('div',{className:'hwp-mobile-slide-grid',style:{'--hwp-mobile-tile':size+'px'}},...tiles);
  const quick=h('section',{className:'hwp-mobile-lookup'},h('h2',null,L.lookup),h('div',{className:'hwp-mobile-tabs'},...['song','scripture'].map(k=>btn(L[k],()=>{setKind(k);setQuery('');setOpenedSong('')},{key:k,'aria-pressed':kind===k}))),h('p',{className:'hwp-mobile-note'},L.lookupNote),h('form',{onSubmit:e=>e.preventDefault()},h('input',{value:query,onChange:e=>{setQuery(e.target.value);setOpenedSong('')},placeholder:kind==='song'?L.search:L.reference,'aria-label':kind==='song'?L.search:L.reference}),kind==='scripture'&&h('div',{className:'hwp-mobile-tabs'},h('select',{value:translation,onChange:e=>setTranslation(e.target.value),'aria-label':'Bible translation'},...translations.map(t=>h('option',{key:t,value:t},t))),lookupBusy&&h('span',{role:'status','aria-live':'polite'},language==='es'?'Buscando…':'Searching…'))),kind==='song'&&search&&(!found.length?h('p',null,L.empty):found.map(p=>h('div',{key:p.id,className:'hwp-mobile-song-result'},btn(p.name,()=>setOpenedSong(openedSong===p.id?'':p.id),{'aria-expanded':openedSong===p.id}),openedSong===p.id&&h('div',{className:'hwp-mobile-lookup-result-body'},btn(rows.some(r=>r.presentationId===p.id)?L.alreadyAdded:L.addToService,()=>addToService({kind:'song',presentationId:p.id}),{className:'hwp-mobile-add-lookup','aria-disabled':!status?.addLookupCapable||!!command}),lookupGrid(cues(p,null,language).map(c=>lookupTile(p,c,{kind:'song',presentationId:p.id,slideId:c.slide.id,cueIndex:c.index},p.id+':'+c.index))))))),lookupError&&h('p',{role:'status'},L[lookupError]||lookupError),lookup&&lookup.verses.length>0&&btn(L.addToService,()=>addToService({kind:'scripture',id:lookup.id,book:lookup.book,chapter:lookup.chapter,translation,verses:lookup.verses.map(v=>({n:v.n,text:v.text}))}),{className:'hwp-mobile-add-lookup','aria-disabled':!status?.addLookupCapable||!!command}),lookup&&lookupGrid(scriptureTiles.map(({p,c,target})=>lookupTile(p,c,target,target.id))),(!status?.lookupCapable||!status.online)&&h('p',{className:'hwp-mobile-note'},L.screenUnavailable));
  const cameras=cameraRoster(doc),camera=selectAvailable(cameras,cameraId);
  const monitor=(title)=>h('section',{className:'hwp-mobile-monitor'},h('strong',null,title),h('div',{className:'hwp-mobile-artboard hwp-mobile-offline-video'},h(Icon,{name:'video',size:26}),h('span',null,L.noVideo)));
  const cameraCard=c=>btn(h('span',{className:'hwp-mobile-camera-name'},h('span',{className:'hwp-mobile-camera-dot',style:{background:c.color||'var(--dim)'}}),c.name),()=>setCameraId(c.id),{key:c.id,'aria-pressed':camera?.id===c.id});
  const liveWorkspace=h('section',{className:'hwp-mobile-remote-workspace'},h('div',{className:'hwp-mobile-workspace-head'},h('h2',null,L.livestream),h('div',{className:'hwp-mobile-tabs'},...['control','grid'].map(k=>btn(L[k],()=>setLiveTab(k),{key:k,'aria-pressed':liveTab===k})))),h('p',{className:'hwp-mobile-note'},L.cameraNote),
    liveTab==='control'&&h('div',{className:'hwp-mobile-monitors'},monitor(L.program),monitor(L.previewCamera+(camera?' · '+camera.name:''))),
    h('h3',null,L.cameras),cameras.length?h('div',{className:liveTab==='grid'?'hwp-mobile-camera-grid':'hwp-mobile-camera-list'},...cameras.map(c=>liveTab==='grid'?h('div',{key:c.id,className:'hwp-mobile-camera-card'},monitor(c.name),cameraCard(c)):cameraCard(c))):h('p',{className:'hwp-mobile-note'},L.noCameras));
  const mixerWorkspace=h('section',{className:'hwp-mobile-remote-workspace'},h('h2',null,L.mixer),h('div',{className:'hwp-mobile-connection'},h(Icon,{name:'audio',size:28}),h('div',null,h('strong',null,L.mixerConnection),h('p',{role:'status'},L.mixerOffline))),h('p',{className:'hwp-mobile-note'},L.mixerNote));
  return h('main',{className:'hwp-mobile-companion',lang:language,style:{'--amber':accent,'--hwp-accent-ink':accentInk(accent)}},h('header',{className:'hwp-mobile-header'},h('img',{src:'./hw-header-logo.webp',width:750,height:177,alt:"Heaven's Wake Production"}),h('div',{className:'hwp-mobile-modes'},...Object.keys(modeIcons).map(k=>icon(modeIcons[k],L[k],()=>setMode(k),{key:k,'aria-pressed':mode===k}))),h('div',{className:'hwp-mobile-head-end'},Sticky&&h(Sticky,{language}),h(Chat,{}),icon('gear',L.settings,()=>setSettings(!settings),{'aria-expanded':settings}))),settings&&h('section',{className:'hwp-mobile-settings'},h('strong',null,L.settings),h('div',{className:'hwp-mobile-appearance'},h('strong',null,L.appearance),h('div',{className:'hwp-mobile-theme-options',role:'group','aria-label':L.appearance},...['light','dark'].map(theme=>btn(L[theme],()=>changeAppearance({appearance:theme}),{key:theme,'aria-pressed':appearance.appearance===theme}))),h('label',{className:'hwp-mobile-accent-field'},h('span',null,L.accent),h('input',{type:'color',value:accent,'aria-label':L.accent,onChange:e=>changeAppearance({accent:e.target.value})}),h('span',{className:'hwp-mobile-accent-hex'},accent.toUpperCase())),appearanceStatus&&h('div',{className:'hwp-mobile-appearance-status',role:'status'},L[appearanceStatus],appearanceStatus==='appearanceError'&&btn(L.retry,saveAppearance))),h('div',{className:'hwp-mobile-appearance hwp-mobile-screen-settings'},h('strong',null,L.screens),btn(language==='es'?'Configurar pantallas':'Configure Screens',()=>{const url=new URL(location.href);url.searchParams.set('companion','0');url.searchParams.set('settings','screens');location.assign(url.href)}),...['audience','stage'].map(role=>{const ready=status?.serviceId===sid&&status.online&&status.screenCapable,on=status?.[role==='audience'?'audienceOn':'stageOn']===true;return h('div',{key:role,className:'hwp-mobile-screen-row'},h('span',null,L[role]),h('div',{className:'hwp-mobile-theme-options'},...([true,false].map(value=>btn(L[value?'screenOn':'screenOff'],()=>toggleScreen(role,value),{key:String(value),'aria-pressed':ready&&on===value,'aria-disabled':!ready||!!command||feedback==='pending'})))))}),(!status?.online||!status?.screenCapable)&&h('p',{className:'hwp-mobile-note'},L.screenUnavailable),feedback&&h('p',{role:'status',className:'hwp-mobile-note'},L[feedback]||feedback)),h('label',null,L.language,h('select',{value:language,onChange:e=>{setLanguage(e.target.value);try{sessionStorage.setItem('hwp-companion-language',e.target.value)}catch{}}},h('option',{value:'en'},'English'),h('option',{value:'es'},'Español'))),h('nav',{className:'hwp-legal-links hwp-legal-links--settings','aria-label':language==='es'?'Privacidad y soporte':'Privacy and support'},h('a',{href:'./privacy.html'+(language==='es'?'#es':''),target:'_blank',rel:'noopener noreferrer'},language==='es'?'Política de privacidad':'Privacy Policy'),h('a',{href:'./support.html'+(language==='es'?'#es':''),target:'_blank',rel:'noopener noreferrer'},language==='es'?'Soporte':'Support')),btn(L.refresh,()=>setRefresh(v=>v+1)),btn(L.logout,signOut),btn(L.close,()=>setSettings(false))),syncError&&h('p',{className:'hwp-mobile-sync-warning',role:'status'},L.syncError),mode==='livestream'?liveWorkspace:mode==='mixer'?mixerWorkspace:h('div',{className:'hwp-mobile-presenter'},h('div',{className:'hwp-mobile-service'},h('label',null,L.service,h('select',{value:service?.id||'',onChange:e=>selectService(e.target.value)},...(services.length?services.map(s=>h('option',{key:s.id,value:s.id},s.name)):[h('option',{value:''},L.none)]))),h('div',{className:'hwp-mobile-status',role:'status'},!sid?L.noService:statusError?L.unknown:status?.serviceId!==sid?L.checking:status.online?L.connected+' · '+(status.audienceOn?L.on:L.notLive):L.disconnected)),h('div',{className:'hwp-mobile-feedback',role:'status'},feedback?L[feedback]||feedback:''),error?h('section',{className:'hwp-mobile-unavailable'},h('p',{role:'alert'},L[error]||error),btn(L.retry,()=>setRefresh(v=>v+1))):!doc?h('p',{className:'hwp-mobile-note'},L.loading):h('div',{className:'hwp-mobile-body'},serviceList,h('div',{className:'hwp-mobile-main'},h('div',{className:'hwp-mobile-phone-picker'},picker),preview,h('div',{className:'hwp-mobile-phone-tabs hwp-mobile-tabs'},...['slides','lookup'].map(k=>btn(L[k],()=>setTab(k),{key:k,'aria-pressed':tab===k}))),h('div',{className:'hwp-mobile-content','data-tab':tab},slideGrid,quick)))));
 };
}

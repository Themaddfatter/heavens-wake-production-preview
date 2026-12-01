// Shared editable PowerPoint import. No external network calls or executable slide content.
const MAX=24*1024*1024, NS='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const children=(n,k)=>Array.from(n?.children||[]).filter(x=>!k||x.localName===k);
const child=(n,k)=>children(n,k)[0];
const desc=(n,k)=>Array.from(n?.getElementsByTagNameNS('*',k)||[]);
const num=(n,k,d=0)=>{const v=n?.getAttribute(k);return v!==null&&v!==undefined&&Number.isFinite(+v)?+v:d};
const attr=(n,k,d='')=>n?.getAttribute(k)||d;
const resolve=(base,target)=>{const a=target.startsWith('/')?[]:base.split('/').slice(0,-1);for(const p of target.split('/')){if(p==='..')a.pop();else if(p&&p!=='.')a.push(p)}return a.join('/')};
const relPath=p=>p.replace(/([^/]+)$/,'_rels/$1.rels');
const utf=new TextDecoder();
async function zip(file){
 if(!/\.pptx$/i.test(file.name))throw Error('Choose a .pptx file. Convert legacy .ppt files to .pptx in PowerPoint first.');
 if(file.size>MAX)throw Error('PowerPoint file exceeds 24 MB.');
 const bytes=new Uint8Array(await file.arrayBuffer()),v=new DataView(bytes.buffer);let e=bytes.length-22;
 for(;e>=Math.max(0,bytes.length-65557);e--)if(v.getUint32(e,true)===0x06054b50)break;
 if(e<Math.max(0,bytes.length-65557)||v.getUint32(e,true)!==0x06054b50)throw Error('Invalid PowerPoint ZIP.');
 let p=v.getUint32(e+16,true),count=v.getUint16(e+10,true),total=0;const entries=new Map();
 if(count>10000)throw Error('Too many PowerPoint package entries.');
 for(let i=0;i<count;i++){
  if(v.getUint32(p,true)!==0x02014b50)throw Error('Invalid PowerPoint directory.');
  const method=v.getUint16(p+10,true),flags=v.getUint16(p+8,true),size=v.getUint32(p+20,true),expanded=v.getUint32(p+24,true),n=v.getUint16(p+28,true),extra=v.getUint16(p+30,true),comment=v.getUint16(p+32,true),offset=v.getUint32(p+42,true),name=utf.decode(bytes.subarray(p+46,p+46+n));
  if(flags&1||expanded>MAX||(total+=expanded)>120*1024*1024)throw Error('Encrypted or oversized PowerPoint package.');
  entries.set(name,{method,size,expanded,offset});p+=46+n+extra+comment;
 }
 const cache=new Map();
 return async name=>{if(cache.has(name))return cache.get(name);const item=entries.get(name);if(!item)return null;
  const {method,size,expanded,offset}=item;if(v.getUint32(offset,true)!==0x04034b50)throw Error('Invalid PowerPoint file entry.');
  const start=offset+30+v.getUint16(offset+26,true)+v.getUint16(offset+28,true);if(start+size>bytes.length)throw Error('Truncated PowerPoint file.');
  let out=bytes.slice(start,start+size);
  if(method===8){const reader=new Blob([out]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let chunks=[],n=0;try{while(true){const q=await reader.read();if(q.done)break;n+=q.value.length;if(n>expanded||n>MAX)throw Error('Invalid compressed entry.');chunks.push(q.value)}}finally{await reader.cancel().catch(()=>{})}out=new Uint8Array(n);let at=0;for(const c of chunks){out.set(c,at);at+=c.length}}
  else if(method!==0)throw Error('Unsupported PowerPoint compression.');
  if(out.length!==expanded)throw Error('Invalid PowerPoint entry size.');cache.set(name,out);return out;
 };
}
function xml(bytes){if(!bytes)return null;const d=new DOMParser().parseFromString(utf.decode(bytes),'application/xml');if(d.querySelector('parsererror')||d.doctype)throw Error('Invalid PowerPoint XML.');return d.documentElement}
function dataUrl(blob){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(blob)})}
function styleColor(n,theme,fallback){if(!n)return fallback;const a=children(n)[0];if(!a)return fallback;let value=a.localName==='srgbClr'?attr(a,'val'):a.localName==='sysClr'?attr(a,'lastClr'):a.localName==='schemeClr'?theme.colors[attr(a,'val')]:'';return /^[0-9a-f]{6}$/i.test(value||'')?'#'+value:fallback}
function themeOf(root){const scheme=desc(root,'clrScheme')[0],colors={};for(const c of children(scheme)){let a=children(c)[0],v=attr(a,'val')||attr(a,'lastClr');if(/^[0-9a-f]{6}$/i.test(v))colors[c.localName]=v}for(const [a,b] of Object.entries({bg1:'lt1',bg2:'lt2',tx1:'dk1',tx2:'dk2'}))colors[a]=colors[b];return {colors,major:attr(child(desc(root,'majorFont')[0],'latin'),'typeface','Arial'),minor:attr(child(desc(root,'minorFont')[0],'latin'),'typeface','Arial')}}
function shapeStyle(p,theme,k,base={}){
 if(!p)return base;let font=attr(child(p,'latin'),'typeface');if(font.startsWith('+mj'))font=theme.major;if(font.startsWith('+mn'))font=theme.minor;
 const o={...base};if(font)o.fontFamily=font;if(p.hasAttribute('sz'))o.fontSize=num(p,'sz')*k/100;
 if(p.hasAttribute('b'))o.fontWeight=attr(p,'b')==='1'?700:400;if(p.hasAttribute('i'))o.italic=attr(p,'i')==='1';if(p.hasAttribute('u'))o.underline=attr(p,'u')!=='none';if(p.hasAttribute('strike'))o.strikethrough=attr(p,'strike')!=='noStrike';
 const color=styleColor(child(p,'solidFill'),theme,null);if(color)o.color=color;return o;
}
export async function readEditablePowerPoint(file){
 const read=await zip(file),get=async p=>xml(await read(p)),rels=async p=>new Map(children(await get(relPath(p)),'Relationship').filter(x=>attr(x,'TargetMode')!=='External').map(x=>[attr(x,'Id'),{path:resolve(p,attr(x,'Target')),type:attr(x,'Type').split('/').pop()}]));
 const path='ppt/presentation.xml',root=await get(path),links=await rels(path),size=child(root,'sldSz'),sw=num(size,'cx'),sh=num(size,'cy');
 if(!sw||!sh)throw Error('PowerPoint slide dimensions are missing.');
 const scale=Math.min(1920/sw,1080/sh),width=Math.round(sw*scale),height=Math.round(sh*scale),slides=[],media=[],warnings=new Set(),mediaMap=new Map();
 const order=children(child(root,'sldIdLst'),'sldId');if(!order.length||order.length>200)throw Error('Import 1–200 PowerPoint slides at a time.');
 async function imageAsset(p){if(mediaMap.has(p))return mediaMap.get(p);const ext=p.split('.').pop().toLowerCase(),mime=({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',bmp:'image/bmp'})[ext];if(!mime){warnings.add('Unsupported image format: '+ext);return null}const data=await read(p);if(!data){warnings.add('Missing embedded image: '+p.split('/').pop());return null}const key='asset-'+media.length;media.push({key,name:p.split('/').pop(),data:await dataUrl(new Blob([data],{type:mime}))});mediaMap.set(p,key);return key}
 async function fillAsset(fill,links){const b=desc(fill,'blip')[0],rel=links.get(b?.getAttributeNS(NS,'embed'));return rel?imageAsset(rel.path):null}
 async function gradientBackground(fill,theme){const stops=children(child(fill,'gsLst'),'gs').map(n=>({pos:Math.max(0,Math.min(1,num(n,'pos')/100000)),color:styleColor(n,theme,null)})).filter(s=>s.color).sort((a,b)=>a.pos-b.pos);if(stops.length<2)return null;const lin=child(fill,'lin');if(!lin)return null;const angle=num(lin,'ang')/60000*Math.PI/180,key='gradient:'+JSON.stringify([stops,angle]);if(mediaMap.has(key))return mediaMap.get(key);const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const c=canvas.getContext('2d'),dx=Math.cos(angle),dy=Math.sin(angle),distance=(Math.abs(dx)*width+Math.abs(dy)*height)/2,grad=c.createLinearGradient(width/2-dx*distance,height/2-dy*distance,width/2+dx*distance,height/2+dy*distance);for(const stop of stops)grad.addColorStop(stop.pos,stop.color);c.fillStyle=grad;c.fillRect(0,0,width,height);const id='asset-'+media.length;media.push({key:id,name:'Gradient Background.png',data:canvas.toDataURL('image/png')});mediaMap.set(key,id);return id}
 async function solidBackground(color){const key='solid:'+color;if(mediaMap.has(key))return mediaMap.get(key);const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const c=canvas.getContext('2d');c.fillStyle=color;c.fillRect(0,0,width,height);const id='asset-'+media.length;media.push({key:id,name:'Background.png',data:canvas.toDataURL('image/png')});mediaMap.set(key,id);return id}
 for(const id of order){
  const slidePath=links.get(id.getAttributeNS(NS,'id'))?.path,slide=await get(slidePath);if(!slide)throw Error('Slide relationship is missing.');
  const sr=await rels(slidePath),layoutPath=[...sr.values()].find(x=>x.type==='slideLayout')?.path,layout=layoutPath?await get(layoutPath):null,lr=layoutPath?await rels(layoutPath):new Map(),masterPath=[...lr.values()].find(x=>x.type==='slideMaster')?.path,master=masterPath?await get(masterPath):null,mr=masterPath?await rels(masterPath):new Map(),themePath=[...mr.values()].find(x=>x.type==='theme')?.path,theme=themeOf(themePath?await get(themePath):null);
  const cSld=child(slide,'cSld'),tree=child(cSld,'spTree'),layoutTree=child(child(layout,'cSld'),'spTree'),masterTree=child(child(master,'cSld'),'spTree'),objects=[];
  const placeholder=n=>desc(n,'ph')[0],phMatch=(tree,ph)=>children(tree,'sp').find(n=>{const q=placeholder(n);return q&&(attr(q,'idx','0')===attr(ph,'idx','0')||attr(q,'type','body')===attr(ph,'type','body'))});
  let bg=null,photoBackground=false;for(const [source,rs] of [[slide,sr],[layout,lr],[master,mr]]){const b=child(child(source,'cSld'),'bg');if(!b)continue;const p=child(b,'bgPr');bg=await fillAsset(child(p,'blipFill'),rs);photoBackground=!!bg;if(!bg){const color=styleColor(child(p,'solidFill'),theme,null);if(color)bg=await solidBackground(color);else {bg=await gradientBackground(child(p,'gradFill'),theme);if(!bg)warnings.add('Some theme or gradient backgrounds need review.')}}break}if(!bg)bg=await solidBackground('#'+(theme.colors.bg1||'FFFFFF'));
  function geometry(x){const off=child(x,'off'),ext=child(x,'ext');if(!off||!ext)return null;return {x:num(off,'x')*scale,y:num(off,'y')*scale,width:num(ext,'cx')*scale,height:num(ext,'cy')*scale,rotation:num(x,'rot')/60000}}
  for(const [source,rs,inherited] of [[masterTree,mr,true],[layoutTree,lr,true],[tree,sr,false]])for(const n of children(source)){
   if(['nvGrpSpPr','grpSpPr'].includes(n.localName))continue;
   if(inherited&&placeholder(n))continue;
   if(!['sp','pic'].includes(n.localName)){warnings.add('Unsupported object: '+n.localName);continue}
   const ph=placeholder(n),lp=ph?phMatch(layoutTree,ph):null,mp=ph?phMatch(masterTree,ph):null,props=child(n,'spPr'),lprops=child(lp,'spPr'),mprops=child(mp,'spPr'),g=geometry(child(props,'xfrm')||child(lprops,'xfrm')||child(mprops,'xfrm'));
   if(!g||g.width<=0||g.height<=0){warnings.add('Some objects have unsupported geometry.');continue}
   const name=attr(desc(n,'cNvPr')[0],'name',n.localName==='pic'?'Photo':'Text');
   if(n.localName==='pic'){const key=await fillAsset(child(n,'blipFill'),rs);if(key)objects.push({...g,name,kind:'media',asset:key,fit:'stretch'});if(desc(n,'srcRect').some(x=>['l','t','r','b'].some(k=>num(x,k))))warnings.add('Some image crops need review.');continue}
   const body=child(n,'txBody'),bodyPr=child(body,'bodyPr'),paras=children(body,'p'),runs=[];let base={fontFamily:theme.minor,fontSize:Math.max(12,24*scale*12700),fontWeight:400,color:'#'+(theme.colors.tx1||'000000'),align:'left',valign:'top',lineHeight:1.15,letterSpacing:0,marginTop:num(bodyPr,'tIns',45720)*scale,marginBottom:num(bodyPr,'bIns',45720)*scale,marginLeft:num(bodyPr,'lIns',91440)*scale,marginRight:num(bodyPr,'rIns',91440)*scale};
   const anchor=attr(bodyPr,'anchor');if(anchor==='ctr')base.valign='middle';if(anchor==='b')base.valign='bottom';
   const masterStyle=desc(master,'txStyles')[0],masterList=child(masterStyle,attr(ph,'type')==='title'||attr(ph,'type')==='ctrTitle'?'titleStyle':ph?'bodyStyle':'otherStyle'),layoutList=child(child(lp,'txBody'),'lstStyle');
   for(let pi=0;pi<paras.length;pi++){const p=paras[pi],pp=child(p,'pPr'),lvl=Math.min(8,num(pp,'lvl')),tag='lvl'+(lvl+1)+'pPr',defaults=child(child(masterList,tag),'defRPr'),localDefaults=child(child(layoutList,tag),'defRPr'),inheritedP=child(child(child(lp,'txBody'),'p'),'pPr');let st=shapeStyle(defaults,theme,scale*12700,base);st=shapeStyle(localDefaults,theme,scale*12700,st);st=shapeStyle(child(inheritedP,'defRPr'),theme,scale*12700,st);st=shapeStyle(child(pp,'defRPr'),theme,scale*12700,st);
    const align=attr(pp,'algn')||attr(inheritedP,'algn');if(pi===0){base={...st,align:({ctr:'center',r:'right',just:'justify',l:'left'})[align]||base.align}}
    if(pi)runs.push({text:'\n',...base});for(const r of children(p)){if(r.localName==='br')runs.push({text:'\n',...st});else if(['r','fld'].includes(r.localName)){const text=child(r,'t')?.textContent||'';if(text)runs.push({text,...shapeStyle(child(r,'rPr'),theme,scale*12700,st)})}}
   }
   const text=runs.map(r=>r.text).join(''),color=styleColor(child(props,'solidFill'),theme,null),preset=attr(child(props,'prstGeom'),'prst','rect');
   if(text)objects.push({...g,kind:'text',name,text,runs,textStyle:base,fillColor:color});
   else if(color)objects.push({...g,kind:preset==='ellipse'?'ellipse':'rect',name,fillColor:color});
   if(!['rect','ellipse','roundRect'].includes(preset))warnings.add('Some complex shapes need review.');
  }
  const photoOnly=(photoBackground&&objects.length===0)||(objects.length===1&&objects[0].kind==='media'&&objects[0].width>=width*.95&&objects[0].height>=height*.95);
  slides.push({background:bg,objects,photoOnly});
 }
 const deck={name:file.name.replace(/\.pptx$/i,''),width,height,slides,media,warnings:[...warnings]};if(JSON.stringify(deck).length>18*1024*1024)throw Error('Converted presentation exceeds 18 MB. Split the file before importing.');return deck;
}

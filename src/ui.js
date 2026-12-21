/* PDFCHAR v2.3 — capa de interfaz.
   Añade cinta de opciones, menú de clic derecho, atajos y transiciones SIN modificar el motor de edición
   (index.html). Solo usa las funciones y variables que el motor ya expone. */
(()=>{
const Q=s=>document.querySelector(s),QQ=s=>[...document.querySelectorAll(s)];
const html=document.documentElement,body=document.body,app=Q('#app');
const mobile=matchMedia('(max-width:899px)'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
const ic=(n,c='ic')=>`<svg class="${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const store={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const isTyping=()=>/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||'');

/* ============ cambios sin guardar: lo decide el historial del motor ============ */
const dirty=()=>hdirty();
const tick=()=>{};
addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue=''}});

/* ============ estado visual según haya documento ============ */
function syncDoc(){
  const has=app.classList.contains('has');
  body.classList.toggle('has-doc',has);body.classList.toggle('nodoc',!has);
  Q('#dtName').textContent=(typeof fname==='string'&&fname?fname:'documento')+'.pdf';
}
new MutationObserver(syncDoc).observe(app,{attributes:true,attributeFilter:['class']});
new MutationObserver(syncDoc).observe(Q('#pg'),{childList:true,characterData:true,subtree:true});
syncDoc();

/* ============ pestañas: indicador deslizante y teclado ============ */
const tabs=Q('#tabs'),ind=Q('#tabInd');
function moveInd(instant){
  const b=tabs.querySelector('[aria-selected=true]');if(!b)return;
  if(instant)ind.style.transition='none';
  ind.style.setProperty('--x',b.offsetLeft+'px');ind.style.setProperty('--w',b.offsetWidth+'px');
  if(instant){ind.offsetWidth;ind.style.transition=''}
  const l=b.offsetLeft-12,r=b.offsetLeft+b.offsetWidth+12;
  if(l<tabs.scrollLeft)tabs.scrollTo({left:Math.max(0,l),behavior:reduce.matches?'auto':'smooth'});
  else if(r>tabs.scrollLeft+tabs.clientWidth)tabs.scrollTo({left:r-tabs.clientWidth,behavior:reduce.matches?'auto':'smooth'});
}
new MutationObserver(()=>moveInd()).observe(tabs,{attributes:true,attributeFilter:['aria-selected'],subtree:true});
addEventListener('resize',()=>moveInd(true));
moveInd(true);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>moveInd(true));
tabs.addEventListener('keydown',e=>{
  if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
  const t=QQ('#tabs [role=tab]'),i=t.indexOf(document.activeElement);if(i<0)return;
  e.preventDefault();const n=t[(i+(e.key==='ArrowRight'?1:t.length-1))%t.length];n.focus();n.click();
});
/* flechas de desplazamiento del menú (si hay botones fuera de vista) + rueda del ratón */
(()=>{
  const dock=document.getElementById('dock');if(!dock)return;
  const mk=(c,t,d)=>{const b=document.createElement('button');b.className='pnav '+c;b.setAttribute('aria-label',d);b.innerHTML='<span>'+t+'</span>';dock.append(b);return b};
  const L=mk('l','‹','Ver botones anteriores'),R=mk('r','›','Ver más botones');
  const pn=()=>document.querySelector('.pn.on');
  const upd=()=>{const p=pn();if(!p)return;L.classList.toggle('show',p.scrollLeft>6);R.classList.toggle('show',p.scrollLeft+p.clientWidth<p.scrollWidth-6)};
  L.onclick=()=>{const p=pn();p&&p.scrollBy({left:-Math.max(240,p.clientWidth*.6),behavior:'smooth'})};
  R.onclick=()=>{const p=pn();p&&p.scrollBy({left:Math.max(240,p.clientWidth*.6),behavior:'smooth'})};
  document.querySelectorAll('.pn').forEach(p=>{p.addEventListener('scroll',upd,{passive:true});p.addEventListener('wheel',e=>{if(p.scrollWidth>p.clientWidth&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){p.scrollLeft+=e.deltaY;e.preventDefault()}},{passive:false})});
  addEventListener('resize',upd);document.addEventListener('click',e=>{if(e.target.closest('[data-tab]'))setTimeout(upd,60)});
  setTimeout(upd,400);setTimeout(upd,1500);
})();
const goTab=n=>{const b=Q(`[data-tab="${n}"]`);if(b)b.click()};

/* ============ miniaturas: lugar según pantalla + dibujo diferido ============ */
const th=Q('#th'),side=Q('#side');
const placeTh=()=>{(mobile.matches?Q('#thHome'):Q('#sideBody')).append(th)};
placeTh();
window.thumbs=async function(){
  const box=Q('#th'),d=doc;box.innerHTML='';if(!d)return;
  const W=mobile.matches?58:118,dpr=Math.min(devicePixelRatio||1,2);
  let ar=1.414;try{const v=(await d.getPage(1)).getViewport({scale:1});ar=v.height/v.width}catch(e){}
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);paintTh(e.target)}}),{rootMargin:'320px'});
  async function paintTh(b){
    if(doc!==d)return;
    try{
      const c=b.firstChild,p=await d.getPage(b._i+1),v1=p.getViewport({scale:1}),v=p.getViewport({scale:(W*dpr)/v1.width});
      c.width=Math.round(v.width);c.height=Math.round(v.height);c.style.width=W+'px';c.style.height=Math.round(W*v1.height/v1.width)+'px';
      await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;c.classList.add('ready');
    }catch(e){}
  }
  for(let i=0;i<d.numPages;i++){
    const b=document.createElement('button'),c=document.createElement('canvas'),s=document.createElement('span');
    b.className='th'+(i===cur?' on':'');b.style.animationDelay=Math.min(i,8)*45+'ms';b.setAttribute('aria-label','Página '+(i+1));b._i=i;
    c.width=Math.round(W*dpr);c.height=Math.round(W*ar*dpr);c.style.width=W+'px';c.style.height=Math.round(W*ar)+'px';
    s.textContent=i+1;b.append(c,s);b.onclick=()=>{cur=i;show()};box.append(b);io.observe(b);
  }
};
mobile.addEventListener('change',()=>{placeTh();if(doc)thumbs();moveInd(true)});
function scrollThumb(){
  const b=Q('.th.on');if(!b)return;
  const sc=mobile.matches?Q('#thHome'):Q('#sideBody');if(!sc)return;
  const beh=reduce.matches?'auto':'smooth';
  if(mobile.matches)sc.scrollTo({left:b.offsetLeft-sc.clientWidth/2+b.offsetWidth/2,behavior:beh});
  else sc.scrollTo({top:b.offsetTop-sc.clientHeight/2+b.offsetHeight/2,behavior:beh});
}
function toggleSide(force){
  if(mobile.matches){goTab('pages');return}
  const c=force===undefined?!side.classList.contains('collapsed'):force;
  side.classList.toggle('collapsed',c);store.set('tp-side',c?'0':'1');
  if(doc)setTimeout(()=>show(),reduce.matches?0:350);
}
if(store.get('tp-side')==='0')side.classList.add('collapsed');

/* ============ transición entre páginas / zoom (sin parpadeo) ============ */
const _show=show;let running=null,queued=false;
async function swap(){
  const c=Q('#pdf'),o=Q('#ov'),w=Q('#wrap');let snap=null;
  const blank=c.width===300&&c.height===150;
  if(app.classList.contains('has')&&!blank&&!reduce.matches){
    snap=document.createElement('canvas');snap.className='snap';snap.width=c.width;snap.height=c.height;
    const x=snap.getContext('2d');x.drawImage(c,0,0);x.drawImage(o,0,0);w.append(snap);
  }
  try{await _show()}finally{
    if(snap){requestAnimationFrame(()=>{snap.classList.add('gone');setTimeout(()=>snap.remove(),260)})}
  }
  const zl=Q('#zl');if(zl)zl.textContent=Math.round(S*75)+'%';
  scrollThumb();
}
window.show=function(){
  if(running){queued=true;return running}
  running=(async()=>{try{do{queued=false;await swap()}while(queued)}finally{running=null}})();
  return running;
};

/* ============ acciones de ribbon con data-ui ============ */
const zIn=()=>Q('#zi').click(),zOut=()=>Q('#zo').click();
const zFit=()=>{if(doc){zm=1;show()}};
const goPage=i=>{if(doc&&i>=0&&i<doc.numPages&&i!==cur){cur=i;show()}};
async function closeDoc(force){
  if(!doc)return;
  if(!force&&dirty()){
    const ok=await confirmDlg('¿Cerrar el documento?','Tienes cambios sin guardar. Si lo cierras, se perderán.','Cerrar sin guardar');
    if(!ok)return;
  }
  try{doc.destroy()}catch(e){}
  doc=null;bytes=null;ann=[];sels=[];cur=0;det={text:[],imgs:[]};zm=1;fname='documento';
  QQ('#wrap .tb,#wrap .snap').forEach(e=>e.remove());
  app.classList.remove('has');Q('#th').innerHTML='';Q('#pg').textContent='–';Q('#zl').textContent='–';
  hist=[];hix=-1;hsaved=0;closeMenu();
}
function fullscreen(){
  if(document.fullscreenElement)document.exitFullscreen();
  else if(html.requestFullscreen)html.requestFullscreen().catch(()=>toast('Tu navegador no permite pantalla completa'));
  else toast('Tu navegador no permite pantalla completa');
}
const UI={
  save:()=>Q('#bSave').click(),close:()=>closeDoc(),
  dup:()=>dupPage(),blank:()=>blankPage(),
  zin:zIn,zout:zOut,fit:zFit,
  first:()=>goPage(0),prev:()=>Q('#prev').click(),next:()=>Q('#next').click(),last:()=>doc&&goPage(doc.numPages-1),
  side:()=>toggleSide(),full:fullscreen,keys:()=>showKeys(),about:()=>showAbout()
};
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-ui]');if(!b)return;
  const f=UI[b.dataset.ui];if(!f)return;
  if(b.classList.contains('need')&&!doc){toast('Abre un PDF primero');return}
  f();
});
Q('#qUndo').onclick=()=>Q('#undo').click();Q('#qRedo').onclick=()=>Q('#redo').click();Q('#qPrint').onclick=()=>UI.print&&UI.print();
Q('#qSide').onclick=()=>toggleSide();Q('#sideX').onclick=()=>toggleSide(true);
Q('#dtClose').onclick=()=>closeDoc();

/* tema: botón rápido que recorre Automático → Claro → Oscuro */
const THEMES=['auto','light','dark'],themeIcon={auto:'auto',light:'sun',dark:'moon'};
function curTheme(){const b=Q('[data-th][aria-pressed=true]');return b?b.dataset.th:'auto'}
function syncTheme(){const t=curTheme();Q('#qTheme').innerHTML=ic(themeIcon[t]);Q('#qTheme').title='Tema: '+({auto:'automático',light:'claro',dark:'oscuro'}[t])+' (clic para cambiar)'}
Q('#qTheme').onclick=()=>{
  html.classList.add('theming');setTimeout(()=>html.classList.remove('theming'),450);
  Q(`[data-th="${THEMES[(THEMES.indexOf(curTheme())+1)%3]}"]`).click();
};
QQ('[data-th]').forEach(b=>b.addEventListener('click',()=>{html.classList.add('theming');setTimeout(()=>html.classList.remove('theming'),450)}));
new MutationObserver(syncTheme).observe(Q('#themes'),{attributes:true,attributeFilter:['aria-pressed'],subtree:true});
syncTheme();

/* ============ diálogos ============ */
function dialog(title,bodyHtml,buttons,init){
  return new Promise(res=>{
    const bg=document.createElement('div');bg.className='dlgbg';
    bg.innerHTML=`<div class="dlg" role="dialog" aria-modal="true" aria-label="${title}"><h3>${title}</h3><div class="dbody">${bodyHtml}</div><div class="row"></div></div>`;
    const row=bg.querySelector('.row'),prev=document.activeElement;
    const done=v=>{bg.classList.remove('on');removeEventListener('keydown',onKey,true);setTimeout(()=>bg.remove(),320);if(prev&&prev.focus)prev.focus();res(v)};
    buttons.forEach((b,i)=>{const x=document.createElement('button');x.className='btn'+(b.alt?' alt':'');x.textContent=b.label;x.onclick=()=>{if(typeof b.value==='function'){const v=b.value(bg);if(v===undefined)return;done(v)}else done(b.value)};row.append(x);if(i===buttons.length-1)setTimeout(()=>x.focus(),60)});
    const onKey=e=>{if(e.key==='Escape'){e.stopPropagation();done(false)}};
    addEventListener('keydown',onKey,true);
    bg.addEventListener('pointerdown',e=>{if(e.target===bg)done(false)});
    document.body.append(bg);if(init)init(bg);bg.offsetWidth;bg.classList.add('on');
  });
}
const confirmDlg=(t,msg,ok)=>dialog(t,`<p>${msg}</p>`,[{label:'Cancelar',alt:1,value:false},{label:ok,value:true}]);
function showKeys(){
  const r=(a,b)=>`<div><span>${a}</span><kbd>${b}</kbd></div>`;
  dialog('Atajos y clic derecho',`<div class="keys">
    <h4>Archivo</h4>${r('Abrir PDF','Ctrl + O')}${r('Guardar','Ctrl + S')}${r('Imprimir','Ctrl + P')}${r('Buscar en el PDF','Ctrl + F')}
    <h4>Edición</h4>${r('Deshacer / Rehacer','Ctrl + Z / Y')}${r('Seleccionar todo','Ctrl + A')}${r('Copiar','Ctrl + C')}${r('Cortar','Ctrl + X')}${r('Pegar','Ctrl + V')}${r('Duplicar','Ctrl + D')}${r('Eliminar','Supr')}${r('Mover (fino / 10 px)','Flechas / Mayús')}${r('Mover sin imanes de alineación','Mantener Alt')}${r('Deseleccionar','Esc')}
    <h4>Vista</h4>${r('Acercar','Ctrl + +')}${r('Alejar','Ctrl + −')}${r('Ajustar al ancho','Ctrl + 0')}${r('Página anterior / siguiente','Re Pág / Av Pág')}
    <h4>Clic derecho (o mantener pulsado en el móvil)</h4>
    <div style="grid-column:1/-1"><span>Sobre un objeto: editar, copiar, cortar, duplicar, color, orden, alinear, eliminar. Sobre la página: pegar, añadir texto o imagen aquí, herramientas, zoom, girar, duplicar o mover la página. Sobre una miniatura: operaciones de esa página.</span></div>
  </div>`,[{label:'Entendido',value:true}]);
}
function showAbout(){
  dialog('PDFCHAR v2.3',`<p>Editor de PDF que funciona 100&nbsp;% en tu navegador: nada se sube a ningún servidor.</p><p style="margin-top:10px;font-size:13px">Usa pdf-lib, pdf.js, JSZip, mammoth, SheetJS y PptxGenJS.</p>`,[{label:'Cerrar',value:true}]);
}

/* ============ portapapeles interno, color, orden, alinear ============ */
let clip=[];
const cloneA=a=>{const c={...a,k:undefined,cover:undefined};if(a.pts)c.pts=a.pts.map(p=>[...p]);return c};
function copySel(){if(!sels.length){toast('Selecciona algo para copiar');return false}clip=sels.map(cloneA);toast(clip.length>1?clip.length+' objetos copiados':'Copiado');return true}
function cutSel(){if(copySel()){del();tick()}}
function pasteAt(at){
  if(!clip.length){toast('No hay nada que pegar');return}
  const n=clip.map(cloneA),bs=n.map(bbox),x0=Math.min(...bs.map(b=>b.x)),y0=Math.min(...bs.map(b=>b.y));
  const dx=at?at[0]-x0:14,dy=at?at[1]-y0:14;
  n.forEach(a=>{shift(a,dx,dy);ann[cur].push(a)});sels=n;paint();tick();
}
const recolor=c=>{sels.forEach(a=>{if(a.t==='note')a.bg=c;else if(a.t!=='pic')a.c=c});paint()};
function reorder(front){
  const L=ann[cur],s=sels.filter(a=>L.includes(a)),r=L.filter(a=>!s.includes(a));
  L.splice(0,L.length,...(front?[...r,...s]:[...s,...r]));paint();tick();
}
function alignSel(m){
  const bs=sels.map(bbox),X0=Math.min(...bs.map(b=>b.x)),X1=Math.max(...bs.map(b=>b.x+b.w)),Y0=Math.min(...bs.map(b=>b.y)),Y1=Math.max(...bs.map(b=>b.y+b.h));
  sels.forEach((a,i)=>{const b=bs[i];let dx=0,dy=0;
    if(m==='l')dx=X0-b.x;if(m==='c')dx=(X0+X1)/2-(b.x+b.w/2);if(m==='r')dx=X1-(b.x+b.w);
    if(m==='t')dy=Y0-b.y;if(m==='m')dy=(Y0+Y1)/2-(b.y+b.h/2);if(m==='b')dy=Y1-(b.y+b.h);
    shift(a,dx,dy)});
  paint();tick();
}
async function toClip(s){
  try{await navigator.clipboard.writeText(s);toast('Texto copiado')}
  catch(e){const t=document.createElement('textarea');t.value=s;t.style.cssText='position:fixed;opacity:0';document.body.append(t);t.select();
    try{document.execCommand('copy');toast('Texto copiado')}catch(x){toast('No se pudo copiar')}t.remove()}
}
function pageText(){
  const L=[...det.text].sort((a,b)=>a.base-b.base||a.x-b.x);let out='',last=null;
  L.forEach(t=>{out+=(last===null?'':Math.abs(t.base-last)>t.s*.5?'\n':' ')+t.str;last=t.base});
  return out;
}

/* insertar imagen (desde archivo o portapapeles) como anotación 'pic' del motor */
const fi=document.createElement('input');fi.type='file';fi.accept='image/*';fi.hidden=true;document.body.append(fi);
let imgAt=null;
async function insertImage(f,at){
  try{
    const bm=await createImageBitmap(f),pk=Math.min(1,1600/Math.max(bm.width,bm.height)),c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(bm.width*pk));c.height=Math.max(1,Math.round(bm.height*pk));c.getContext('2d').drawImage(bm,0,0,c.width,c.height);
    const W=base_w(),H=base_h(),w=Math.min(W*.45,bm.width*.75),h=w*bm.height/bm.width,
      [x0,y0]=at||[(W-w)/2,(H-h)/2],a={t:'pic',x:Math.max(0,Math.min(x0,W-w)),y:Math.max(0,Math.min(y0,H-h)),w,h,img:c};
    ann[cur].push(a);sels=[a];paint();tick();toast('Imagen insertada: arrástrala para moverla');
  }catch(e){toast('No se pudo leer la imagen')}
}
fi.onchange=e=>{const f=e.target.files[0];e.target.value='';if(f&&doc)insertImage(f,imgAt)};
addEventListener('paste',e=>{
  if(!doc||isTyping())return;
  const f=[...(e.clipboardData?e.clipboardData.files:[])].find(x=>x.type.startsWith('image/'));
  if(f){e.preventDefault();insertImage(f,null)}else if(clip.length){e.preventDefault();pasteAt(null)}
});

/* operaciones de página que reutilizan struct() del motor */
function dupPage(){if(need())return;cur=cur+1;struct(async d=>{const[p]=await d.copyPages(d,[cur-1]);d.insertPage(cur,p)});toast('Página duplicada')}
function blankPage(){if(need())return;struct(async d=>{const{width,height}=d.getPage(cur).getSize();cur=cur+1;d.insertPage(cur,[width,height])});toast('Página en blanco añadida')}
async function exportPageText(){if(doc)toClip(pageText()||'Esta página no tiene texto seleccionable.')}

/* ============ menú contextual ============ */
window.closeMenu=function(){
  const m=document.getElementById('cm');if(!m)return;
  m.removeAttribute('id');m.classList.add('out');
  m.addEventListener('animationend',()=>m.remove(),{once:true});setTimeout(()=>m.remove(),220);
};
function buildMenu(items,isSub){
  const m=document.createElement('div');m.className='cm'+(isSub?' sub':'');m.setAttribute('role','menu');
  items.filter(Boolean).forEach(it=>{
    if(it==='-'){const s=document.createElement('div');s.className='msep';s.setAttribute('role','separator');m.append(s);return}
    if(it.head){const h=document.createElement('div');h.className='mhead';h.textContent=it.head;m.append(h);return}
    if(it.colors){
      const w=document.createElement('div');w.className='sws';
      PAL.forEach(c=>{const b=document.createElement('button');b.style.background=c;b.setAttribute('aria-label','Color '+c);b.onclick=()=>{closeMenu();it.colors(c)};w.append(b)});
      m.append(w);return;
    }
    const wrap=document.createElement('div');wrap.className='mw';
    const b=document.createElement('button');b.className='mi'+(it.danger?' danger':'');b.setAttribute('role','menuitem');b.disabled=it.on===false;
    const lead=it.check!==undefined?`<span class="ck">${it.check?ic('check'):''}</span>`:(it.icon?ic(it.icon):'<span class="ic"></span>');
    b.innerHTML=lead;const l=document.createElement('span');l.className='ml';l.textContent=it.label;b.append(l);
    if(it.key){const k=document.createElement('kbd');k.textContent=it.key;b.append(k)}
    if(it.sub){b.insertAdjacentHTML('beforeend',ic('chev-r','ic chev'));b.setAttribute('aria-haspopup','menu')}
    wrap.append(b);
    if(it.sub){
      const s=buildMenu(it.sub,true);wrap.append(s);
      b.onclick=e=>{e.stopPropagation();openSub(wrap)};
      wrap.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'&&!mobile.matches)openSub(wrap)});
    }else{
      b.onclick=()=>{closeMenu();setTimeout(it.fn,0)};
      wrap.addEventListener('pointerenter',()=>{[...m.children].forEach(c=>c!==wrap&&c.classList&&c.classList.remove('open'))});
    }
    m.append(wrap);
  });
  return m;
}
function openSub(wrap){
  const par=wrap.parentElement;
  [...par.children].forEach(c=>{if(c!==wrap&&c.classList)c.classList.remove('open')});
  if(mobile.matches&&wrap.classList.contains('open')){wrap.classList.remove('open');return}
  wrap.classList.add('open');
  const s=wrap.querySelector(':scope>.sub');if(!s||mobile.matches)return;
  s.classList.remove('flip');s.style.top='';
  const wr=wrap.getBoundingClientRect(),sw=s.offsetWidth,sh=s.offsetHeight;
  if(wr.right-3+sw>innerWidth-8)s.classList.add('flip');
  const bottom=wr.top-6+sh;
  if(bottom>innerHeight-8)s.style.top=-6-(bottom-innerHeight+8)+'px';
}
function showMenu(items,x,y){
  closeMenu();
  const m=buildMenu(items,false);m.id='cm';m.classList.add('root');m.style.visibility='hidden';document.body.append(m);
  const mw=m.offsetWidth,mh=m.offsetHeight,W=innerWidth,H=innerHeight;let lx=x,ly=y,ox='0',oy='0';
  if(lx+mw>W-8){lx=Math.max(8,x-mw);ox='100%'}
  if(ly+mh>H-8){if(y-mh>8){ly=y-mh;oy='100%'}else ly=Math.max(8,H-mh-8)}
  m.style.left=lx+'px';m.style.top=ly+'px';m.style.setProperty('--ox',ox);m.style.setProperty('--oy',oy);m.style.visibility='';
  return m;
}
/* teclado dentro del menú */
addEventListener('keydown',e=>{
  const m=document.getElementById('cm');if(!m)return;
  const k=e.key;if(!['ArrowDown','ArrowUp','ArrowRight','ArrowLeft','Escape','Home','End'].includes(k))return;
  e.stopPropagation();e.preventDefault();
  if(k==='Escape'){closeMenu();return}
  const subs=[...m.querySelectorAll('.mw.open>.sub')],cur2=subs.length?subs[subs.length-1]:m;
  const its=el=>[...el.children].filter(c=>c.classList.contains('mw')).map(c=>c.firstElementChild).filter(b=>b&&!b.disabled);
  const list=its(cur2),i=list.indexOf(document.activeElement);
  if(k==='ArrowDown'||k==='ArrowUp'){if(!list.length)return;list[i<0?(k==='ArrowDown'?0:list.length-1):(i+(k==='ArrowDown'?1:list.length-1))%list.length].focus()}
  else if(k==='Home'){list[0]&&list[0].focus()}else if(k==='End'){list.length&&list[list.length-1].focus()}
  else if(k==='ArrowRight'){const w=document.activeElement.parentElement;if(w&&w.classList.contains('mw')&&w.querySelector(':scope>.sub')){openSub(w);const f=its(w.querySelector(':scope>.sub'))[0];f&&f.focus()}}
  else if(k==='ArrowLeft'&&subs.length){const w=subs[subs.length-1].parentElement;w.classList.remove('open');w.firstElementChild.focus()}
},true);

/* ---- qué hay bajo el cursor (sin crear anotaciones hasta que el usuario elija una acción) ---- */
function hitAt(x,y){
  const a=[...ann[cur]].reverse().find(a=>{if(a.hid)return false;const b=bbox(a),p=a.t==='pen'?6:3;return x>=b.x-p&&x<=b.x+b.w+p&&y>=b.y-p&&y<=b.y+b.h+p});
  if(a)return{a};
  const im=det.imgs.find(i=>!usedImg(i)&&x>=i.x&&x<=i.x+i.w&&y>=i.y&&y<=i.y+i.h);
  if(im)return{im};
  const t=det.text.find(t=>!usedTxt(t)&&x>=t.x-2&&x<=t.x+t.w+2&&y>=t.base-t.s&&y<=t.base+t.s*.3);
  return t?{t}:{};
}
function ensureSel(h,pos){
  if(h.a){if(!sels.includes(h.a))sels=[h.a]}
  else if(!sels.length&&pos){const a=pick(pos[0],pos[1]);if(a)sels=[a]}
  paint();return sels.length>0;
}
const setTool=t=>{const b=Q(`[data-tool="${t}"]`);if(b)b.click()};
const TOOLS=[['none','Mano (desplazar)','hand'],['move','Seleccionar y mover','cursor'],['text','Texto','text'],['etext','Editar texto del PDF','etext'],['note','Nota adhesiva','note'],['hl','Resaltar','hl'],['ul','Subrayar texto','ul'],['st','Tachar texto','st'],['pen','Lápiz','pen'],['line','Línea','line'],['arrow','Flecha','arrow'],['ell','Elipse','ell'],['box','Recuadro','box'],['rect','Rectángulo relleno','rect'],['white','Tapar con blanco','eraser'],['red','Censurar','red']];
const zoomItems=()=>[{icon:'zin',label:'Acercar',key:'Ctrl +',fn:zIn},{icon:'zout',label:'Alejar',key:'Ctrl −',fn:zOut},{icon:'fit',label:'Ajustar al ancho',key:'Ctrl 0',fn:zFit}];
const pageItems=()=>[
  {icon:'rotate',label:'Girar 90°',fn:()=>A.rot()},
  {icon:'dup',label:'Duplicar página',fn:dupPage},
  {icon:'blank',label:'Insertar página en blanco',fn:blankPage},
  '-',
  {icon:'left',label:'Mover atrás',on:cur>0,fn:()=>A.left()},
  {icon:'right',label:'Mover adelante',on:!!doc&&cur<doc.numPages-1,fn:()=>A.right()},
  '-',
  {icon:'image',label:'Exportar como PNG',fn:()=>A.png1()},
  {icon:'trash',label:'Eliminar página',danger:true,on:!!doc&&doc.numPages>1,fn:()=>A.del()}
];
function emptyMenu(){
  return[{head:'PDFCHAR'},
    {icon:'open',label:'Abrir PDF…',key:'Ctrl O',fn:()=>A.open()},
    '-',
    {icon:'scan',label:'Escanear con la cámara',fn:()=>A.scan()},
    {icon:'convert',label:'Word, Excel o PowerPoint a PDF',fn:()=>A.office()},
    {icon:'image',label:'Crear PDF desde imágenes',fn:()=>A.imgs()},
    {icon:'txt',label:'Crear PDF desde texto',fn:()=>A.t2p()},
    '-',
    {icon:'keys',label:'Atajos y ayuda',fn:showKeys}];
}
function pageMenu(pos){
  const at=pos?pos.slice():null;
  return[
    {icon:'paste',label:'Pegar',key:'Ctrl V',on:clip.length>0,fn:()=>pasteAt(at)},
    pos&&{icon:'text',label:'Añadir texto aquí',fn:()=>textBox(at[0],at[1])},
    {icon:'image',label:'Insertar imagen aquí…',fn:()=>{imgAt=at;fi.click()}},
    {icon:'selall',label:'Seleccionar todo',key:'Ctrl A',fn:selAll},
    '-',
    {icon:'tool',label:'Herramienta',sub:TOOLS.map(([t,l,i])=>({check:tool===t,label:l,fn:()=>setTool(t)}))},
    {icon:'zoom',label:'Zoom',sub:zoomItems()},
    {icon:'doc',label:'Página '+(cur+1)+' de '+doc.numPages,sub:pageItems()},
    '-',
    {icon:'pgtext',label:'Copiar texto de la página',fn:exportPageText},
    {icon:'undo',label:'Deshacer',key:'Ctrl Z',on:hix>0,fn:()=>undo()},
    {icon:'redo',label:'Rehacer',key:'Ctrl Y',on:hix<hist.length-1,fn:()=>redo()},
    {icon:'sweep',label:'Limpiar página',on:ann[cur].length>0,fn:()=>Q('#clr').click()},
    '-',
    {icon:'save',label:'Guardar',key:'Ctrl S',fn:UI.save}
  ];
}
function objMenu(h,pos){
  const n=sels.length||1,single=n===1,tgt=h.a||sels[0];
  const isText=h.t?true:(tgt&&(tgt.t==='text'||tgt.t==='edit'));
  const onlyPic=sels.length>0&&sels.every(a=>a.t==='pic');
  const run=f=>()=>{if(!ensureSel(h,pos))return;f();tick()};
  const label=n>1?n+' objetos seleccionados':h.t?'Texto del PDF':h.im?'Imagen del PDF':({text:'Texto',edit:'Texto editado',rect:'Forma',pen:'Trazo',pic:'Imagen'}[tgt&&tgt.t]||'Objeto');
  const txt=h.t?h.t.str:(tgt&&tgt.v);
  return[
    {head:label},
    isText&&single&&{icon:'etext',label:'Editar texto',fn:()=>{if(h.t&&!h.a)editText(pos[0],pos[1]);else{ensureSel(h,pos);const b=bbox(sels[0]);editText(b.x+b.w/2,b.y+b.h/2)}}},
    isText&&single&&txt&&{icon:'copy',label:'Copiar texto',fn:()=>toClip(txt)},
    '-',
    {icon:'cut',label:'Cortar',key:'Ctrl X',fn:run(()=>cutSel())},
    {icon:'copy',label:'Copiar',key:'Ctrl C',fn:run(()=>copySel())},
    {icon:'paste',label:'Pegar',key:'Ctrl V',on:clip.length>0,fn:()=>pasteAt(pos)},
    {icon:'dup',label:'Duplicar',key:'Ctrl D',fn:run(dup)},
    '-',
    {icon:'grow',label:'Agrandar',fn:run(()=>grp(1.1))},
    {icon:'shrink',label:'Reducir',fn:run(()=>grp(1/1.1))},
    !onlyPic&&{icon:'palette',label:'Cambiar color',sub:[{colors:c=>run(()=>recolor(c))()}]},
    {icon:'layers',label:'Orden',sub:[{icon:'front',label:'Traer al frente',fn:run(()=>reorder(true))},{icon:'back',label:'Enviar al fondo',fn:run(()=>reorder(false))}]},
    n>1&&{icon:'align',label:'Alinear',sub:[['l','Izquierda'],['c','Centrar horizontal'],['r','Derecha'],['t','Arriba'],['m','Centrar vertical'],['b','Abajo']].map(([k,l])=>({icon:'al-'+k,label:l,fn:run(()=>alignSel(k))}))},
    '-',
    {icon:'trash',label:'Eliminar',key:'Supr',danger:true,fn:run(del)},
    '-',
    {icon:'doc',label:'Página '+(cur+1)+' de '+doc.numPages,sub:pageItems()}
  ];
}
const withTbl=(items,pos)=>{const t=window.TPTables&&TPTables.menu?TPTables.menu(pos):[];return t.length?[...t,'-',...items]:items};
/* El motor llama a openMenu() desde la pulsación larga (móvil); aquí se reemplaza por el menú ampliado. */
window.openMenu=function(cx,cy){
  if(!doc)return showMenu(emptyMenu(),cx,cy);
  const pos=pt({clientX:cx,clientY:cy}),h=sels.length?{a:sels[sels.length-1]}:hitAt(pos[0],pos[1]);
  showMenu(withTbl(h.a||h.t||h.im?objMenu(h,pos):pageMenu(pos),pos),cx,cy);
};
Q('#ov').oncontextmenu=null;
document.addEventListener('contextmenu',e=>{
  const t=e.target;if(t.closest('input,textarea,.dlg,#sheet,#cm'))return;
  if(!t.closest('#stage,#side'))return;
  e.preventDefault();e.stopPropagation();
  if(!doc)return showMenu(emptyMenu(),e.clientX,e.clientY);
  const tb=t.closest('.th');
  if(tb){const i=[...Q('#th').children].indexOf(tb);if(i>=0&&i!==cur){cur=i;show()}return showMenu(pageItems().map(x=>x),e.clientX,e.clientY)}
  if(t.closest('#ov')){
    const pos=pt(e),h=hitAt(pos[0],pos[1]);
    if(h.a){if(!sels.includes(h.a))sels=[h.a]}else if(!h.t&&!h.im)sels=[];
    paint();
    return showMenu(withTbl(h.a||h.t||h.im?objMenu(h,pos):pageMenu(pos),pos),e.clientX,e.clientY);
  }
  showMenu(pageMenu(null),e.clientX,e.clientY);
},true);
/* menú de zoom del modo "Zoom" de la cinta */
Q('#mZoom').addEventListener('click',e=>{
  e.stopPropagation();
  if(!doc)return toast('Abre un PDF primero');
  const r=e.currentTarget.getBoundingClientRect();showMenu(zoomItems(),r.left,r.bottom+4);
});

/* ============ atajos de teclado ============ */
const noHScroll=()=>{const st=Q('#stage');return st.scrollWidth<=st.clientWidth+2};
addEventListener('keydown',e=>{
  if(e.defaultPrevented||isTyping())return;
  const k=e.key,K=k.toLowerCase(),m=e.ctrlKey||e.metaKey;
  if(m&&K==='s'){e.preventDefault();doc?UI.save():toast('Abre un PDF primero');return}
  if(m&&K==='o'){e.preventDefault();A.open();return}
  if(k==='?'||k==='F1'){e.preventDefault();showKeys();return}
  if(!doc)return;
  if(m&&K==='c'&&sels.length){e.preventDefault();copySel()}
  else if(m&&K==='x'&&sels.length){e.preventDefault();cutSel()}
  else if(m&&K==='d'){e.preventDefault();if(sels.length){dup();tick()}}
  else if(m&&(k==='+'||k==='=')){e.preventDefault();zIn()}
  else if(m&&(k==='-'||k==='_')){e.preventDefault();zOut()}
  else if(m&&k==='0'){e.preventDefault();zFit()}
  else if(k==='PageDown'||(noHScroll()&&!sels.length&&!m&&k==='ArrowRight')){if(k==='PageDown')e.preventDefault();Q('#next').click()}
  else if(k==='PageUp'||(noHScroll()&&!sels.length&&!m&&k==='ArrowLeft')){if(k==='PageUp')e.preventDefault();Q('#prev').click()}
});
/* Ctrl + rueda (o pellizco en el trackpad) = zoom */
let wz=0,wt;
Q('#stage').addEventListener('wheel',e=>{
  if(!e.ctrlKey||!doc)return;e.preventDefault();
  wz+=e.deltaY;clearTimeout(wt);
  wt=setTimeout(()=>{const s=wz;wz=0;if(Math.abs(s)<1)return;const f=Math.exp(-s/220);zm=Math.max(.5,Math.min(2.5,zm*f));show()},90);
},{passive:false});

window.TP={UI,dialog,confirmDlg,showMenu,toClip,insertImage,goTab,hitAt,get imgAt(){return imgAt}};

/* ============ final de la pantalla de inicio ============ */
const sp=Q('#splash');
if(sp)sp.addEventListener('animationend',e=>{if(e.animationName==='splash-out')sp.remove()});
try{sessionStorage.setItem('tp-splash','1')}catch(e){}
})();

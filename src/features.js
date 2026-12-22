/* PDFCHAR v2.3 — funciones nuevas: buscar, firma, fecha, notas, imprimir, compartir,
   arrastrar y soltar, autoguardado/recuperación, fuentes y modo privado. */
(()=>{
const Q=s=>document.querySelector(s),QQ=s=>[...document.querySelectorAll(s)];
const TP=window.TP,UI=TP.UI,ic=(n,c='ic')=>`<svg class="${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const store={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const setTool=t=>{const b=Q(`[data-tool="${t}"]`);if(b)b.click()};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ============ fuente del texto ============ */
const fF=Q('#fFont'),fB=Q('#fBold'),fI=Q('#fItal');
function applyFont(){
  let n=0;sels.forEach(a=>{if(a.t==='text'){a.f=tfont;a.b=tbold;a.i=titalic;n++}});
  if(n)paint();
}
fF.onchange=()=>{tfont=fF.value;applyFont()};
fB.onclick=()=>{tbold=!tbold;fB.setAttribute('aria-pressed',tbold);applyFont()};
fI.onclick=()=>{titalic=!titalic;fI.setAttribute('aria-pressed',titalic);applyFont()};

/* ============ modo privado: quitar el texto original de lo editado ============ */
const bSec=Q('#bSecure');
function setSecure(v,say){
  secure=v;store.set('tp-secure',v?'1':'0');if(bSec)bSec.setAttribute('aria-pressed',v);
  if(say)toast(v?'Al guardar, las páginas con ediciones se convertirán en imagen (el texto original desaparece)':'Modo privado desactivado');
}
UI.secure=()=>setSecure(!secure,true);
setSecure(store.get('tp-secure')==='1',false);

/* ============ notas adhesivas ============ */
window.askNote=async(x,y,a)=>{
  const v=await TP.dialog(a?'Editar nota':'Nota adhesiva','<textarea id="noteTxt" class="ta" rows="5" placeholder="Escribe la nota…"></textarea>',
    [{label:'Cancelar',alt:1,value:false},{label:'Guardar',value:bg=>bg.querySelector('#noteTxt').value}],
    bg=>{const t=bg.querySelector('#noteTxt');t.value=a?a.v:'';setTimeout(()=>t.focus(),80)});
  if(v===false||v===undefined)return;
  if(a){if(v.trim()){a.v=v;paint()}return}
  if(!v.trim())return;
  const n={t:'note',x:Math.max(0,Math.min(x,base_w()-170)),y,w:170,s:11,c:'#3a2f00',bg:'#fff1a8',v};
  ann[cur].push(n);sels=[n];paint();
};

/* ============ fecha ============ */
UI.stamp=at=>{
  if(!doc)return toast('Abre un PDF primero');
  const txt=new Date().toLocaleDateString('es',{day:'2-digit',month:'long',year:'numeric'}),W=base_w(),H=base_h();
  const a={t:'text',x:at?at[0]:W*.6,y:at?at[1]:H*.9,s:tsize,c:color,v:txt,f:tfont,b:tbold,i:titalic};
  ann[cur].push(a);sels=[a];paint();setTool('move');toast('Fecha insertada: arrástrala para moverla');
};

/* ============ imprimir y compartir ============ */
async function bakedBlob(){hcommit();const d=await bake();return new Blob([await d.save()],{type:'application/pdf'})}
UI.print=async()=>{
  if(!doc)return toast('Abre un PDF primero');
  toast('Preparando impresión…');
  try{
    const url=URL.createObjectURL(await bakedBlob());
    if(matchMedia('(pointer:coarse)').matches){window.open(url,'_blank');return}
    const f=document.createElement('iframe');f.style.cssText='position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
    f.onload=()=>{setTimeout(()=>{try{f.contentWindow.focus();f.contentWindow.print()}catch(e){window.open(url,'_blank')}},400)};
    f.src=url;document.body.append(f);setTimeout(()=>{f.remove();URL.revokeObjectURL(url)},120000);
  }catch(e){toast('No se pudo preparar la impresión')}
};
UI.share=async()=>{
  if(!doc)return toast('Abre un PDF primero');
  try{
    const blob=await bakedBlob(),f=new File([blob],fname+'-editado.pdf',{type:'application/pdf'});
    if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:fname})}catch(e){if(e.name!=='AbortError')toast('No se pudo compartir')}}
    else{await save(blob,fname+'-editado.pdf');toast('Este navegador no puede compartir archivos: se descargó el PDF')}
  }catch(e){toast('No se pudo preparar el archivo')}
};
addEventListener('keydown',e=>{
  if(e.defaultPrevented)return;const m=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
  if(m&&k==='p'){e.preventDefault();UI.print()}
  else if(m&&k==='f'){e.preventDefault();doc?openFind():toast('Abre un PDF primero')}
});

/* ============ buscar en todo el PDF ============ */
const FS={q:'',cs:false,matches:[],idx:-1,doc:null,run:0,cache:new WeakMap()};
const normCh=(c,cs)=>{let n=c.normalize('NFD')[0]||c;return cs?n:(n.toLowerCase()[0]||n)};
async function pageIndex(i){
  let m=FS.cache.get(doc);if(!m){m=new Map();FS.cache.set(doc,m)}
  if(m.has(i))return m.get(i);
  const p=await doc.getPage(i+1),v1=p.getViewport({scale:1}),tc=await p.getTextContent(),U=pdfjsLib.Util,items=[];let str='';
  tc.items.forEach(it=>{
    if(!it.str)return;const t=U.transform(v1.transform,it.transform),o={str:it.str,x:t[4],base:t[5],w:it.width,s:Math.hypot(t[2],t[3]),start:0};
    if(str&&!/\s$/.test(str)&&!/^\s/.test(it.str))str+=' ';
    o.start=str.length;str+=it.str;o.end=str.length;items.push(o);
    if(it.hasEOL)str+=' ';
  });
  const r={items,str};m.set(i,r);return r;
}
function rectsFor(pi,s,e){
  const out=[];
  pi.items.forEach(it=>{
    const a=Math.max(s,it.start),b=Math.min(e,it.end);if(b<=a)return;
    const L=it.end-it.start||1,x=it.x+it.w*(a-it.start)/L,w=it.w*(b-a)/L;
    out.push({x,y:it.base-it.s*.9,w:Math.max(w,2),h:it.s*1.2});
  });
  return out;
}
async function runSearch(){
  const my=++FS.run,q=FS.q;FS.matches=[];FS.idx=-1;FS.doc=doc;paint();updCount('');
  if(!q.trim()){updCount('');return}
  const nq=[...q].map(c=>normCh(c,FS.cs)).join(''),start=cur;let first=true;
  updCount('Buscando…');
  for(let k=0;k<doc.numPages;k++){
    const i=(start+k)%doc.numPages;
    let pi;try{pi=await pageIndex(i)}catch(e){continue}
    if(my!==FS.run)return;
    const hay=[...pi.str].map(c=>normCh(c,FS.cs)).join('');let at=0;
    while((at=hay.indexOf(nq,at))>=0){FS.matches.push({p:i,r:rectsFor(pi,at,at+nq.length)});at+=Math.max(1,nq.length)}
    if(first&&FS.matches.length){first=false;goMatch(0)}
    updCount(FS.matches.length?`${FS.idx+1} de ${FS.matches.length}…`:'Buscando…');
  }
  if(my!==FS.run)return;
  updCount(FS.matches.length?`${FS.idx+1} de ${FS.matches.length}`:'Sin resultados');
  paint();
}
function updCount(t){const c=Q('#fCount');if(c)c.textContent=t}
async function goMatch(i){
  if(!FS.matches.length)return;
  FS.idx=((i%FS.matches.length)+FS.matches.length)%FS.matches.length;
  const m=FS.matches[FS.idx];
  if(m.p!==cur){cur=m.p;await show()}else paint();
  const st=Q('#stage'),r=Q('#ov').getBoundingClientRect(),sr=st.getBoundingClientRect(),y=m.r[0].y*S+(r.top-sr.top)+st.scrollTop-st.clientHeight/3,x=m.r[0].x*S+(r.left-sr.left)+st.scrollLeft-st.clientWidth/3;
  st.scrollTo({top:Math.max(0,y),left:Math.max(0,x),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  updCount(`${FS.idx+1} de ${FS.matches.length}`);
}
paintHooks.push(x=>{
  if(FS.doc!==doc||!FS.matches.length||!Q('#findbar'))return;
  FS.matches.forEach((m,i)=>{
    if(m.p!==cur)return;x.fillStyle=i===FS.idx?'rgba(255,140,0,.55)':'rgba(255,214,0,.4)';
    m.r.forEach(r=>x.fillRect(r.x-1,r.y,r.w+2,r.h));
    if(i===FS.idx){x.strokeStyle='#e65100';x.lineWidth=1.2;m.r.forEach(r=>x.strokeRect(r.x-1,r.y,r.w+2,r.h))}
  });
});
function openFind(){
  let bar=Q('#findbar');
  if(!bar){
    bar=document.createElement('div');bar.id='findbar';bar.setAttribute('role','search');
    bar.innerHTML=`<input id="fInp" type="search" placeholder="Buscar en el PDF" aria-label="Buscar en el PDF" autocomplete="off"><span id="fCount" aria-live="polite"></span>
      <button id="fCase" class="fb" aria-pressed="false" title="Distinguir mayúsculas">Aa</button>
      <button id="fPrev" class="fb" title="Anterior (Mayús+Enter)" aria-label="Anterior">${ic('up')}</button>
      <button id="fNext" class="fb" title="Siguiente (Enter)" aria-label="Siguiente">${ic('down')}</button>
      <button id="fX" class="fb" title="Cerrar (Esc)" aria-label="Cerrar búsqueda">${ic('close')}</button>`;
    Q('#app').append(bar);
    const inp=bar.querySelector('#fInp');let tm;
    inp.oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>{FS.q=inp.value;runSearch()},250)};
    inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(tm);if(FS.q!==inp.value){FS.q=inp.value;runSearch()}else goMatch(FS.idx+(e.shiftKey?-1:1))}else if(e.key==='Escape'){closeFind()}};
    bar.querySelector('#fNext').onclick=()=>goMatch(FS.idx+1);bar.querySelector('#fPrev').onclick=()=>goMatch(FS.idx-1);
    bar.querySelector('#fX').onclick=closeFind;
    bar.querySelector('#fCase').onclick=e=>{FS.cs=!FS.cs;e.currentTarget.setAttribute('aria-pressed',FS.cs);runSearch()};
    requestAnimationFrame(()=>bar.classList.add('on'));
  }
  const inp=Q('#fInp');inp.focus();inp.select();
}
function closeFind(){
  const b=Q('#findbar');if(!b)return;FS.run++;FS.matches=[];b.classList.remove('on');setTimeout(()=>b.remove(),220);paint();
}
UI.find=openFind;
new MutationObserver(()=>{if(Q('#findbar')&&FS.doc&&FS.doc!==doc&&doc&&FS.q)runSearch()}).observe(Q('#pg'),{childList:true,characterData:true,subtree:true});

/* ============ firma rápida ============ */
const SIGKEY='tp-sigs';
const sigsGet=()=>{try{return JSON.parse(store.get(SIGKEY)||'[]')}catch(e){return[]}};
const sigsSet=a=>store.set(SIGKEY,JSON.stringify(a.slice(0,6)));
function inkCrop(c){
  const x=c.getContext('2d'),w=c.width,h=c.height,d=x.getImageData(0,0,w,h).data;let x0=w,y0=h,x1=-1,y1=-1;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(d[4*(j*w+i)+3]>12){if(i<x0)x0=i;if(i>x1)x1=i;if(j<y0)y0=j;if(j>y1)y1=j}
  if(x1<0)return null;const p=6,o=document.createElement('canvas');o.width=x1-x0+1+2*p;o.height=y1-y0+1+2*p;
  o.getContext('2d').drawImage(c,x0,y0,x1-x0+1,y1-y0+1,p,p,x1-x0+1,y1-y0+1);return o;
}
function placeSig(c,at){
  const W=base_w(),H=base_h(),w=Math.min(W*.3,170),h=w*c.height/c.width,x=at?at[0]-w/2:(W-w)/2,y=at?at[1]-h/2:H*.78;
  const a={t:'pic',x:Math.max(0,Math.min(x,W-w)),y:Math.max(0,Math.min(y,H-h)),w,h,img:c};
  ann[cur].push(a);sels=[a];paint();setTool('move');toast('Firma insertada: arrástrala o cambia su tamaño con el menú');
}
const loadImg=src=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src});
UI.sign=async at=>{
  if(!doc)return toast('Abre un PDF primero');
  at=Array.isArray(at)?at:null;
  const body=`<div class="sigtabs"><button class="chip" data-m="draw" aria-pressed="true">Dibujar</button><button class="chip" data-m="type" aria-pressed="false">Escribir</button><button class="chip" data-m="img" aria-pressed="false">Imagen</button></div>
  <div data-p="draw"><canvas id="sigC" width="640" height="220" class="sigpad" aria-label="Dibuja tu firma aquí"></canvas></div>
  <div data-p="type" hidden><input id="sigT" class="inp" placeholder="Escribe tu nombre"><select id="sigF" class="inp"><option value="'Segoe Script','Brush Script MT','Snell Roundhand','Lucida Handwriting',cursive">Manuscrita</option><option value="'Brush Script MT','Snell Roundhand',cursive">Pincel</option><option value="'Times New Roman',serif">Clásica</option></select><canvas id="sigP" width="640" height="220" class="sigpad flat"></canvas></div>
  <div data-p="img" hidden><input id="sigI" type="file" accept="image/*" class="inp"><label class="chk"><input id="sigW" type="checkbox" checked> Quitar fondo blanco</label><canvas id="sigQ" width="640" height="220" class="sigpad flat"></canvas></div>
  <div class="sigrow"><span class="lbl">Tinta</span><button class="dotc" data-c="#0d0f14" aria-label="Negro" style="background:#0d0f14" aria-pressed="true"></button><button class="dotc" data-c="#1d4ed8" aria-label="Azul" style="background:#1d4ed8" aria-pressed="false"></button><button class="chip" id="sigClr">Borrar</button><label class="chk" style="margin-left:auto"><input id="sigKeep" type="checkbox" checked> Guardar para reutilizar</label></div>
  <div id="sigSaved" class="sigsaved"></div>`;
  let mode='draw',ink='#0d0f14',pick=null;
  const res=await TP.dialog('Firma rápida',body,[{label:'Cancelar',alt:1,value:false},{label:'Insertar',value:bg=>{
    let src=pick||(mode==='draw'?bg.querySelector('#sigC'):mode==='type'?bg.querySelector('#sigP'):bg.querySelector('#sigQ'));
    const c=inkCrop(src);if(!c){toast('Primero crea tu firma');return}
    return{c,keep:!pick&&bg.querySelector('#sigKeep').checked}}}],
  bg=>{
    const dc=bg.querySelector('#sigC'),dx=dc.getContext('2d'),pc=bg.querySelector('#sigP'),qc=bg.querySelector('#sigQ');
    dx.lineCap=dx.lineJoin='round';dx.lineWidth=3.4;let down=false,last=null;
    const pos=e=>{const r=dc.getBoundingClientRect();return[(e.clientX-r.left)*dc.width/r.width,(e.clientY-r.top)*dc.height/r.height]};
    dc.style.touchAction='none';
    dc.onpointerdown=e=>{down=true;dc.setPointerCapture(e.pointerId);last=pos(e);dx.strokeStyle=ink;dx.beginPath();dx.arc(last[0],last[1],1.4,0,7);dx.fillStyle=ink;dx.fill()};
    dc.onpointermove=e=>{if(!down)return;const p=pos(e),mid=[(last[0]+p[0])/2,(last[1]+p[1])/2];dx.strokeStyle=ink;dx.beginPath();dx.moveTo(last[0],last[1]);dx.quadraticCurveTo(last[0],last[1],mid[0],mid[1]);dx.lineTo(p[0],p[1]);dx.stroke();last=p};
    dc.onpointerup=dc.onpointercancel=()=>{down=false};
    const drawType=()=>{const x=pc.getContext('2d');x.clearRect(0,0,pc.width,pc.height);const t=bg.querySelector('#sigT').value;if(!t)return;x.fillStyle=ink;x.font=`italic 96px ${bg.querySelector('#sigF').value}`;x.textBaseline='middle';x.textAlign='center';x.fillText(t,pc.width/2,pc.height/2,pc.width-30)};
    const drawImg=async()=>{const f=bg.querySelector('#sigI').files[0];if(!f)return;const bm=await createImageBitmap(f),x=qc.getContext('2d');x.clearRect(0,0,qc.width,qc.height);const k=Math.min(qc.width/bm.width,qc.height/bm.height);x.drawImage(bm,(qc.width-bm.width*k)/2,(qc.height-bm.height*k)/2,bm.width*k,bm.height*k);
      if(bg.querySelector('#sigW').checked){const d=x.getImageData(0,0,qc.width,qc.height),a=d.data;for(let i=0;i<a.length;i+=4){const l=.3*a[i]+.59*a[i+1]+.11*a[i+2];if(l>225)a[i+3]=0;else if(l>170)a[i+3]=Math.round(a[i+3]*(225-l)/55)}x.putImageData(d,0,0)}};
    bg.querySelector('#sigT').oninput=drawType;bg.querySelector('#sigF').onchange=drawType;bg.querySelector('#sigI').onchange=drawImg;bg.querySelector('#sigW').onchange=drawImg;
    bg.querySelectorAll('.sigtabs [data-m]').forEach(b=>b.onclick=()=>{mode=b.dataset.m;bg.querySelectorAll('.sigtabs [data-m]').forEach(x=>x.setAttribute('aria-pressed',x===b));bg.querySelectorAll('[data-p]').forEach(p=>p.hidden=p.dataset.p!==mode);bg.querySelector('#sigClr').hidden=mode==='img'});
    bg.querySelectorAll('.dotc').forEach(b=>b.onclick=()=>{ink=b.dataset.c;bg.querySelectorAll('.dotc').forEach(x=>x.setAttribute('aria-pressed',x===b));if(mode==='type')drawType()});
    bg.querySelector('#sigClr').onclick=()=>{if(mode==='draw')dx.clearRect(0,0,dc.width,dc.height);else if(mode==='type'){bg.querySelector('#sigT').value='';drawType()}};
    const sv=bg.querySelector('#sigSaved'),list=sigsGet();
    const renderSaved=()=>{const l=sigsGet();sv.innerHTML=l.length?'<span class="lbl">Tus firmas guardadas</span>':'';l.forEach((u,i)=>{const w=document.createElement('div');w.className='sigth';w.innerHTML=`<button aria-label="Usar firma guardada ${i+1}"><img alt="" src="${u}"></button><button class="x" aria-label="Quitar firma guardada">${ic('close')}</button>`;
      w.firstChild.onclick=async()=>{const im=await loadImg(u),c=document.createElement('canvas');c.width=im.width;c.height=im.height;c.getContext('2d').drawImage(im,0,0);pick=c;[...bg.querySelectorAll('.row .btn')].pop().click()};
      w.lastChild.onclick=()=>{const a=sigsGet();a.splice(i,1);sigsSet(a);renderSaved()};sv.append(w)})};
    renderSaved();
  });
  if(!res)return;
  if(res.keep){const a=sigsGet();a.unshift(res.c.toDataURL('image/png'));sigsSet(a)}
  placeSig(res.c,at);
};

/* ============ arrastrar y soltar ============ */
let dz=null,dzN=0;
const isFiles=e=>e.dataTransfer&&[...e.dataTransfer.types||[]].includes('Files');
addEventListener('dragenter',e=>{if(!isFiles(e))return;e.preventDefault();dzN++;if(!dz){dz=document.createElement('div');dz.id='dropzone';dz.innerHTML=`<div>${ic('open')}<b>Suelta aquí tu PDF o tus imágenes</b><span>${doc?'Las imágenes se insertan en la página actual':'Los PDF se abren; varias imágenes forman un PDF'}</span></div>`;document.body.append(dz);requestAnimationFrame(()=>dz&&dz.classList.add('on'))}});
addEventListener('dragover',e=>{if(isFiles(e)){e.preventDefault();e.dataTransfer.dropEffect='copy'}});
const hideDz=()=>{dzN=0;if(dz){const z=dz;dz=null;z.classList.remove('on');setTimeout(()=>z.remove(),200)}};
addEventListener('dragleave',e=>{if(!isFiles(e))return;if(--dzN<=0)hideDz()});
addEventListener('drop',async e=>{
  if(!isFiles(e))return;e.preventDefault();hideDz();
  const fs=[...e.dataTransfer.files],pdf=fs.find(f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name)),imgs=fs.filter(f=>f.type.startsWith('image/'));
  try{
    if(pdf){
      if(doc&&hdirty()&&!await TP.confirmDlg('¿Abrir otro PDF?','Tienes cambios sin guardar en el documento actual.','Abrir y descartar'))return;
      fname=pdf.name.replace(/\.pdf$/i,'');cur=0;ann=[];await load(new Uint8Array(await pdf.arrayBuffer()));
    }else if(imgs.length){
      if(doc){const r=Q('#ov').getBoundingClientRect(),inside=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
        for(const f of imgs)await TP.insertImage(f,inside?[(e.clientX-r.left)/S,(e.clientY-r.top)/S]:null)}
      else await imgs2pdf(imgs);
    }else toast('Suelta un PDF o imágenes. Para Word, Excel o PowerPoint usa "Office a PDF"');
  }catch(x){toast('No se pudo abrir lo que soltaste')}
});

/* ============ autoguardado y recuperación ============ */
const idb=()=>new Promise((res,rej)=>{const r=indexedDB.open('taller-pdf',1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();res(r.result)};r.onerror=()=>rej(r.error)});
const idbOp=async(m,...a)=>{const d=await idb();return new Promise((res,rej)=>{const t=d.transaction('s',m==='get'?'readonly':'readwrite'),q=t.objectStore('s')[m](...a);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})};
const serAnn=()=>ann.map(l=>l.map(a=>{const c=cl(a);if(a.img)c.img=a.img.toDataURL('image/png');if(a.cover&&a.cover.p)c.cover={...a.cover,p:a.cover.p.toDataURL('image/png')};return c}));
async function desAnn(s){
  const out=[];
  for(const l of s){const n=[];for(const a of l){if(typeof a.img==='string'){const im=await loadImg(a.img),c=document.createElement('canvas');c.width=im.width;c.height=im.height;c.getContext('2d').drawImage(im,0,0);a.img=c}if(a.cover&&typeof a.cover.p==='string'){const im=await loadImg(a.cover.p),c=document.createElement('canvas');c.width=im.width;c.height=im.height;c.getContext('2d').drawImage(im,0,0);a.cover.p=c}n.push(a)}out.push(n)}
  return out;
}
let lastKey='',hadRec=false;
setInterval(async()=>{
  try{
    if(!doc||window.TPloggingOut)return;
    if(!hdirty()){if(hadRec){hadRec=false;lastKey='';await idbOp('delete','last')}return}
    const key=hix+'|'+hist.length+'|'+(bytes?bytes.length:0);if(key===lastKey)return;lastKey=key;
    await idbOp('put',{name:fname,bytes,ann:serAnn(),cur,ts:Date.now()},'last');hadRec=true;
  }catch(e){}
},4000);
document.addEventListener('visibilitychange',async()=>{
  if(document.visibilityState!=='hidden'||window.TPloggingOut||!doc||!hdirty())return;
  try{await idbOp('put',{name:fname,bytes,ann:serAnn(),cur,ts:Date.now()},'last');hadRec=true}catch(e){}
});
setTimeout(async()=>{
  try{
    const r=await idbOp('get','last');if(!r||!r.bytes||doc)return;
    const min=Math.max(1,Math.round((Date.now()-r.ts)/60000)),ago=min<60?`hace ${min} min`:min<1440?`hace ${Math.round(min/60)} h`:`hace ${Math.round(min/1440)} d`;
    const ok=await TP.dialog('Recuperar trabajo sin guardar',`<p>Se cerró la página con cambios sin guardar en <b>${esc(r.name)}.pdf</b> (${ago}).</p>`,[{label:'Descartar',alt:1,value:false},{label:'Recuperar',value:true}]);
    if(!ok){await idbOp('delete','last');return}
    fname=r.name;cur=r.cur||0;ann=[];await load(r.bytes);
    ann=await desAnn(r.ann);if(ann.length!==doc.numPages)ann=Array.from({length:doc.numPages},(_, i)=>ann[i]||[]);
    paint();hreset();hsaved=-1;toast('Trabajo recuperado');
  }catch(e){}
},1700);
Q('#bSave').addEventListener('click',()=>setTimeout(async()=>{try{if(doc&&!hdirty()&&hadRec){hadRec=false;await idbOp('delete','last')}}catch(e){}},2500));
})();

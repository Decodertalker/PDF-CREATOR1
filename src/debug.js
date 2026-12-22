/* PDFCHAR — Registro de diagnóstico. Siempre activo (guarda solo los últimos movimientos, en memoria).
   No envía nada a ningún sitio: tú descargas el informe y decides si lo compartes. */
(()=>{
const TP=window.TP,Q=s=>document.querySelector(s);
const T0=performance.now(),MAX=900,EV=[],MARKS=[],OPT={text:false,img:true,show:false};
const log=(e,d)=>{EV.push({t:Math.round(performance.now()-T0),e,d});if(EV.length>MAX)EV.shift()};
const r1=v=>typeof v==='number'?Math.round(v*100)/100:v;
const sum=a=>{
  if(!a)return null;const o={t:a.t};
  ['x','y','w','h','s','tx','base','hs','f','b','i','k','hid','r','a'].forEach(k=>{if(a[k]!==undefined)o[k]=r1(a[k])});
  if(a.v!==undefined)o.vlen=String(a.v).length;if(OPT.text&&a.v!==undefined)o.v=a.v;
  if(a.c)o.c=a.c;
  if(a.cover){const c=a.cover;o.cover={x:r1(c.x),y:r1(c.y),w:r1(c.w),h:r1(c.h),c:c.c,patch:c.p?[c.p.width,c.p.height]:null}}
  if(a.img&&a.img.width)o.img=[a.img.width,a.img.height];
  if(a.o)o.pristine=pristine(a);
  return o;
};
const env=()=>{const c=$('#pdf'),o=$('#ov');return{
  app:'v2.15.3',ua:navigator.userAgent,dpr:devicePixelRatio,screen:[screen.width,screen.height],win:[innerWidth,innerHeight],zoomS:r1(S),
  pdfCanvas:c?[c.width,c.height,c.clientWidth,c.clientHeight]:null,ovCanvas:o?[o.width,o.height,o.clientWidth,o.clientHeight]:null,
  pdfjs:window.pdfjsLib&&pdfjsLib.version,pdflib:!!window.PDFLib,pages:doc?doc.numPages:0,cur,tool,secure:!!window.secure,
  det:{text:det.text.length,imgs:det.imgs.length},hist:[hix,hist.length],dirty:hdirty(),time:new Date().toISOString()}};
const state=()=>({env:env(),page:ann.map((l,i)=>({page:i,items:l.length,list:i===cur?l.map(sum):'(solo la página actual)'})),sels:sels.map(sum)});

/* ---- ganchos sobre el motor ---- */
const wrap=(name,f)=>{const o=window[name];if(typeof o!=='function')return;window[name]=function(...a){return f.call(this,o,a)}};
wrap('load',async function(o,a){log('load',{bytes:a[0]&&a[0].length,keep:!!a[1]});const r=await o.apply(this,a);log('loaded',{pages:doc&&doc.numPages});return r});
wrap('show',async function(o,a){const r=await o.apply(this,a);log('show',{cur,S:r1(S),dpr:devicePixelRatio,pdf:(()=>{const c=$('#pdf');return c?[c.width,c.height]:null})()});return r});
wrap('textToEdit',function(o,a){const t=a[0],r=o.apply(this,a);log('textToEdit',{src:{x:r1(t.x),base:r1(t.base),w:r1(t.w),s:r1(t.s),len:(t.str||'').length,f:t.f,b:t.b,i:t.i},res:sum(r)});return r});
wrap('extract',function(o,a){const r=o.apply(this,a);log('extractImage',{res:sum(r)});return r});
wrap('selectRect',function(o,a){const r=o.apply(this,a);log('selectRect',{rect:[r1(a[0].x),r1(a[0].y),r1(a[0].w),r1(a[0].h)],add:!!a[1],sels:sels.map(sum)});return r});
wrap('pick',function(o,a){const r=o.apply(this,a);log('pick',{at:[r1(a[0]),r1(a[1])],hit:sum(r)});return r});
wrap('del',function(o,a){const pre=sels.map(sum);const r=o.apply(this,a);log('del',{deleted:pre,after:ann[cur].filter(x=>x.hid).map(sum)});return r});
wrap('undo',function(o,a){const r=o.apply(this,a);log('undo',{hix,len:hist.length});return r});
wrap('redo',function(o,a){const r=o.apply(this,a);log('redo',{hix,len:hist.length});return r});
wrap('struct',function(o,a){log('struct',{});return o.apply(this,a)});
wrap('bake',async function(o,a){const t=performance.now(),r=await o.apply(this,a);log('bake',{ms:Math.round(performance.now()-t),rasterized:!!window.rasterized});return r});
addEventListener('error',e=>log('ERROR',{msg:String(e.message),src:String(e.filename||'').split('/').pop(),line:e.lineno}));
addEventListener('unhandledrejection',e=>log('ERROR',{msg:String(e.reason&&e.reason.message||e.reason)}));
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-tool],[data-act],[data-ui],[data-tab]');if(b)log('click',{tool:b.dataset.tool,act:b.dataset.act,ui:b.dataset.ui,tab:b.dataset.tab})},true);
addEventListener('keydown',e=>{if(/^(Delete|Backspace|Escape|Enter)$/.test(e.key)||((e.ctrlKey||e.metaKey)&&/^[zyaxcvdpf]$/i.test(e.key)))log('key',{k:e.key,ctrl:e.ctrlKey||e.metaKey,shift:e.shiftKey,alt:e.altKey})},true);
const ov=Q('#ov');
if(ov){
  ov.addEventListener('pointerdown',e=>{try{const[x,y]=pt(e);log('down',{x:r1(x),y:r1(y),b:e.button,shift:e.shiftKey,ctrl:e.ctrlKey,type:e.pointerType,tool,S:r1(S)})}catch(_){}},true);
  ov.addEventListener('pointerup',e=>{try{const[x,y]=pt(e);log('up',{x:r1(x),y:r1(y),drag:!!(drag&&(drag.mv?'move':drag.mq?'marquee':'other')),sels:sels.length})}catch(_){}},true);
}

/* ---- vista de depuración: dibuja los cuadros de relleno ---- */
paintHooks.push(x=>{
  if(!OPT.show)return;x.save();x.setLineDash([]);x.lineWidth=1.5/S;
  ann[cur].forEach(a=>{const c=a.cover||(a.hid?a:null);if(!c)return;x.fillStyle=a.hid?'rgba(0,160,255,.22)':'rgba(255,0,200,.18)';x.strokeStyle=a.hid?'#00a0ff':'#ff00c8';x.fillRect(c.x,c.y,c.w,c.h);x.strokeRect(c.x,c.y,c.w,c.h)});
  x.restore();
});

/* ---- medir qué tan visible es cada cuadro: compara el borde interior con el exterior ---- */
function composite(){
  const c=$('#pdf'),o=$('#ov');if(!c||!o)return null;const m=document.createElement('canvas');m.width=c.width;m.height=c.height;const x=m.getContext('2d');x.drawImage(c,0,0);x.drawImage(o,0,0,c.width,c.height);return m;
}
function edgeDiffs(m){
  const k=(devicePixelRatio||1)*S,x=m.getContext('2d'),out=[];
  const avg=(X,Y,W,H)=>{X=Math.max(0,Math.round(X));Y=Math.max(0,Math.round(Y));W=Math.min(m.width-X,Math.max(1,Math.round(W)));H=Math.min(m.height-Y,Math.max(1,Math.round(H)));if(W<1||H<1)return null;const d=x.getImageData(X,Y,W,H).data;let r=0,g=0,b=0,n=d.length/4;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2]}return[r/n,g/n,b/n]};
  ann[cur].forEach((a,idx)=>{
    const c=a.cover||(a.hid?a:null);if(!c)return;
    const X=c.x*k,Y=c.y*k,W=c.w*k,H=c.h*k,t=Math.max(2,Math.round(2*k));
    const sides=[[avg(X,Y,W,t),avg(X,Y-t,W,t)],[avg(X,Y+H-t,W,t),avg(X,Y+H,W,t)],[avg(X,Y,t,H),avg(X-t,Y,t,H)],[avg(X+W-t,Y,t,H),avg(X+W,Y,t,H)]];
    const ds=sides.map(([i,o])=>i&&o?(Math.abs(i[0]-o[0])+Math.abs(i[1]-o[1])+Math.abs(i[2]-o[2]))/3:null).filter(v=>v!==null);
    if(!ds.length)return;out.push({idx,kind:a.t,hid:!!a.hid,cover:[r1(c.x),r1(c.y),r1(c.w),r1(c.h)],color:c.c,patch:c.p?[c.p.width,c.p.height]:null,edge:{max:r1(Math.max(...ds)),avg:r1(ds.reduce((p,q)=>p+q,0)/ds.length)},visible:Math.max(...ds)>4});
  });
  return out;
}
const toJpg=(m,w=1600)=>{const k=Math.min(1,w/m.width),o=document.createElement('canvas');o.width=Math.round(m.width*k);o.height=Math.round(m.height*k);o.getContext('2d').drawImage(m,0,0,o.width,o.height);return o.toDataURL('image/jpeg',.88)};
function mark(note){
  if(!doc){toast('Abre un PDF primero');return}
  const sv={s:sels,h:hov,show:OPT.show};sels=[];hov=null;OPT.show=false;paint();
  const clean=composite(),ed=edgeDiffs(clean);
  OPT.show=true;paint();const dbg=composite();
  const rec={n:MARKS.length+1,at:Math.round(performance.now()-T0),note:note||'',state:state(),edges:ed,img:OPT.img?toJpg(clean):null,imgCovers:OPT.img?toJpg(dbg):null};
  OPT.show=sv.show;sels=sv.s;hov=sv.h;paint();
  MARKS.push(rec);if(MARKS.length>6)MARKS.shift();log('MARK',{n:rec.n,visibleBoxes:ed.filter(e=>e.visible).length});
  toast(`Momento marcado (${ed.filter(e=>e.visible).length} cuadro${ed.filter(e=>e.visible).length===1?'':'s'} visible${ed.filter(e=>e.visible).length===1?'':'s'})`);
  return rec;
}
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==='l'){e.preventDefault();mark('atajo')}});

async function download(){
  if(!MARKS.length&&doc)mark('automático al exportar');
  const z=new JSZip(),rep={generado:new Date().toISOString(),opciones:{...OPT},ahora:doc?state():null,marcas:MARKS.map(m=>({n:m.n,at:m.at,note:m.note,state:m.state,edges:m.edges})),eventos:EV};
  z.file('informe.json',JSON.stringify(rep,null,1));
  MARKS.forEach(m=>{if(m.img)z.file(`marca${m.n}_pagina.jpg`,m.img.split(',')[1],{base64:true});if(m.imgCovers)z.file(`marca${m.n}_cuadros.jpg`,m.imgCovers.split(',')[1],{base64:true})});
  z.file('LEEME.txt','Informe de diagnóstico de PDFCHAR.\ninforme.json: eventos recientes y estado de cada cuadro de relleno.\nmarcaN_pagina.jpg: la página tal como se ve. marcaN_cuadros.jpg: igual, con los cuadros de relleno resaltados (magenta = de un texto movido/editado, azul = de un texto borrado).\n'+(OPT.text?'Incluye el texto del documento.':'No incluye el texto del documento (solo su longitud).'));
  await save(await z.generateAsync({type:'blob'}),'diagnostico-pdfchar.zip');
}

TP.UI.diag=async()=>{
  const body=`<p style="margin:0 0 10px">El registro funciona solo y guarda tus últimos movimientos (en tu navegador, no se envía a ningún sitio).</p>
   <ol style="margin:0 0 12px;padding-left:20px;line-height:1.5"><li>Haz lo que provoca el cuadro (mover o borrar un texto).</li><li>Cuando lo veas, pulsa <b>Marcar momento</b> (o <kbd>Ctrl</kbd>+<kbd>Mayús</kbd>+<kbd>L</kbd>).</li><li>Pulsa <b>Descargar informe</b> y envíamelo.</li></ol>
   <label class="chk"><input type="checkbox" id="dgShow"> Resaltar los cuadros de relleno en la página</label>
   <label class="chk"><input type="checkbox" id="dgImg" checked> Incluir imágenes de la página en el informe</label>
   <label class="chk"><input type="checkbox" id="dgTxt"> Incluir el texto del documento (puede ser sensible)</label>
   <p class="note" id="dgInfo"></p>
   <div class="ocr-act"><button class="chip" data-d="mark">Marcar momento</button><button class="chip" data-d="get">Descargar informe</button><button class="chip" data-d="clr">Borrar registro</button></div>`;
  TP.dialog('Diagnóstico',body,[{label:'Cerrar',value:true}],bg=>{
    const $=s=>bg.querySelector(s),info=()=>$('#dgInfo').textContent=`${EV.length} eventos y ${MARKS.length} momento${MARKS.length===1?'':'s'} marcado${MARKS.length===1?'':'s'}.`;
    $('#dgShow').checked=OPT.show;$('#dgImg').checked=OPT.img;$('#dgTxt').checked=OPT.text;info();
    $('#dgShow').onchange=e=>{OPT.show=e.target.checked;paint()};$('#dgImg').onchange=e=>OPT.img=e.target.checked;$('#dgTxt').onchange=e=>OPT.text=e.target.checked;
    bg.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{const d=b.dataset.d;if(d==='mark'){mark('desde el panel');info()}else if(d==='get'){await download()}else{EV.length=0;MARKS.length=0;info()}});
  });
};
log('start',{app:'v2.15.3',ua:navigator.userAgent});
window.TPDebug={log,mark,state,env,EV,MARKS,OPT};
})();

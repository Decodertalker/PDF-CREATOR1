/* Motor de objetos del editor: párrafos, selección, manijas, portapapeles, búsqueda, firma y herramientas de página. */
const FONT=s=>s+'px Helvetica,Arial,sans-serif',lns=a=>a.v.split('\n'),lhh=a=>a.lh||a.s*1.2;
const tH=t=>(t.n-1)*t.lh+t.s*1.25,inBlock=(t,x,y)=>x>=t.x-2&&x<=t.x+t.w+2&&y>=t.base-t.s&&y<=t.base+(t.n-1)*t.lh+t.s*.3;
let clip=[],redoSt=[],hits=[],hitI=-1;

/* ---------- Detección: párrafos e imágenes ---------- */
async function detect(p,v1){
  det={text:[],imgs:[]};
  try{
    const U=pdfjsLib.Util,tc=await p.getTextContent(),ls=[],segs=[];
    tc.items.filter(it=>it.str&&it.str.trim()).map(it=>{const m=U.transform(v1.transform,it.transform);return{t:it.str,x:m[4],y:m[5],w:it.width,s:Math.hypot(m[2],m[3])}})
      .sort((a,b)=>a.y-b.y||a.x-b.x).forEach(t=>{const l=ls.find(l=>Math.abs(l.y-t.y)<t.s*.45);l?l.it.push(t):ls.push({y:t.y,s:t.s,it:[t]})});
    const mk=(g,l)=>({y:l.y,s:l.s,x:g[0].x,w:g[g.length-1].x+g[g.length-1].w-g[0].x,str:g.map(t=>t.t).join(' ').replace(/\s+/g,' ').trim()});
    ls.forEach(l=>{l.it.sort((a,b)=>a.x-b.x);let g=[l.it[0]];
      for(let i=1;i<l.it.length;i++){const q=l.it[i-1],t=l.it[i];if(t.x-(q.x+q.w)>t.s*2.5){segs.push(mk(g,l));g=[]}g.push(t)}
      segs.push(mk(g,l))});
    segs.sort((a,b)=>a.y-b.y||a.x-b.x).forEach(l=>{
      const b=det.text.find(b=>{const gap=l.y-b.last.y;return gap>b.s*.9&&gap<b.s*1.9&&Math.abs(l.x-b.x)<l.s*1.5&&Math.abs(l.s-b.s)<b.s*.12&&b.lw>=b.w*.7});
      if(b){b.lines.push(l.str);b.last=l;b.lw=l.w;b.w=Math.max(b.w,l.w);b.x=Math.min(b.x,l.x)}
      else det.text.push({x:l.x,base:l.y,s:l.s,w:l.w,lw:l.w,lines:[l.str],last:l});
    });
    det.text.forEach(t=>{t.n=t.lines.length;t.lh=t.n>1?(t.last.y-t.base)/(t.n-1):t.s*1.2;t.str=t.lines.join(' ')});
    const ol=await p.getOperatorList(),O=pdfjsLib.OPS,im=[O.paintImageXObject,O.paintInlineImageXObject,O.paintImageMaskXObject,O.paintJpegXObject];
    let ctm=[1,0,0,1,0,0];const st=[];
    ol.fnArray.forEach((fn,i)=>{
      if(fn===O.save)st.push(ctm);else if(fn===O.restore)ctm=st.pop()||[1,0,0,1,0,0];
      else if(fn===O.transform)ctm=U.transform(ctm,ol.argsArray[i]);
      else if(im.includes(fn)){
        const m=U.transform(v1.transform,ctm),xs=[m[4],m[4]+m[0],m[4]+m[2],m[4]+m[0]+m[2]],ys=[m[5],m[5]+m[1],m[5]+m[3],m[5]+m[1]+m[3]],
          x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
        if(w>6&&h>6)det.imgs.push({x,y,w,h});
      }
    });
  }catch(e){}
}

/* ---------- Geometría de objetos ---------- */
function tw(a){const x=$('#ov').getContext('2d');x.save();x.font=FONT(a.s);const w=Math.max(0,...lns(a).map(l=>x.measureText(l).width));x.restore();return w}
function bbox(a){
  if(a.t==='text')return{x:a.x,y:a.y,w:Math.max(tw(a),8),h:(lns(a).length-1)*lhh(a)+a.s*1.2};
  if(a.t==='edit')return{x:a.tx,y:a.base-a.s*.95,w:Math.max(tw(a),8),h:(lns(a).length-1)*lhh(a)+a.s*1.25};
  if(a.t==='pen'){const xs=a.pts.map(p=>p[0]),ys=a.pts.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);return{x:x-a.w,y:y-a.w,w:Math.max(...xs)-x+2*a.w,h:Math.max(...ys)-y+2*a.w}}
  return{x:a.x,y:a.y,w:a.w,h:a.h};
}
function scaleA(a,k){
  const b=bbox(a),cx=b.x+b.w/2,cy=b.y+b.h/2;
  if(a.t==='pen'){a.pts.forEach(p=>{p[0]=cx+(p[0]-cx)*k;p[1]=cy+(p[1]-cy)*k});a.w*=k}
  else if(a.t==='text'||a.t==='edit'){a.s*=k;if(a.lh)a.lh*=k;if(a.bw)a.bw*=k}
  else{a.w*=k;a.h*=k;a.x=cx-a.w/2;a.y=cy-a.h/2}
}
const snap=a=>({b:bbox(a),s:a.s,lh:a.lh,bw:a.bw,base:a.base,pts:a.pts&&a.pts.map(p=>[...p])});
function doResize(d,x,y){
  const a=d.a,o=d.o,b=o.b,c=[[b.x,b.y],[b.x+b.w,b.y],[b.x+b.w,b.y+b.h],[b.x,b.y+b.h]],an=c[(d.i+2)%4],lock=a.t!=='rect'&&a.t!=='pen';let nb;
  if(lock){const k=Math.max(.05,Math.abs(x-an[0])/b.w),w=b.w*k,h=b.h*k;nb={x:x>=an[0]?an[0]:an[0]-w,y:y>=an[1]?an[1]:an[1]-h,w,h}}
  else nb={x:Math.min(an[0],x),y:Math.min(an[1],y),w:Math.max(4,Math.abs(x-an[0])),h:Math.max(4,Math.abs(y-an[1]))};
  const fx=nb.w/b.w,fy=nb.h/b.h;
  if(a.t==='pen')a.pts=o.pts.map(p=>[nb.x+(p[0]-b.x)*fx,nb.y+(p[1]-b.y)*fy]);
  else if(a.t==='text'||a.t==='edit'){a.s=Math.max(4,o.s*fx);if(o.lh)a.lh=o.lh*fx;if(o.bw)a.bw=o.bw*fx;if(a.t==='text'){a.x=nb.x;a.y=nb.y}else{a.tx=nb.x;a.base=nb.y+(o.base-b.y)*fx}}
  else{a.x=nb.x;a.y=nb.y;a.w=nb.w;a.h=nb.h}
}

/* ---------- Dibujo ---------- */
function paint(extra){
  const o=$('#ov'),x=o.getContext('2d'),k=(devicePixelRatio||1)*S;
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,o.width,o.height);x.setTransform(k,0,0,k,0,0);x.lineCap=x.lineJoin='round';
  hits.forEach((h,i)=>{if(h.pg!==cur)return;x.fillStyle=i===hitI?'rgba(255,140,0,.55)':'rgba(255,230,0,.45)';x.fillRect(h.x,h.y,h.w,h.h)});
  [...(ann[cur]||[]),...(extra?[extra]:[])].forEach(a=>{
    x.fillStyle=x.strokeStyle=a.c;
    if(a.t==='edit'){const v=a.cover;if(v){x.fillStyle=v.c;x.fillRect(v.x,v.y,v.w,v.h)}x.fillStyle=a.c;x.font=FONT(a.s);x.textBaseline='alphabetic';lns(a).forEach((l,i)=>x.fillText(l,a.tx,a.base+i*lhh(a)))}
    else if(a.t==='pic'){const v=a.cover;if(v){x.fillStyle=v.c;x.fillRect(v.x,v.y,v.w,v.h)}x.drawImage(a.img,a.x,a.y,a.w,a.h)}
    else if(a.t==='rect'){x.globalAlpha=a.a;x.fillRect(a.x,a.y,a.w,a.h);x.globalAlpha=1}
    else if(a.t==='pen'){x.lineWidth=a.w;x.beginPath();a.pts.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.stroke()}
    else{x.font=FONT(a.s);x.textBaseline='top';lns(a).forEach((l,i)=>x.fillText(l,a.x,a.y+i*lhh(a)))}
  });
  x.lineWidth=1;
  const tb=t=>x.strokeRect(t.x,t.base-t.s*.95,t.w,tH(t));
  if(tool==='etext'){x.strokeStyle='rgba(225,64,22,.6)';det.text.forEach(tb)}
  if(tool==='move'){x.strokeStyle='#0a7c42';x.setLineDash([4,3]);det.imgs.filter(i=>!usedImg(i)).forEach(i=>x.strokeRect(i.x,i.y,i.w,i.h));x.setLineDash([]);x.strokeStyle='rgba(225,64,22,.35)';det.text.filter(t=>!usedTxt(t)).forEach(tb)}
  sels.forEach(a=>{const b=bbox(a);x.strokeStyle='#e14016';x.lineWidth=2;x.setLineDash([]);x.strokeRect(b.x,b.y,b.w,b.h)});
  const c=hdl();if(c&&tool==='move'){const h=10/S;c.forEach(p=>{x.fillStyle='#fff';x.strokeStyle='#e14016';x.lineWidth=2;x.fillRect(p[0]-h/2,p[1]-h/2,h,h);x.strokeRect(p[0]-h/2,p[1]-h/2,h,h)})}
  if(drag&&drag.mq){const r=[Math.min(drag.x0,drag.x1),Math.min(drag.y0,drag.y1),Math.abs(drag.x1-drag.x0),Math.abs(drag.y1-drag.y0)];x.fillStyle='rgba(225,64,22,.08)';x.strokeStyle='#e14016';x.lineWidth=1;x.setLineDash([5,3]);x.fillRect(...r);x.strokeRect(...r);x.setLineDash([])}
}

/* ---------- Exportar ---------- */
async function bake(){
  const d=await PDFLib.PDFDocument.load(bytes),f=await d.embedFont(PDFLib.StandardFonts.Helvetica),pgs=d.getPages(),imgs=new Map();
  for(const l of ann)for(const a of l)if(a.t==='pic'){const u=a.img.toDataURL('image/png');imgs.set(a,await d.embedPng(Uint8Array.from(atob(u.split(',')[1]),c=>c.charCodeAt(0))))}
  ann.forEach((list,i)=>{const pg=pgs[i],H=pg.getHeight();list.forEach(a=>{
    const v=a.cover;if(v)pg.drawRectangle({x:v.x,y:H-v.y-v.h,width:v.w,height:v.h,color:rgb(v.c)});
    if(a.t==='edit')lns(a).forEach((l,j)=>{if(l.trim())pg.drawText(clean(l),{x:a.tx,y:H-a.base-j*lhh(a),size:a.s,font:f,color:rgb(a.c)})});
    else if(a.t==='pic')pg.drawImage(imgs.get(a),{x:a.x,y:H-a.y-a.h,width:a.w,height:a.h});
    else if(a.t==='text')lns(a).forEach((l,j)=>{if(l.trim())pg.drawText(clean(l),{x:a.x,y:H-a.y-a.s*.8-j*lhh(a),size:a.s,font:f,color:rgb(a.c)})});
    else if(a.t==='rect')pg.drawRectangle({x:a.x,y:H-a.y-a.h,width:a.w,height:a.h,color:rgb(a.c),opacity:a.a});
    else for(let k=1;k<a.pts.length;k++)pg.drawLine({start:{x:a.pts[k-1][0],y:H-a.pts[k-1][1]},end:{x:a.pts[k][0],y:H-a.pts[k][1]},thickness:a.w,color:rgb(a.c),lineCap:1});
  })});
  return d;
}

/* ---------- Edición de texto por párrafos ---------- */
function wrapText(v,s,maxW){
  const x=$('#ov').getContext('2d'),out=[];x.save();x.font=FONT(s);maxW=Math.max(maxW,s*3);
  v.split('\n').forEach(par=>{let line='';par.split(/ +/).forEach(w=>{const t=line?line+' '+w:w;if(line&&x.measureText(t).width>maxW){out.push(line);line=w}else line=t});out.push(line)});
  x.restore();return out.join('\n');
}
function inputAt(x,y,h,w,s,c,val,done,multi){
  const i=document.createElement(multi?'textarea':'input');i.className='tb';i.value=val;
  i.style.cssText=`left:${x*S}px;top:${y*S}px;width:${w*S}px;${multi?'min-height:':'height:'}${h*S}px;font-size:${s*S}px;color:${c};box-sizing:border-box`;
  $('#wrap').append(i);const fit=()=>{if(multi){i.style.height='auto';i.style.height=i.scrollHeight+'px'}};
  setTimeout(()=>{i.focus();i.select();fit()},0);i.oninput=fit;let d=false;
  const fin=()=>{if(d)return;d=true;const v=i.value;i.remove();done(v)};
  i.onblur=fin;i.onkeydown=e=>{if(e.key==='Escape'){i.value=val;fin()}else if(e.key==='Enter'&&(!multi||e.ctrlKey||e.metaKey)){e.preventDefault();fin()}};
}
function textToEdit(t){
  const top=t.base-t.s*.95,hh=tH(t),bg=bgAround(t.x,top,t.w,hh),
    a={t:'edit',cover:{x:t.x-1.5,y:top-1,w:t.w+3,h:hh+2,c:bg},tx:t.x,base:t.base,s:t.s,lh:t.lh,bw:t.w,c:inkIn(t.x,top,t.w,hh,bg),v:t.lines.join('\n'),k:tkey(t)};
  ann[cur].push(a);return a;
}
function editText(x,y){
  const ah=[...ann[cur]].reverse().find(a=>{if(a.t!=='edit'&&a.t!=='text')return;const b=bbox(a);return x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h});
  if(ah){const b=bbox(ah),E=ah.t==='edit';
    return inputAt(b.x,b.y,b.h,Math.max(b.w+40/S,E?(ah.bw||b.w)+10/S:0),ah.s,ah.c,E?ah.v.replace(/\n/g,' '):ah.v,v=>{ah.v=E?wrapText(v,ah.s,ah.bw||b.w+4):v;paint()},true)}
  const t=det.text.find(t=>inBlock(t,x,y));
  if(!t)return toast('Toca directamente sobre un párrafo del PDF');
  const top=t.base-t.s*.95;
  inputAt(t.x,top,tH(t),t.w+40/S,t.s,inkIn(t.x,top,t.w,tH(t),bgAround(t.x,top,t.w,tH(t))),t.str,v=>{if(v===t.str)return;const a=textToEdit(t);a.v=wrapText(v,t.s,t.w+4);paint()},true);
}

/* ---------- Selección ---------- */
function hdl(){if(sels.length!==1)return null;const b=bbox(sels[0]);return[[b.x,b.y],[b.x+b.w,b.y],[b.x+b.w,b.y+b.h],[b.x,b.y+b.h]]}
function pick(x,y){
  const a=[...ann[cur]].reverse().find(a=>{const b=bbox(a),p=a.t==='pen'?6:3;return x>=b.x-p&&x<=b.x+b.w+p&&y>=b.y-p&&y<=b.y+b.h+p});
  if(a)return a;
  const im=det.imgs.find(i=>!usedImg(i)&&x>=i.x&&x<=i.x+i.w&&y>=i.y&&y<=i.y+i.h);
  if(im)return extract(im);
  const t=det.text.find(t=>!usedTxt(t)&&inBlock(t,x,y));return t?textToEdit(t):null;
}
function moveDown(e,x,y){
  const c=hdl();
  if(c){const i=c.findIndex(p=>Math.hypot(p[0]-x,p[1]-y)<14/S);
    if(i>=0){drag={rs:1,i,a:sels[0],o:snap(sels[0]),sx:e.clientX,sy:e.clientY};ov.setPointerCapture(e.pointerId);return}}
  const a=pick(x,y),add=e.shiftKey||e.ctrlKey||e.metaKey;
  if(a){
    if(add){const i=sels.indexOf(a);if(i>=0){sels.splice(i,1);return paint()}sels.push(a)}
    else if(!sels.includes(a))sels=[a];
    drag={mv:1,lx:x,ly:y};
  }else{if(!add)sels=[];drag={mq:1,x0:x,y0:y,x1:x,y1:y,add}}
  drag.sx=e.clientX;drag.sy=e.clientY;ov.setPointerCapture(e.pointerId);
  if(e.pointerType!=='mouse'){clearTimeout(lp);lp=setTimeout(()=>{if(drag&&!drag.moved){drag=null;openMenu(e.clientX,e.clientY);paint()}},550)}
  paint();
}
function selectRect(r,add){
  const hit=ann[cur].filter(a=>{const b=bbox(a);return b.x<r.x+r.w&&b.x+b.w>r.x&&b.y<r.y+r.h&&b.y+b.h>r.y}),inR=(px,py)=>px>=r.x&&px<=r.x+r.w&&py>=r.y&&py<=r.y+r.h;
  det.imgs.filter(i=>!usedImg(i)&&inR(i.x+i.w/2,i.y+i.h/2)).forEach(i=>{const a=extract(i);if(a)hit.push(a)});
  det.text.filter(t=>!usedTxt(t)&&inR(t.x+t.w/2,t.base+(t.n-1)*t.lh/2)).forEach(t=>hit.push(textToEdit(t)));
  sels=add?[...new Set([...sels,...hit])]:hit;
}

/* ---------- Portapapeles, deshacer y rehacer ---------- */
const cloneA=a=>{const c={...a,k:undefined,cover:undefined};if(a.pts)c.pts=a.pts.map(p=>[...p]);return c};
function copy(){clip=sels.map(cloneA);if(clip.length)toast('Copiado')}
function paste(){if(!clip.length)return;const n=clip.map(a=>{const c=cloneA(a);shift(c,16,16);ann[cur].push(c);return c});clip=n.map(cloneA);sels=n;paint()}
function cut(){copy();del()}
function undo(){const a=ann[cur].pop();if(a)redoSt.push([cur,a]);sels=[];paint()}
async function redo(){const r=redoSt.pop();if(!r)return;if(r[0]!==cur){cur=r[0];await show()}ann[cur].push(r[1]);paint()}
function openMenu(cx,cy){
  closeMenu();const m=document.createElement('div'),n=sels.length;m.id='cm';
  const it=(t,f,on=true)=>{const b=document.createElement('button');b.textContent=t;b.disabled=!on;b.onclick=()=>{closeMenu();f()};m.append(b)},hr=()=>m.append(document.createElement('hr'));
  it('Copiar',copy,n>0);it('Cortar',cut,n>0);it('Pegar',paste,clip.length>0);it('Duplicar',dup,n>0);it('Eliminar',del,n>0);hr();
  it(n>1?`Agrandar (${n} objetos)`:'Agrandar',()=>grp(1.1),n>0);it('Reducir',()=>grp(1/1.1),n>0);hr();
  it('Seleccionar todo',selAll);it('Deshacer',undo,ann[cur].length>0);it('Rehacer',redo,redoSt.length>0);
  document.body.append(m);
  const r=m.getBoundingClientRect();m.style.left=Math.max(4,Math.min(cx,innerWidth-r.width-8))+'px';m.style.top=Math.max(4,Math.min(cy,innerHeight-r.height-8))+'px';
}
addEventListener('keydown',e=>{
  if(!doc)return;const m=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
  if(m&&k==='f'){e.preventDefault();return openFind()}
  if(/INPUT|TEXTAREA/.test(document.activeElement.tagName))return;
  if(k==='escape'){sels=[];closeMenu();paint()}
  else if(m&&k==='a'){e.preventDefault();selAll()}
  else if(m&&k==='z'&&!e.shiftKey){e.preventDefault();undo()}
  else if(m&&(k==='y'||(k==='z'&&e.shiftKey))){e.preventDefault();redo()}
  else if(m&&k==='c')copy();
  else if(m&&k==='x'){e.preventDefault();cut()}
  else if(m&&k==='v'){e.preventDefault();paste()}
  else if(m&&k==='d'){e.preventDefault();dup()}
  else if(sels.length&&(k==='delete'||k==='backspace')){e.preventDefault();del()}
  else if(sels.length&&e.key.startsWith('Arrow')){e.preventDefault();const s=e.shiftKey?10:1,v={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,-s],ArrowDown:[0,s]}[e.key];sels.forEach(a=>shift(a,v[0],v[1]));paint()}
});
$('#stage').addEventListener('wheel',e=>{if(!e.ctrlKey||!doc)return;e.preventDefault();zm=Math.max(.5,Math.min(2.5,zm*(e.deltaY<0?1.1:1/1.1)));clearTimeout(window._wz);window._wz=setTimeout(show,120)},{passive:false});

/* ---------- Propiedades del objeto seleccionado ---------- */
function applySel(k){
  sels.forEach(a=>{if(a.t==='pic'||(a.t==='rect'&&a.k))return;
    if(k==='c')a.c=color;
    else if(k==='s'&&(a.t==='text'||a.t==='edit')){if(a.lh)a.lh=a.lh/a.s*tsize;a.s=tsize}
    else if(k==='w'&&a.t==='pen')a.w=sw;
    else if(k==='o'&&a.t==='rect')a.a=+$('#ro').value/100});
  paint();
}
$$('#sw button').forEach(b=>b.addEventListener('click',()=>applySel('c')));
ci.addEventListener('input',()=>applySel('c'));
$('#rs').addEventListener('input',()=>applySel('s'));$('#rw').addEventListener('input',()=>applySel('w'));
$('#ro').addEventListener('input',e=>{$('#vo').textContent=e.target.value;applySel('o')});

/* ---------- Buscar ---------- */
function openFind(){if(!doc)return need();$('#fb').hidden=false;$('#fq').focus();$('#fq').select()}
async function find(q){
  hits=[];hitI=-1;q=q.trim().toLowerCase();
  if(q.length>1){const U=pdfjsLib.Util;
    for(let i=1;i<=doc.numPages;i++){
      const p=await doc.getPage(i),v=p.getViewport({scale:1}),tc=await p.getTextContent();
      tc.items.forEach(it=>{const s=it.str.toLowerCase();let from=0,j;if(!s)return;
        while((j=s.indexOf(q,from))>=0){const m=U.transform(v.transform,it.transform),h=Math.hypot(m[2],m[3]);hits.push({pg:i-1,x:m[4]+it.width*j/s.length,y:m[5]-h*.85,w:it.width*q.length/s.length,h:h*1.1});from=j+q.length}});
    }}
  goHit(0);
}
async function goHit(n){
  const N=hits.length;$('#fc').textContent=N?'':($('#fq').value.trim().length>1?'0':'');
  if(!N){hitI=-1;return paint()}
  hitI=((n%N)+N)%N;const h=hits[hitI];$('#fc').textContent=(hitI+1)+'/'+N;
  if(h.pg!==cur){cur=h.pg;await show()}paint();
  $('#stage').scrollTo({top:Math.max(0,$('#wrap').offsetTop+h.y*S-120),behavior:'smooth'});
}
$('#fq').addEventListener('input',()=>{clearTimeout(window._fz);window._fz=setTimeout(()=>find($('#fq').value),250)});
$('#fq').addEventListener('keydown',e=>{if(e.key==='Enter')goHit(hitI+(e.shiftKey?-1:1));if(e.key==='Escape')$('#fx').click()});
$('#fn').onclick=()=>goHit(hitI+1);$('#fp').onclick=()=>goHit(hitI-1);
$('#fx').onclick=()=>{$('#fb').hidden=true;hits=[];hitI=-1;paint()};

/* ---------- Firma ---------- */
function openSign(){
  if(need())return;
  const bg=document.createElement('div');bg.id='sgbg';
  bg.innerHTML='<div id="sg"><h3>Dibuja tu firma</h3><canvas id="sgc" width="640" height="240"></canvas><div class="row"><button class="btn alt" id="sgx">Cancelar</button><button class="btn alt" id="sgl">Limpiar</button><button class="btn" id="sgu">Usar firma</button></div></div>';
  document.body.append(bg);
  const c=$('#sgc'),x=c.getContext('2d');x.lineWidth=4;x.lineCap=x.lineJoin='round';x.strokeStyle='#0d0f14';let dn=false;
  const pp=e=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]};
  try{const s=localStorage.getItem('tp-firma');if(s){const im=new Image();im.onload=()=>{const k=Math.min(c.width/im.width,c.height/im.height,1);x.drawImage(im,(c.width-im.width*k)/2,(c.height-im.height*k)/2,im.width*k,im.height*k)};im.src=s}}catch(e){}
  c.onpointerdown=e=>{dn=true;c.setPointerCapture(e.pointerId);const[a,b]=pp(e);x.beginPath();x.moveTo(a,b);x.lineTo(a+.1,b+.1);x.stroke()};
  c.onpointermove=e=>{if(!dn)return;const[a,b]=pp(e);x.lineTo(a,b);x.stroke()};c.onpointerup=()=>{dn=false};
  $('#sgx').onclick=()=>bg.remove();$('#sgl').onclick=()=>x.clearRect(0,0,c.width,c.height);
  $('#sgu').onclick=()=>{
    const d=x.getImageData(0,0,c.width,c.height).data;let x0=c.width,y0=c.height,x1=0,y1=0;
    for(let i=0;i<d.length;i+=4)if(d[i+3]>20){const p=i/4,px=p%c.width,py=(p/c.width)|0;x0=Math.min(x0,px);x1=Math.max(x1,px);y0=Math.min(y0,py);y1=Math.max(y1,py)}
    if(x1<=x0)return toast('Dibuja tu firma primero');
    const o=document.createElement('canvas');o.width=x1-x0+8;o.height=y1-y0+8;o.getContext('2d').drawImage(c,x0-4,y0-4,o.width,o.height,0,0,o.width,o.height);
    try{localStorage.setItem('tp-firma',o.toDataURL('image/png'))}catch(e){}
    const w=150,h=w*o.height/o.width,a={t:'pic',x:(base_w()-w)/2,y:base_h()*.6,w,h,img:o};
    ann[cur].push(a);sels=[a];bg.remove();$('[data-tool=move]').click();sels=[a];paint();toast('Arrastra la firma a su lugar');
  };
}

/* ---------- Herramientas de página ---------- */
A.find=openFind;A.sign=openSign;
A.extract=async()=>{if(need())return;const d=await bake(),n=await PDFLib.PDFDocument.create();(await n.copyPages(d,[cur])).forEach(p=>n.addPage(p));await save(await n.save(),`${fname}-pag${cur+1}.pdf`)};
A.nums=()=>struct(async d=>{const f=await d.embedFont(PDFLib.StandardFonts.Helvetica),n=d.getPageCount();d.getPages().forEach((p,i)=>{const s=`${i+1} / ${n}`;p.drawText(s,{x:p.getWidth()/2-f.widthOfTextAtSize(s,10)/2,y:20,size:10,font:f,color:PDFLib.rgb(.3,.3,.3)})})});
A.wm=()=>{if(need())return;sheet('Marca de agua','CONFIDENCIAL',false,'Aplicar',async t=>{t=clean(t).replace(/\n/g,' ').trim();if(!t)return;
  await struct(async d=>{const f=await d.embedFont(PDFLib.StandardFonts.HelveticaBold);
    d.getPages().forEach(p=>{const W=p.getWidth(),H=p.getHeight(),s=Math.min(90,Math.hypot(W,H)*.7/f.widthOfTextAtSize(t,1)),w=f.widthOfTextAtSize(t,s);
      p.drawText(t,{x:W/2-w/2*.7071,y:H/2-w/2*.7071,size:s,font:f,color:PDFLib.rgb(.55,.55,.55),opacity:.3,rotate:PDFLib.degrees(45)})})})})};

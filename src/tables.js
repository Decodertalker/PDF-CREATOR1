/* Tablas del PDF: reconoce los recuadros tipo Excel de la página y deja agregar / quitar filas y columnas.
   Al primer cambio la tabla se "congela": se tapa la original y se redibuja con líneas, rellenos y textos editables
   (objetos normales: se pueden mover, deshacer y se guardan en el PDF). La estructura se guarda en un objeto
   invisible (tm) para poder volver a editarla. */
(()=>{
const C=()=>window.TPConvert,J=o=>JSON.parse(JSON.stringify(o)),uid=()=>'tb'+Math.random().toString(36).slice(2,8);
const AX={row:{p:'r',s:'rs',g:'ys',lo:'bt',hi:'bb',q:'c',qs:'cs',qg:'xs',qlo:'bl',qhi:'br'},col:{p:'c',s:'cs',g:'xs',lo:'bl',hi:'br',q:'r',qs:'rs',qg:'ys',qlo:'bt',qhi:'bb'}};
const mc=document.createElement('canvas').getContext('2d'),cellRect=(m,k)=>({x0:m.xs[k.c],x1:m.xs[k.c+k.cs],y0:m.ys[k.r],y1:m.ys[k.r+k.rs]});
const TT={last:null,show:false,det:{doc:null,p:{},v:{}}};
window.TPTables=TT;TT.grid=()=>grid();

/* ---------- detección en la página actual ---------- */
function detect(){
  const d=TT.det;if(d.doc!==doc){d.doc=doc;d.p={};d.v={}}
  const pg=cur;
  if(!d.p[pg]&&C())d.p[pg]=C().analyze(doc,pg+1).then(m=>{d.v[pg]=m;return m}).catch(e=>{d.v[pg]=null;try{TPDebug.log('tabla-detect',{m:String(e&&e.message||e)})}catch(x){}return null});
  return d.p[pg]||Promise.resolve(null);
}
const detected=()=>(TT.det.doc===doc&&TT.det.v[cur])||null;

/* rejilla para redimensionar: solo trazos OSCUROS, así un relleno de color (verde oliva, gris) no se confunde con un borde */
const GR={doc:null,p:{},v:{}};
async function findGrid(doc_,pg){
  const p=await doc_.getPage(pg+1),K=3,v=p.getViewport({scale:K}),c=document.createElement('canvas');c.width=Math.round(v.width);c.height=Math.round(v.height);
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);await p.render({canvasContext:x,viewport:v}).promise;
  const W=c.width,H=c.height,d=x.getImageData(0,0,W,H).data,dk=new Uint8Array(W*H);
  for(let i=0,j=0;j<dk.length;i+=4,j++)dk[j]=.3*d[i]+.59*d[i+1]+.11*d[i+2]<110?1:0;
  const lines=(n,m,at)=>{const bands=[],open=[];
    for(let y=0;y<n;y++){let s=-1;for(let i=0;i<=m;i++){const on=i<m&&at(i,y);if(on){if(s<0)s=i}else if(s>=0){if(i-s>=14*K){
      let b=open.find(b=>b.last>=y-1&&Math.min(b.e,i)-Math.max(b.s,s)>.6*Math.min(b.e-b.s,i-s));
      if(b){b.last=y;b.s=Math.min(b.s,s);b.e=Math.max(b.e,i)}else{b={first:y,last:y,s,e:i};open.push(b);bands.push(b)}}s=-1}}}
    return bands.filter(b=>b.last-b.first<4*K).map(b=>({p:(b.first+b.last+1)/2/K,a:b.s/K,b:b.e/K,t:(b.last-b.first+1)/K}))};
  return C().findTables(lines(H,W,(i,y)=>dk[y*W+i]),lines(W,H,(i,y)=>dk[i*W+y]));
}
function grid(){
  if(!doc||!C())return[];if(GR.doc!==doc){GR.doc=doc;GR.p={};GR.v={}}
  const pg=cur;if(!GR.p[pg])GR.p[pg]=findGrid(doc,pg).then(t=>GR.v[pg]=t).catch(()=>{});
  return GR.v[pg]||[];
}

/* la tapa de un texto no debe borrar las líneas (bordes de celda) que pasan por ella: se le hacen "huecos" transparentes */
window.coverHoles=cov=>{
  try{
    const pm=detected();if(!pm||!pm.H)return cov;
    const x=cov.x,y=cov.y,r=x+cov.w,b=y+cov.h,holes=[];
    pm.H.forEach(l=>{const th=Math.min(l.t||pm.lw||.8,1.2)/2+.08,a=Math.max(l.a,x),e=Math.min(l.b,r);
      if(l.a<=x+.5&&l.b>=r-.5&&(l.a<x-1||l.b>r+1)&&l.p+th>y&&l.p-th<b){const y0=Math.max(y,l.p-th),y1=Math.min(b,l.p+th);holes.push({x:a,y:y0,w:e-a,h:y1-y0})}});
    pm.V.forEach(l=>{const th=Math.min(l.t||pm.lw||.8,1.2)/2+.08,a=Math.max(l.a,y),e=Math.min(l.b,b);
      if(l.a<=y+.5&&l.b>=b-.5&&(l.a<y-1||l.b>b+1)&&l.p+th>x&&l.p-th<r){const x0=Math.max(x,l.p-th),x1=Math.min(r,l.p+th);holes.push({x:x0,y:a,w:x1-x0,h:e-a})}});
    if(!holes.length)return cov;
    let p=cov.p;
    if(!p){p=document.createElement('canvas');p.width=Math.max(2,Math.round(cov.w*6));p.height=Math.max(2,Math.round(cov.h*6));const g=p.getContext('2d');g.fillStyle=cov.c;g.fillRect(0,0,p.width,p.height)}
    const g=p.getContext('2d'),fx=p.width/cov.w,fy=p.height/cov.h;
    holes.forEach(h=>g.clearRect((h.x-x)*fx,(h.y-y)*fy,h.w*fx,h.h*fy));
    cov.p=p;
  }catch(e){}
  return cov;
};
/* ---------- modelo ---------- */
function fromDetected(t,pm){
  const cells=t.cells.map(k=>{
    const ps=[];
    C().toLines(k.tx.filter(q=>!usedTxt({x:q.x,base:q.y}))).forEach(l=>l.seg.forEach(g=>{
      const al=C().alignIn({x0:g.x,x1:g.x1},k.x0,k.x1),dx=al==='right'?g.x1-k.x1:al==='center'?(g.x+g.x1)/2-(k.x0+k.x1)/2:g.x-k.x0;
      let tc='#000000';try{const fl=C().cellFill(pm,k),bg=fl?'#'+fl.toLowerCase():'#ffffff',top=g.y-g.s*.95,hh=g.s*1.25;tc=inkIn(g.x,top,Math.max(2,g.x1-g.x),hh,bg)||'#000000'}catch(e){}
      ps.push({t:g.t,s:Math.round(g.s*10)/10,b:!!g.b,i:!!g.i,al,dx,dy:g.y-k.y0,fy:(g.y-k.y0)/Math.max(1,k.y1-k.y0),c:tc});
    }));
    return{r:k.r,c:k.c,rs:k.rs,cs:k.cs,fl:C().cellFill(pm,k),bt:k.bt,bb:k.bb,bl:k.bl,br:k.br,ps};
  });
  return{lw:pm.lw||.8,xs:t.xs.slice(),ys:t.ys.slice(),cells};
}
function build(m,id){
  const out=[],nr=m.ys.length-1,nc=m.xs.length-1;
  m.cells.forEach(k=>{const R=cellRect(m,k);if(k.fl)out.push({t:'rect',x:R.x0,y:R.y0,w:R.x1-R.x0,h:R.y1-R.y0,c:'#'+k.fl,a:1})});
  const wH=Array.from({length:nr+1},()=>Array(nc).fill(false)),wV=Array.from({length:nc+1},()=>Array(nr).fill(false));
  m.cells.forEach(k=>{
    for(let c=k.c;c<k.c+k.cs;c++){if(k.bt)wH[k.r][c]=true;if(k.bb)wH[k.r+k.rs][c]=true}
    for(let r=k.r;r<k.r+k.rs;r++){if(k.bl)wV[k.c][r]=true;if(k.br)wV[k.c+k.cs][r]=true}
  });
  const ln=(x1,y1,x2,y2)=>out.push({t:'shp',s:'line',x1,y1,x2,y2,ox:x1,oy:y1,c:'#000000',lw:m.lw});
  for(let j=0;j<=nr;j++){let c=0;while(c<nc){if(wH[j][c]){let e=c;while(e+1<nc&&wH[j][e+1])e++;ln(m.xs[c],m.ys[j],m.xs[e+1],m.ys[j]);c=e+1}else c++}}
  for(let i=0;i<=nc;i++){let r=0;while(r<nr){if(wV[i][r]){let e=r;while(e+1<nr&&wV[i][e+1])e++;ln(m.xs[i],m.ys[r],m.xs[i],m.ys[e+1]);r=e+1}else r++}}
  m.cells.forEach(k=>{
    const R=cellRect(m,k);
    k.ps.forEach((p,pi)=>{
      mc.font=fcss({s:p.s,f:'H',b:p.b,i:p.i});const w=mc.measureText(p.t).width;
      const x=p.al==='right'?R.x1+p.dx-w:p.al==='center'?(R.x0+R.x1)/2+p.dx-w/2:R.x0+p.dx,base=R.y0+(p.fy!==undefined?p.fy*(R.y1-R.y0):p.dy);
      out.push({t:'text',x,y:base-p.s*.8,s:p.s,c:p.c||'#000000',v:p.t,f:'H',b:p.b,i:p.i,cr:[k.r,k.c,pi]});
    });
  });
  out.forEach(a=>{a.tg=id;a.gen=1});
  return out;
}
/* lee los cambios que el usuario hizo a los objetos (mover, escribir, borrar) y los vuelve a poner en el modelo */
function sync(id){
  const items=ann[cur].filter(a=>a.tg===id),mk=items.find(a=>a.tm);if(!mk)return null;
  const m=JSON.parse(mk.tm),ln=items.find(a=>a.gen&&a.t==='shp'&&a.ox!==undefined);
  const sx=ln?ln.x1-ln.ox:0,sy=ln?ln.y1-ln.oy:0;
  if(sx||sy){m.xs=m.xs.map(v=>v+sx);m.ys=m.ys.map(v=>v+sy)}
  const keep=new Set();
  items.filter(a=>a.gen&&a.t==='text'&&a.cr).forEach(a=>{
    const [r,c,pi]=a.cr,k=m.cells.find(k=>k.r===r&&k.c===c),p=k&&k.ps[pi];if(!p)return;
    const R=cellRect(m,k);mc.font=fcss(a);const w=mc.measureText(a.v).width;
    p.t=a.v;p.s=a.s;p.c=a.c;p.b=!!a.b;p.i=!!a.i;p.dy=a.y+a.s*.8-R.y0;if(p.fy!==undefined)p.fy=p.dy/Math.max(1,R.y1-R.y0);
    p.dx=p.al==='right'?a.x+w-R.x1:p.al==='center'?a.x+w/2-(R.x0+R.x1)/2:a.x-R.x0;keep.add(r+','+c+','+pi);
  });
  m.cells.forEach(k=>{k.ps=k.ps.filter((p,pi)=>keep.has(k.r+','+k.c+','+pi))});
  return m;
}
function put(id,m){ // regenera los objetos de la tabla
  const L=ann[cur],at=L.findIndex(a=>a.tg===id&&(a.tm||a.gen)),old=L.filter(a=>a.tg===id&&(a.tm||a.gen));
  const mk={t:'rect',x:0,y:0,w:0,h:0,c:'#ffffff',a:0,hid:1,tg:id,tm:JSON.stringify(m)};
  const gen=build(m,id);
  ann[cur]=L.filter(a=>!old.includes(a));
  const pos=at<0?ann[cur].length:Math.min(at,ann[cur].length);
  // se coloca justo donde estaba (encima de la tapa de la tabla original)
  ann[cur].splice(pos,0,mk,...gen);sels=[];
}
function editables(){const o=[];ann[cur].forEach(a=>{if(a.tm)o.push(a.tg)});return o}
function bounds(m){return{x0:m.xs[0],x1:m.xs[m.xs.length-1],y0:m.ys[0],y1:m.ys[m.ys.length-1]}}
function cellAt(m,x,y){return m.cells.find(k=>{const R=cellRect(m,k);return x>=R.x0&&x<=R.x1&&y>=R.y0&&y<=R.y1})}
function findEditable(x,y){
  let best=null;
  editables().forEach(id=>{const mk=ann[cur].find(a=>a.tg===id&&a.tm),m=JSON.parse(mk.tm),b=bounds(m),sx=ann[cur].find(a=>a.tg===id&&a.gen&&a.ox!==undefined);
    const dx=sx?sx.x1-sx.ox:0,dy=sx?sx.y1-sx.oy:0,px=x-dx,py=y-dy;
    if(px>=b.x0-2&&px<=b.x1+2&&py>=b.y0-2&&py<=b.y1+2){const ar=(b.x1-b.x0)*(b.y1-b.y0);if(!best||ar<best.ar)best={id,ar}}});
  if(!best)return null;
  const m=sync(best.id),k=cellAt(m,x,y)||m.cells[0];return{id:best.id,m,k};
}
function findDetected(x,y){
  const pm=detected();if(!pm)return null;
  const t=pm.tables.find(t=>x>=t.x0-2&&x<=t.x1+2&&y>=t.y0-2&&y<=t.y1+2);if(!t)return null;
  const k=t.cells.find(k=>x>=k.x0&&x<=k.x1&&y>=k.y0&&y<=k.y1)||t.cells[0];return{t,pm,k};
}
/* convierte una tabla detectada en tabla editable */
function freeze(d){
  const {t,pm}=d,id=uid(),pad=1.5,bx=t.x0-pad,by=t.y0-pad,bw=t.x1-t.x0+2*pad,bh=t.y1-t.y0+2*pad;
  const inB=(cx,cy)=>cx>=bx&&cx<=bx+bw&&cy>=by&&cy<=by+bh;
  // imágenes dentro de la tabla: se sacan como objetos para que no queden tapadas
  const ims=det.imgs.filter(i=>!usedImg(i)&&inB(i.x+i.w/2,i.y+i.h/2));
  const ghost={t:'rect',x:bx,y:by,w:bw,h:bh,c:bgAround(bx,by,bw,bh),a:1,hid:1,k:'tbl'+id,tg:id};
  const m=fromDetected(t,pm),marks=[];
  det.text.filter(x=>!usedTxt(x)&&inB(x.x+x.w/2,x.base-x.s*.3)).forEach(x=>marks.push({t:'rect',x:0,y:0,w:0,h:0,c:'#ffffff',a:0,hid:1,k:tkey(x),tg:id}));
  ann[cur].push(ghost,...marks);
  for(const i of ims){if(!extract(i)){ann[cur]=ann[cur].filter(a=>a.tg!==id);return null}}
  put(id,m);return id;
}
async function ensure(x,y){
  let e=findEditable(x,y);if(e)return e;
  await detect();const d=findDetected(x,y);if(!d)return null;
  if(!freeze(d))return null;return findEditable(x,y);
}

/* ---------- operaciones de estructura ---------- */
function insert(m,ax,i,after){
  const A=AX[ax],g=m[A.g],idx=after?i+1:i,h=g[i+1]-g[i];
  m[A.g]=[...g.slice(0,idx+1),g[idx]+h,...g.slice(idx+1).map(v=>v+h)];
  m.cells.forEach(k=>{if(k[A.p]>=idx)k[A.p]+=1;else if(k[A.p]+k[A.s]>idx)k[A.s]+=1});
  const refI=after?i:i+1,nq=m[A.qg].length-1,done=new Set(),add=[];
  for(let q=0;q<nq;q++){
    if(done.has(q))continue;
    if(m.cells.some(k=>k[A.p]<idx&&k[A.p]+k[A.s]>idx&&k[A.q]<=q&&q<k[A.q]+k[A.qs]))continue;
    const rf=m.cells.find(k=>k[A.p]<=refI&&refI<k[A.p]+k[A.s]&&k[A.q]<=q&&q<k[A.q]+k[A.qs]);if(!rf)continue;
    const hz=rf[A.lo]||rf[A.hi],n={[A.p]:idx,[A.s]:1,[A.q]:rf[A.q],[A.qs]:rf[A.qs],fl:null,[A.lo]:hz,[A.hi]:hz,[A.qlo]:rf[A.qlo],[A.qhi]:rf[A.qhi],ps:[]};
    for(let z=rf[A.q];z<rf[A.q]+rf[A.qs];z++)done.add(z);add.push(n);
  }
  m.cells.push(...add);return true;
}
function remove(m,ax,i){
  const A=AX[ax],g=m[A.g],n=g.length-1;if(n<=1)return false;const h=g[i+1]-g[i],gone=[];
  m.cells=m.cells.filter(k=>{if(k[A.p]===i&&k[A.s]===1){gone.push(k);return false}return true});
  m.cells.forEach(k=>{if(k[A.p]===i)k[A.s]-=1;else if(k[A.p]<i&&k[A.p]+k[A.s]>i)k[A.s]-=1;else if(k[A.p]>i)k[A.p]-=1});
  m[A.g]=[...g.slice(0,i+1),...g.slice(i+2).map(v=>v-h)];
  if(i===0){if(gone.some(d=>d[A.lo]))m.cells.forEach(k=>{if(k[A.p]===0)k[A.lo]=true})}
  else if(i===n-1){if(gone.some(d=>d[A.hi]))m.cells.forEach(k=>{if(k[A.p]+k[A.s]===n-1)k[A.hi]=true})}
  return true;
}
const NAMES={rowup:'Fila insertada arriba',rowdn:'Fila insertada abajo',colL:'Columna insertada a la izquierda',colR:'Columna insertada a la derecha',rowdel:'Fila eliminada',coldel:'Columna eliminada'};
async function op(kind,pos){
  if(need())return;
  pos=pos||TT.last&&TT.last.cur===cur&&[TT.last.x,TT.last.y];
  if(!pos)return toast('Haz clic dentro de la tabla y vuelve a pulsar el botón');
  const e=await ensure(pos[0],pos[1]);
  if(!e)return toast('No encontré una tabla ahí. Haz clic dentro de un recuadro de la tabla.');
  const m=e.m,k=e.k;let ok=true;
  if(kind==='rowup')ok=insert(m,'row',k.r,false);
  else if(kind==='rowdn')ok=insert(m,'row',k.r+k.rs-1,true);
  else if(kind==='colL')ok=insert(m,'col',k.c,false);
  else if(kind==='colR')ok=insert(m,'col',k.c+k.cs-1,true);
  else if(kind==='rowdel'){ok=remove(m,'row',k.r);if(!ok)return toast('La tabla necesita al menos una fila. Usa «Quitar tabla».')}
  else if(kind==='coldel'){ok=remove(m,'col',k.c);if(!ok)return toast('La tabla necesita al menos una columna. Usa «Quitar tabla».')}
  else if(kind==='tbldel'){
    ann[cur]=ann[cur].filter(a=>!(a.tg===e.id&&(a.gen||a.tm)));sels=[];paint();hcommit();return toast('Tabla quitada');
  }
  if(kind==='colL'||kind==='colR'){const W=base_w()-10,x0=m.xs[0],x1=m.xs[m.xs.length-1];if(x1>W&&W>x0+50){const f=(W-x0)/(x1-x0);m.xs=m.xs.map(v=>x0+(v-x0)*f)}}
  put(e.id,m);TT.last={x:pos[0],y:pos[1],cur};paint();hcommit();toast(NAMES[kind]);
}
/* escribir en una celda (también las vacías) */
async function cellText(pos){
  if(need())return;pos=pos||TT.last&&[TT.last.x,TT.last.y];if(!pos)return toast('Haz clic dentro de una celda');
  const e=await ensure(pos[0],pos[1]);if(!e)return toast('No encontré una tabla ahí');
  const m=e.m,k=e.k,R=cellRect(m,k),s=Math.max(7,Math.min(10,(R.y1-R.y0)*.55));
  inputAt(R.x0+1,R.y0+1,R.y1-R.y0-2,R.x1-R.x0-2,s,'#000000','',v=>{
    if(!v)return;const m2=sync(e.id),k2=m2.cells.find(q=>q.r===k.r&&q.c===k.c);
    k2.ps.push({t:v,s,b:false,i:false,al:'left',dx:3,dy:(R.y1-R.y0)/2+s*.35,c:'#000000'});put(e.id,m2);paint();hcommit();
  });
}
function newTable(){
  if(need())return;
  TP.dialog('Nueva tabla','<div class="fr2"><label>Filas<input id="ntR" class="inp" type="number" min="1" max="60" value="4"></label><label>Columnas<input id="ntC" class="inp" type="number" min="1" max="20" value="3"></label></div><p class="note">Se coloca en el centro de la página; luego puedes moverla.</p>',
    [{label:'Cancelar',alt:1,value:false},{label:'Crear',value:bg=>{
      const R=Math.max(1,Math.min(60,+bg.querySelector('#ntR').value||4)),Cn=Math.max(1,Math.min(20,+bg.querySelector('#ntC').value||3)),W=base_w(),Hh=base_h();
      const tw=Math.min(W*.8,Cn*110),th=Math.min(Hh*.6,R*26),x0=(W-tw)/2,y0=Math.max(40,Hh*.25);
      const xs=Array.from({length:Cn+1},(_,i)=>x0+tw*i/Cn),ys=Array.from({length:R+1},(_,i)=>y0+th*i/R),cells=[];
      for(let r=0;r<R;r++)for(let c=0;c<Cn;c++)cells.push({r,c,rs:1,cs:1,fl:null,bt:true,bb:true,bl:true,br:true,ps:[]});
      put(uid(),{lw:1,xs,ys,cells});paint();hcommit();return true}}]);
}

/* ---------- menú contextual y botones ---------- */
TT.menu=pos=>{
  if(!pos||!doc)return[];
  const e=findEditable(pos[0],pos[1]),d=!e&&findDetected(pos[0],pos[1]);if(!e&&!d)return[];
  const go=k=>()=>op(k,pos);
  return[{head:'Tabla'},
    {icon:'tbl-rowup',label:'Insertar fila arriba',fn:go('rowup')},{icon:'tbl-rowdn',label:'Insertar fila abajo',fn:go('rowdn')},
    {icon:'tbl-colL',label:'Insertar columna a la izquierda',fn:go('colL')},{icon:'tbl-colR',label:'Insertar columna a la derecha',fn:go('colR')},
    {icon:'tbl-rowdel',label:'Eliminar esta fila',danger:true,fn:go('rowdel')},{icon:'tbl-coldel',label:'Eliminar esta columna',danger:true,fn:go('coldel')},
    {icon:'etext',label:'Escribir en esta celda',fn:()=>cellText(pos)},
    {icon:'trash',label:'Quitar tabla',danger:true,fn:go('tbldel')}];
};
A['tb-rowup']=()=>op('rowup');A['tb-rowdn']=()=>op('rowdn');A['tb-colL']=()=>op('colL');A['tb-colR']=()=>op('colR');
A['tb-rowdel']=()=>op('rowdel');A['tb-coldel']=()=>op('coldel');A['tb-del']=()=>op('tbldel');A['tb-cell']=()=>cellText();A['tb-new']=newTable;
A['tb-show']=()=>{if(need())return;TT.show=!TT.show;const b=document.querySelector('[data-act="tb-show"]');if(b)b.setAttribute('aria-pressed',TT.show);if(TT.show)detect().then(()=>paint());else paint();toast(TT.show?'Tablas resaltadas: haz clic en una celda y usa los botones':'Resaltado de tablas desactivado')};

/* ---------- eventos ---------- */
const ovEl=document.querySelector('#ov');
ovEl.addEventListener('pointerdown',e=>{const p=pt(e);TT.last={x:p[0],y:p[1],cur};if(TT.show)setTimeout(paint,0)},true);
ovEl.addEventListener('contextmenu',e=>{const p=pt(e);TT.last={x:p[0],y:p[1],cur}},true);
ovEl.addEventListener('dblclick',e=>{
  const p=pt(e),h=TP.hitAt(p[0],p[1]);if(h.a||h.t||h.im)return;
  if(findEditable(p[0],p[1]))cellText(p);
});
paintHooks.push(x=>{
  if(!TT.show||!doc)return;
  x.save();x.lineWidth=1.5;x.setLineDash([6,4]);x.strokeStyle='#1e88e5';x.fillStyle='rgba(30,136,229,.10)';
  const pm=detected();
  if(pm)pm.tables.forEach(t=>{if(!ann[cur].some(a=>a.tg&&a.k&&a.k==='tbl'+a.tg&&a.x<=t.x0+3&&a.y<=t.y0+3&&a.x+a.w>=t.x1-3&&a.y+a.h>=t.y1-3))x.strokeRect(t.x0,t.y0,t.x1-t.x0,t.y1-t.y0)});
  editables().forEach(id=>{const mk=ann[cur].find(a=>a.tg===id&&a.tm),m=JSON.parse(mk.tm),sx=ann[cur].find(a=>a.tg===id&&a.gen&&a.ox!==undefined),dx=sx?sx.x1-sx.ox:0,dy=sx?sx.y1-sx.oy:0,b=bounds(m);x.strokeRect(b.x0+dx,b.y0+dy,b.x1-b.x0,b.y1-b.y0)});
  if(TT.last&&TT.last.cur===cur){
    const e=findEditable(TT.last.x,TT.last.y);let R=null;
    if(e){R=cellRect(e.m,e.k)}else{const d=findDetected(TT.last.x,TT.last.y);if(d)R={x0:d.k.x0,x1:d.k.x1,y0:d.k.y0,y1:d.k.y1}}
    if(R){x.setLineDash([]);x.fillRect(R.x0,R.y0,R.x1-R.x0,R.y1-R.y0);x.strokeRect(R.x0,R.y0,R.x1-R.x0,R.y1-R.y0)}
  }
  x.restore();
});

/* ---------- redimensionar filas y columnas arrastrando el borde (también en tablas aún sin editar) ---------- */
const RZ={d:null};
/* Redimensionar SIN reconstruir: se desplaza la imagen original de la tabla y solo se duplica (o quita) una franja lisa.
   Así se conservan colores, grosores, fuentes y subrayados. Cada banda busca su propia franja, para no cortar texto en celdas combinadas. */
function stretch(src,ax,edges,i,delta){
  const col=ax==='col',W=src.width,H=src.height,len=col?W:H,oth=col?H:W,d=src.getContext('2d').getImageData(0,0,W,H).data;
  const at=(u,v)=>col?(v*W+u)*4:(u*W+v)*4;
  const dark=(u,v)=>{const k=at(u,v);return d[k+3]>128&&.3*d[k]+.59*d[k+1]+.11*d[k+2]<110};
  const main=edges.main.map(f=>Math.min(len-1,Math.max(0,Math.round(f*len)))),cuts=edges.cross.map(f=>Math.min(oth-1,Math.max(0,Math.round(f*oth))));
  /* ¿existe de verdad el borde en ese tramo? (en celdas combinadas o texto que se desborda, no) */
  const share=(n,f)=>{let m=0;for(let k=0;k<n;k++)if(f(k))m++;return n>0?m/n:0},near=[-4,-3,-2,-1,0,1,2,3,4];
  const crossReal=(q,a,b)=>near.some(o=>q+o>=0&&q+o<oth&&share(b-a-8,k=>dark(a+4+k,q+o))>.8);
  const mainReal=(m,v0,v1)=>near.some(o=>m+o>=0&&m+o<len&&share(v1-v0-8,k=>dark(m+o,v0+4+k))>.8);
  const bands=[];let p=0;
  cuts.concat(oth).forEach((q,n)=>{if(q<=p)return;const last=bands[bands.length-1];
    if(last&&n>0&&!crossReal(p,main[i-1],main[i]))last[1]=q;else bands.push([p,q]);p=q});
  /* en cada banda la franja se busca dentro de SU celda real, y solo donde no hay tinta */
  const cells=bands.map(([v0,v1])=>{
    let lo=i-1;while(lo>0&&!mainReal(main[lo],v0,v1))lo--;
    let hi=i;while(hi<main.length-1&&!mainReal(main[hi],v0,v1))hi++;
    const a=main[lo]+5,b=Math.max(a+1,main[hi]-5),c=[];
    for(let u=a;u<b;u++){let n=0;for(let v=v0+4;v<v1-4;v++){const x=at(u,v),y=at(u+1,v);if(dark(u,v)||Math.abs(d[x]-d[y])+Math.abs(d[x+1]-d[y+1])+Math.abs(d[x+2]-d[y+2])>40)n++}c.push(n)}
    const min=Math.min(...c),runs=[];let s=-1;
    for(let u=0;u<=c.length;u++){if(u<c.length&&c[u]===min){if(s<0)s=u}else if(s>=0){runs.push([a+s,u-s]);s=-1}}
    return runs;
  });
  let D=Math.round(delta*len);
  if(D<0)cells.forEach(r=>{D=Math.max(D,-Math.max(0,...r.map(x=>x[1]-2)))});/* encoger: nunca cortar texto */
  const need=D<0?-D:3;
  const seams=cells.map(r=>{const ok=r.filter(x=>x[1]>=need),x=ok.length?ok[ok.length-1]:r.reduce((m,y)=>y[1]>m[1]?y:m,r[0]);
    return x[0]+Math.max(0,Math.floor((x[1]-(D<0?-D:1))/2))});
  const out=document.createElement('canvas');out.width=col?W+D:W;out.height=col?H:H+D;const g=out.getContext('2d');
  const put=(u,uw,tu,tw,v0,v1)=>{if(uw<=0||tw<=0)return;col?g.drawImage(src,u,v0,uw,v1-v0,tu,v0,tw,v1-v0):g.drawImage(src,v0,u,v1-v0,uw,v0,tu,v1-v0,tw)};
  g.imageSmoothingEnabled=false;
  bands.forEach(([v0,v1],n)=>{const q=seams[n];put(0,q,0,q,v0,v1);
    if(D>0){put(q,1,q,D+1,v0,v1);put(q+1,len-q-1,q+D+1,len-q-1,v0,v1)}else put(q-D,len-q+D,q,len-q+D,v0,v1)});
  return{img:out,D:D/len};
}
/* posiciones (0..1) de columnas y filas después de mover el borde i */
const moved=(f,i,D)=>f.map((v,j)=>(j<i?v:v+D)/(1+D));
/* toma la tabla original y la convierte en una sola imagen movible */
async function lift(t){
  const id=uid(),pad=2,bx=t.x0-pad,by=t.y0-pad,bw=t.x1-t.x0+2*pad,bh=t.y1-t.y0+2*pad;
  const inB=(x,y)=>x>=bx&&x<=bx+bw&&y>=by&&y<=by+bh;
  const rm=removedOf(ann[cur]),{c,R}=await bareRenderKeep(cur,new Set(rm.map(e=>e.k)));
  const img=document.createElement('canvas');img.width=Math.round(bw*R);img.height=Math.round(bh*R);
  img.getContext('2d').drawImage(c,bx*R,by*R,bw*R,bh*R,0,0,img.width,img.height);
  const pic={t:'pic',x:bx,y:by,w:img.width/R,h:img.height/R,img,tg:id,k:'tbl'+id,cover:{x:bx,y:by,w:bw,h:bh,c:bgAround(bx,by,bw,bh),p:null},
    ts:{xs:t.xs.map(v=>(v-bx)/bw),ys:t.ys.map(v=>(v-by)/bh)}};
  const marks=[];
  det.text.filter(x=>!usedTxt(x)&&inB(x.x+x.w/2,x.base-x.s*.3)).forEach(x=>marks.push({t:'rect',x:0,y:0,w:0,h:0,c:'#ffffff',a:0,hid:1,k:tkey(x),tg:id}));
  det.imgs.filter(i=>!usedImg(i)&&inB(i.x+i.w/2,i.y+i.h/2)).forEach(i=>marks.push({t:'rect',x:0,y:0,w:0,h:0,c:'#ffffff',a:0,hid:1,k:ikey(i),tg:id}));
  return{pic,marks};
}
function apply(d,dl){
  const b=d.base,col=d.ax==='col';
  let delta=dl/(col?b.w:b.h);
  const room=col?base_w()-(b.x+b.w):base_h()-(b.y+b.h);
  delta=Math.min(delta,Math.max(0,room)/(col?b.w:b.h));
  const r=stretch(b.img,d.ax,{main:col?b.ts.xs:b.ts.ys,cross:col?b.ts.ys:b.ts.xs},d.i,delta),p=d.pic;
  p.img=r.img;p.w=col?b.w*(1+r.D):b.w;p.h=col?b.h:b.h*(1+r.D);
  p.ts={xs:col?moved(b.ts.xs,d.i,r.D):b.ts.xs.slice(),ys:col?b.ts.ys.slice():moved(b.ts.ys,d.i,r.D)};
}
function dragPic(e,g){
  const p0=pt(e),d={ax:g.ax,i:g.i,moved:false,pic:g.src.pic,marks:[],dl:0,fresh:!g.src.pic};
  RZ.d=d;try{ovEl.setPointerCapture(e.pointerId)}catch(x){}
  const ready=(d.fresh?lift(g.src.t):Promise.resolve({pic:d.pic,marks:[]})).then(r=>{d.pic=r.pic;d.marks=r.marks;d.base={...r.pic}});
  const run=()=>{if(!d.base||Math.abs(d.dl)<.8&&!d.moved)return;
    if(!d.moved){d.moved=true;if(d.fresh)ann[cur].push(d.pic,...d.marks)}
    apply(d,d.dl);sels=[];paint()};
  const mv=ev=>{const q=pt(ev);d.dl=d.ax==='col'?q[0]-p0[0]:q[1]-p0[1];run()};
  const up=()=>{
    ovEl.removeEventListener('pointermove',mv);ovEl.removeEventListener('pointerup',up);ovEl.removeEventListener('pointercancel',up);
    ready.then(()=>{run();RZ.d=null;if(d.moved){hcommit();toast(d.ax==='col'?'Columna ajustada':'Fila ajustada')}paint()});
  };
  ovEl.addEventListener('pointermove',mv);ovEl.addEventListener('pointerup',up);ovEl.addEventListener('pointercancel',up);
}
function gridAt(x,y){
  if(typeof tool==='undefined'||tool!=='move'||!doc)return null;
  const tol=Math.max(1.5,5/S);
  const tryGrid=(xs,ys,dx,dy,src)=>{
    if(x<xs[0]+dx-tol||x>xs[xs.length-1]+dx+tol||y<ys[0]+dy-tol||y>ys[ys.length-1]+dy+tol)return null;
    let best=null;
    for(let i=1;i<xs.length;i++){const d=Math.abs(x-(xs[i]+dx));if(d<=tol&&(!best||d<best.d))best={ax:'col',i,d}}
    for(let j=1;j<ys.length;j++){const d=Math.abs(y-(ys[j]+dy));if(d<=tol&&(!best||d<best.d))best={ax:'row',i:j,d}}
    return best?{...best,src}:null;
  };
  let best=null;
  editables().forEach(id=>{const mk=ann[cur].find(a=>a.tg===id&&a.tm);if(!mk)return;const m=JSON.parse(mk.tm),sx=ann[cur].find(a=>a.tg===id&&a.gen&&a.ox!==undefined),
    dx=sx?sx.x1-sx.ox:0,dy=sx?sx.y1-sx.oy:0,g=tryGrid(m.xs,m.ys,dx,dy,{type:'ed',id});
    if(g){const ar=(m.xs[m.xs.length-1]-m.xs[0])*(m.ys[m.ys.length-1]-m.ys[0]);if(!best||ar<best.ar)best={...g,ar}}});
  ann[cur].forEach(a=>{if(!a.ts||a.hid)return;const g=tryGrid(a.ts.xs.map(f=>a.x+f*a.w),a.ts.ys.map(f=>a.y+f*a.h),0,0,{type:'pic',pic:a});
    if(g){const ar=a.w*a.h;if(!best||ar<best.ar)best={...g,ar}}});
  if(best)return best;
  grid().forEach(t=>{
    if(ann[cur].some(a=>a.tg&&a.k&&a.k==='tbl'+a.tg&&(a.cover||a).x<=t.x0+3&&(a.cover||a).y<=t.y0+3&&(a.cover||a).x+(a.cover||a).w>=t.x1-3&&(a.cover||a).y+(a.cover||a).h>=t.y1-3))return;
    if(!t.xs||!t.ys)return;const g=tryGrid(t.xs,t.ys,0,0,{type:'det',t});
    if(g){const ar=(t.x1-t.x0)*(t.y1-t.y0);if(!best||ar<best.ar)best={...g,ar}}});
  return best;
}
let curOn=false;
ovEl.addEventListener('pointermove',e=>{
  if(RZ.d||e.buttons)return;const p=pt(e),g=gridAt(p[0],p[1]);
  if(g){ovEl.style.cursor=g.ax==='col'?'col-resize':'row-resize';curOn=true}else if(curOn){ovEl.style.cursor='';curOn=false}
},true);
ovEl.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.shiftKey||e.ctrlKey||e.metaKey||e.altKey||need())return;
  const p=pt(e),g=gridAt(p[0],p[1]);if(!g)return;
  e.stopImmediatePropagation();e.preventDefault();
  if(g.src.type!=='ed')return dragPic(e,g);
  const id=g.src.id,froze=false;
  const m0=sync(id);if(!m0)return;
  RZ.d={id,ax:g.ax,i:g.i,m0,sx:p[0],sy:p[1],froze,moved:false};
  try{ovEl.setPointerCapture(e.pointerId)}catch(x){}
  const mv=ev=>{
    const q=pt(ev),d=RZ.d;if(!d)return;
    let dl=d.ax==='col'?q[0]-d.sx:q[1]-d.sy;const g0=d.ax==='col'?d.m0.xs:d.m0.ys,minD=g0[d.i-1]+6-g0[d.i];if(dl<minD)dl=minD;
    if(Math.abs(dl)<.3&&!d.moved)return;d.moved=true;
    const m=J(d.m0),key=d.ax==='col'?'xs':'ys';for(let j=d.i;j<m[key].length;j++)m[key][j]+=dl;
    put(d.id,m);paint();
  };
  const up=()=>{
    ovEl.removeEventListener('pointermove',mv);ovEl.removeEventListener('pointerup',up);ovEl.removeEventListener('pointercancel',up);
    const d=RZ.d;RZ.d=null;if(!d)return;
    if(d.moved){hcommit();toast(d.ax==='col'?'Columna ajustada':'Fila ajustada')}
    else if(d.froze){ann[cur]=ann[cur].filter(a=>a.tg!==d.id);sels=[];paint()}
    paint();
  };
  ovEl.addEventListener('pointermove',mv);ovEl.addEventListener('pointerup',up);ovEl.addEventListener('pointercancel',up);
},true);

/* detecta las tablas al mostrar cada página */
const _show=window.show;window.show=async function(...a){const r=await _show.apply(this,a);setTimeout(()=>{try{grid();detect().then(()=>{if(TT.show)paint()})}catch(e){}},50);return r};
})();

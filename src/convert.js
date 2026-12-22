/* PDF → Word / Excel / PowerPoint con detección de tablas (recuadros), imágenes y alineación.
   Las líneas de las tablas se detectan sobre la imagen renderizada de la página, así que
   funciona igual con cualquier versión de pdf.js y con PDFs hechos desde Excel/Word. */
(()=>{
const dbg=(w,e)=>{try{console.warn('conv',w,e);window.TPDebug&&TPDebug.log('conv-'+w,{m:String(e&&e.message||e)})}catch(x){}};
const K=2,TOL=3,esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');
const cl=(vals,tol=TOL)=>{vals=[...vals].sort((a,b)=>a-b);const o=[];vals.forEach(v=>{const l=o[o.length-1];if(l&&v-l.s/l.n<=tol){l.s+=v;l.n++}else o.push({s:v,n:1})});return o.map(l=>l.s/l.n)};
const nearest=(arr,v)=>{let bi=0,bd=1e9;arr.forEach((a,i)=>{const d=Math.abs(a-v);if(d<bd){bd=d;bi=i}});return bi};
const cover=(lines,p,a,b)=>{
  const sg=lines.filter(l=>Math.abs(l.p-p)<=TOL+1&&l.b>a&&l.a<b).map(l=>[Math.max(l.a,a),Math.min(l.b,b)]).sort((u,v)=>u[0]-v[0]);
  let t=0,e=-1e9;sg.forEach(s=>{if(s[1]>e){t+=s[1]-Math.max(s[0],e);e=s[1]}});return t/Math.max(1,b-a);
};

/* ---------- líneas (bordes de tabla) desde la imagen ---------- */
function findLines(c){
  const W=c.width,Hh=c.height,d=c.getContext('2d').getImageData(0,0,W,Hh).data,dark=new Uint8Array(W*Hh);
  for(let i=0,j=0;i<d.length;i+=4,j++){const r=d[i],g=d[i+1],b=d[i+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b);dark[j]=((.3*r+.59*g+.11*b)<175&&(mx-mn)<90)?1:0}
  const MIN=14*K,GAP=2,runs=(len,at,n)=>{ // runs de oscuro a lo largo de una línea de píxeles
    const out=[];let s=-1,g=0;
    for(let i=0;i<=n;i++){const on=i<n&&at(i);if(on){if(s<0)s=i;g=0}else if(s>=0){if(i<n&&++g<=GAP)continue;const e=i-g;if(e-s>=MIN)out.push([s,e]);s=-1;g=0}}
    return out;
  };
  const frac=(b,horiz,at)=>{let n=0,t=0;for(let i=b.s;i<=b.e;i++){const x=horiz?i:at,y=horiz?at:i;if(x<0||y<0||x>=W||y>=Hh)continue;t++;n+=dark[y*W+x]}return t?n/t:0};
  const clean=(b,horiz)=>!(frac(b,horiz,b.first-1)>.5&&frac(b,horiz,b.last+1)>.5);
  const band=(rowsRuns,thick,horiz)=>{ // une pasadas consecutivas en una banda fina
    const bands=[];
    rowsRuns.forEach((rs,y)=>{rs.forEach(r=>{
      const b=bands.find(b=>b.last===y-1&&Math.min(b.e,r[1])-Math.max(b.s,r[0])>.6*Math.min(b.e-b.s,r[1]-r[0]));
      if(b){b.last=y;b.n++;b.sy+=y;b.s=Math.min(b.s,r[0]);b.e=Math.max(b.e,r[1])}else bands.push({first:y,last:y,n:1,sy:y,s:r[0],e:r[1]})})});
    return bands.filter(b=>b.n<=thick&&clean(b,horiz)).map(b=>({p:(b.sy/b.n+.5)/K,a:b.s/K,b:b.e/K,t:b.n/K}));
  };
  const hr=[],vr=[];
  for(let y=0;y<Hh;y++)hr.push(runs(0,x=>dark[y*W+x],W));
  for(let x=0;x<W;x++)vr.push(runs(0,y=>dark[y*W+x],Hh));
  return{H:band(hr,2*K,true),V:band(vr,2*K,false)};
}

/* ---------- tablas ---------- */
function findTables(H,V){
  const all=[...H.map(l=>({...l,o:'h'})),...V.map(l=>({...l,o:'v'}))],par=all.map((_,i)=>i),f=i=>par[i]===i?i:(par[i]=f(par[i]));
  const touch=(a,b)=>{
    if(a.o===b.o)return Math.abs(a.p-b.p)<=TOL&&a.a<=b.b+TOL&&b.a<=a.b+TOL;
    const h=a.o==='h'?a:b,v=a.o==='h'?b:a;return v.p>=h.a-TOL&&v.p<=h.b+TOL&&h.p>=v.a-TOL&&h.p<=v.b+TOL;
  };
  for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++)if(touch(all[i],all[j]))par[f(i)]=f(j);
  const gr={};all.forEach((l,i)=>(gr[f(i)]=gr[f(i)]||[]).push(l));
  const tabs=[];
  Object.values(gr).forEach(g=>{
    const hs=g.filter(l=>l.o==='h'),vs=g.filter(l=>l.o==='v');if(hs.length<2||vs.length<2)return;
    const xs=cl([...vs.map(l=>l.p),...hs.flatMap(l=>[l.a,l.b])]),ys=cl([...hs.map(l=>l.p),...vs.flatMap(l=>[l.a,l.b])]),nc=xs.length-1,nr=ys.length-1;
    if(nc<1||nr<1||nc*nr>6000)return;
    const wR=[],wB=[];
    for(let r=0;r<nr;r++){wR[r]=[];wB[r]=[];for(let c=0;c<nc;c++){wR[r][c]=c===nc-1?true:cover(vs,xs[c+1],ys[r],ys[r+1])>=.55;wB[r][c]=r===nr-1?true:cover(hs,ys[r+1],xs[c],xs[c+1])>=.55}}
    const own=Array.from({length:nr},()=>Array(nc).fill(null)),cells=[];
    for(let r=0;r<nr;r++)for(let c=0;c<nc;c++){
      if(own[r][c])continue;
      let c2=c;while(c2+1<nc&&!wR[r][c2]&&!own[r][c2+1])c2++;
      let r2=r;
      while(r2+1<nr){
        let ok=true;for(let k=c;k<=c2&&ok;k++){if(wB[r2][k]||own[r2+1][k])ok=false;if(k<c2&&wR[r2+1][k])ok=false;if(k===c2&&c2<nc-1&&!wR[r2+1][k])ok=false}
        if(!ok)break;r2++;
      }
      const cell={r,c,rs:r2-r+1,cs:c2-c+1,x0:xs[c],x1:xs[c2+1],y0:ys[r],y1:ys[r2+1],tx:[],im:[]};
      cell.bt=cover(hs,cell.y0,cell.x0,cell.x1)>=.5;cell.bb=cover(hs,cell.y1,cell.x0,cell.x1)>=.5;cell.bl=cover(vs,cell.x0,cell.y0,cell.y1)>=.5;cell.br=cover(vs,cell.x1,cell.y0,cell.y1)>=.5;
      for(let a=r;a<=r2;a++)for(let b=c;b<=c2;b++)own[a][b]=cell;
      cells.push(cell);
    }
    tabs.push({xs,ys,nr,nc,own,cells,x0:xs[0],x1:xs[nc],y0:ys[0],y1:ys[nr]});
  });
  // descarta tablas anidadas dentro de otra
  return tabs.filter(t=>!tabs.some(o=>o!==t&&t.x0>=o.x0-TOL&&t.x1<=o.x1+TOL&&t.y0>=o.y0-TOL&&t.y1<=o.y1+TOL&&(o.x1-o.x0)*(o.y1-o.y0)>(t.x1-t.x0)*(t.y1-t.y0))).sort((a,b)=>a.y0-b.y0);
}

/* ---------- texto, imágenes ---------- */
async function imgBoxes(p,v){
  const out=[];
  try{
    const L=await p.getOperatorList(),O=pdfjsLib.OPS,Ut=pdfjsLib.Util;let m=[1,0,0,1,0,0],st=[];
    for(let i=0;i<L.fnArray.length;i++){
      const f=L.fnArray[i],a=L.argsArray[i];
      if(f===O.save)st.push(m.slice());else if(f===O.restore)m=st.pop()||m;
      else if(f===O.transform)m=Ut.transform(m,a);
      else if(f===O.paintFormXObjectBegin){st.push(m.slice());if(a&&a[0])m=Ut.transform(m,a[0])}
      else if(f===O.paintFormXObjectEnd)m=st.pop()||m;
      else if(f===O.paintImageXObject||f===O.paintInlineImageXObject||f===O.paintImageMaskXObject||f===O.paintJpegXObject){
        const T=Ut.transform(v.transform,m),P=[[0,0],[1,0],[0,1],[1,1]].map(q=>Ut.applyTransform(q,T)),xs=P.map(q=>q[0]),ys=P.map(q=>q[1]);
        const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;if(w>8&&h>8)out.push({x,y,w,h});
      }
    }
  }catch(e){}
  return out;
}
async function grab(pj,i){
  const p=await pj.getPage(i),v1=p.getViewport({scale:1}),v=p.getViewport({scale:K}),c=document.createElement('canvas');c.width=Math.round(v.width);c.height=Math.round(v.height);
  const cx=c.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,c.width,c.height);let okR=true;
  try{await p.render({canvasContext:cx,viewport:v}).promise}catch(e){okR=false;dbg('render',e)}
  const imgs=await imgBoxes(p,v1),tc=await p.getTextContent(),Ut=pdfjsLib.Util;
  const items=tc.items.filter(t=>t.str&&t.str.trim()).map(t=>{
    const m=Ut.transform(v1.transform,t.transform),fn=(tc.styles&&tc.styles[t.fontName]&&tc.styles[t.fontName].fontFamily||'')+' '+(t.fontName||'');
    let nm='';try{if(p.commonObjs.has(t.fontName))nm=p.commonObjs.get(t.fontName).name||''}catch(e){}
    const s=Math.hypot(m[2],m[3])||10;
    return{x:m[4],y:m[5],s,w:t.width,t:t.str,b:/bold|black|heavy|semibold|demi/i.test(nm+fn),i:/italic|oblique/i.test(nm),rot:Math.abs(m[1])>Math.abs(m[0])*.5};
  }).filter(t=>!t.rot);
  // duplicados exactos (negrita falsa)
  const seen=new Set(),it=items.filter(t=>{const k=Math.round(t.x)+','+Math.round(t.y)+','+t.t;if(seen.has(k))return false;seen.add(k);return true});
  let H=[],V=[];if(okR)try{({H,V}=findLines(c))}catch(e){dbg('lineas',e)}
  const thk=[...H,...V].map(l=>l.t).sort((a,b)=>a-b),lw=Math.min(2.5,Math.max(.5,thk.length?thk[thk.length>>1]:.8));
  const big=imgs.filter(m=>m.w*m.h>.8*v1.width*v1.height);
  const ims=imgs.filter(m=>!big.includes(m)&&m.w<v1.width*.95);
  const Hf=H.filter(l=>!ims.some(m=>l.p>m.y&&l.p<m.y+m.h&&l.a>=m.x-2&&l.b<=m.x+m.w+2)),Vf=V.filter(l=>!ims.some(m=>l.p>m.x&&l.p<m.x+m.w&&l.a>=m.y-2&&l.b<=m.y+m.h+2));
  let tables=[];try{tables=findTables(Hf,Vf)}catch(e){dbg('tablas',e)}
  // reparte textos
  const free=[];
  it.forEach(t=>{
    const cx2=t.x+t.w/2,cy=t.y-t.s*.3;
    const tb=tables.filter(b=>cx2>=b.x0-1&&cx2<=b.x1+1&&cy>=b.y0-1&&cy<=b.y1+1).sort((a,b)=>(a.x1-a.x0)*(a.y1-a.y0)-(b.x1-b.x0)*(b.y1-b.y0))[0];
    if(!tb)return free.push(t);
    let r=0,c=0;for(let k=0;k<tb.nr;k++)if(cy>=tb.ys[k])r=k;for(let k=0;k<tb.nc;k++)if(cx2>=tb.xs[k])c=k;
    tb.own[r][c].tx.push(t);
  });
  ims.forEach(m=>{
    const cx2=m.x+m.w/2,cy=m.y+m.h/2,tb=tables.find(b=>cx2>=b.x0&&cx2<=b.x1&&cy>=b.y0&&cy<=b.y1);
    if(!tb)return;let r=0,c=0;for(let k=0;k<tb.nr;k++)if(cy>=tb.ys[k])r=k;for(let k=0;k<tb.nc;k++)if(cx2>=tb.xs[k])c=k;
    tb.own[r][c].im.push(m);m.in=1;
  });
  const clip=m=>{const o=document.createElement('canvas');o.width=Math.max(1,Math.round(m.w*K));o.height=Math.max(1,Math.round(m.h*K));o.getContext('2d').drawImage(c,m.x*K,m.y*K,m.w*K,m.h*K,0,0,o.width,o.height);return o.toDataURL('image/png')};
  ims.forEach(m=>{m.png=clip(m)});
  return{w:v1.width,h:v1.height,lw,H:Hf,V:Vf,tables,free,imgs:ims,scan:big.length>0&&it.length<5,nText:it.length,canvas:c,K,
    fillAt:(x,y)=>{const d=c.getContext('2d').getImageData(Math.round(x*K),Math.round(y*K),1,1).data;return[d[0],d[1],d[2]]}};
}
/* agrupa textos sueltos en líneas y segmentos */
function toLines(items,gapMul=.9){
  const ls=[];[...items].sort((a,b)=>a.y-b.y||a.x-b.x).forEach(t=>{const l=ls.find(l=>Math.abs(l.y-t.y)<Math.max(l.s,t.s)*.45);l?l.it.push(t):ls.push({y:t.y,s:t.s,it:[t]})});
  ls.forEach(l=>{
    l.it.sort((a,b)=>a.x-b.x);l.s=Math.max(...l.it.map(t=>t.s));l.y=Math.max(...l.it.map(t=>t.y));
    const sg=[];l.it.forEach(t=>{const s=sg[sg.length-1];if(s&&t.x-(s.x1)<Math.max(6,l.s*gapMul)){const gap=t.x-s.x1,sp=gap>l.s*.15&&!/\s$/.test(s.t)&&!/^\s/.test(t.t);s.t+=(sp?' ':'')+t.t;s.x1=t.x+t.w;s.b=s.b&&t.b;s.i=s.i&&t.i}else sg.push({x:t.x,x1:t.x+t.w,t:t.t,b:t.b,i:t.i,s:t.s,y:l.y})});
    l.seg=sg;l.x0=sg[0].x;l.x1=sg[sg.length-1].x1;l.t=sg.map(s=>s.t).join(' ').replace(/\s+/g,' ').trim();l.b=sg.every(s=>s.b);l.i=sg.every(s=>s.i);
  });
  return ls.sort((a,b)=>a.y-b.y);
}
const alignIn=(l,x0,x1)=>{const L=l.x0-x0,R=x1-l.x1,w=x1-x0;if(L>3&&Math.abs(L-R)<Math.max(4,.08*w))return'center';if(R<14&&L>w*.3)return'right';return'left'};
/* líneas → párrafos (une líneas que continúan; separa las que terminan antes del margen) */
function toParas(ls,x0,x1,wrapSlack){
  const ps=[];
  ls.forEach(l=>{
    const al=alignIn(l,x0,x1),pr=ps[ps.length-1],pl=pr&&pr.lines[pr.lines.length-1];
    if(pr&&!pr.tabs&&l.seg.length===1&&pr.al==='left'&&al==='left'&&l.y-pl.y<l.s*1.8&&Math.abs(l.x0-pl.x0)<10&&(x1-pl.x1)<wrapSlack&&Math.abs(l.s-pl.s)<1.5){pr.lines.push(l);pr.t+=' '+l.t;pr.b=pr.b&&l.b}
    else ps.push({lines:[l],al:l.seg.length>1?'left':al,t:l.t,b:l.b,i:l.i,s:l.s,x0:l.x0,y:l.y,tabs:l.seg.length>1,seg:l.seg});
  });
  return ps;
}
const pageLimits=m=>({ls:toLines(m.free),x1:m.w-36});
const pngBytes=u=>Uint8Array.from(atob(u.split(',')[1]),c=>c.charCodeAt(0));
const hex=c=>c.map(n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
const cellFill=(m,cell)=>{
  /* color de relleno = el más frecuente en una rejilla de puntos dentro de la celda (ignora bordes negros y trazos de texto) */
  const w=cell.x1-cell.x0,h=cell.y1-cell.y0,ins=Math.max(2.5,(m.lw||1)*2+1.5),cnt={};let best=null,bn=0,tot=0;
  if(w<2*ins+1||h<2*ins+1)return null;
  for(let i=0;i<5;i++)for(let j=0;j<5;j++){
    const f=m.fillAt(cell.x0+ins+(w-2*ins)*i/4,cell.y0+ins+(h-2*ins)*j/4);tot++;
    if(f[0]<60&&f[1]<60&&f[2]<60)continue; /* borde o tinta negra */
    const k=[f[0]>>3,f[1]>>3,f[2]>>3].join(),e=cnt[k]=cnt[k]||{n:0,f};e.n++;if(e.n>bn){bn=e.n;best=e.f}
  }
  if(!best||bn<tot*.3)return null;
  return Math.min(...best)>245?null:hex(best);
};
async function model(){
  const pj=await bakedPdfjs(),pg=[];
  for(let i=1;i<=pj.numPages;i++){pg.push(await grab(pj,i));if(i%2===0)await new Promise(r=>setTimeout(r))}
  if(pg.every(p=>p.nText===0))throw new Error('Este PDF no tiene texto (es una imagen). Usa «Página a texto» para reconocerlo con OCR.');
  return pg;
}
const cellParas=(cell)=>toParas(toLines(cell.tx),cell.x0,cell.x1,12);
const complex=k=>{if(k.cx===undefined){const ls=toLines(k.tx),n=ls.length,s0=n?ls[0].s:10;k.cx=n>=2&&(k.y1-k.y0)>n*s0*2.4||ls.some(l=>l.seg.length>1)||(n>=2&&ls.some(l=>Math.abs(l.s-s0)>1.5||l.b!==ls[0].b||alignIn(l,k.x0,k.x1)!==alignIn(ls[0],k.x0,k.x1)))||(n===1&&(k.y1-k.y0)>s0*3&&ls[0].y-ls[0].s<k.y0+(k.y1-k.y0)*.15&&false)}return k.cx};

/* ============================ WORD ============================ */
async function toWord(){
  const pg=await model(),H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',media=[];let body='',imgId=0;
  const MG=36,tw=v=>Math.round(v*20);
  const para=(runs,o={})=>`<w:p><w:pPr><w:spacing w:before="${o.bf||0}" w:after="0" w:line="${o.ln||240}" w:lineRule="auto"/>${o.ind?`<w:ind w:left="${o.ind}"/>`:''}${o.jc&&o.jc!=='left'?`<w:jc w:val="${o.jc}"/>`:''}</w:pPr>${runs}</w:p>`;
  const pxml=(p,base,bf,many)=>{
    if(p.tabs){const tabs=p.seg.map(g=>`<w:tab w:val="left" w:pos="${Math.max(1,tw(g.x-base))}"/>`).join('');
      return`<w:p><w:pPr><w:tabs>${tabs}</w:tabs><w:spacing w:before="${bf}" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>${p.seg.map(g=>'<w:r><w:tab/></w:r>'+run(g.t,g.s,g.b,g.i)).join('')}</w:p>`}
    return para(run(p.t,p.s,p.b,p.i),{bf,ind:p.al==='left'&&many?Math.max(0,tw(p.x0-base)):0,jc:p.al});
  };
  const run=(t,s,b,i)=>`<w:r><w:rPr>${b?'<w:b/>':''}${i?'<w:i/>':''}<w:sz w:val="${Math.max(2,Math.round(s*2))}"/></w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
  const pic=m=>{const n=++imgId,cx=Math.round(m.w*12700),cy=Math.round(m.h*12700);media.push({n,b:pngBytes(m.png)});
    return`<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Imagen ${n}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="img${n}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdI${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`};
  const med=a=>{const s=a.map(l=>l.s).sort((x,y)=>x-y);return s[s.length>>1]||11};
  pg.forEach((m,pi)=>{
    const {ls,x1:rx}=pageLimits(m),blocks=[];
    toParas(ls,MG,rx,m.w*.12).forEach(p=>blocks.push({y:p.lines[0].y-p.lines[0].s*.9,y1:p.lines[p.lines.length-1].y+p.lines[0].s*.25,k:'p',p}));
    m.tables.forEach(t=>blocks.push({y:t.y0,y1:t.y1,k:'t',t}));
    m.imgs.filter(i=>!i.in).forEach(i=>blocks.push({y:i.y,y1:i.y+i.h,k:'i',i}));
    blocks.sort((a,b)=>a.y-b.y);let last=MG;
    blocks.forEach(b=>{
      const gap=Math.max(0,Math.min(70,b.y-last)),bf=tw(gap);
      if(b.k==='t'&&gap>2)body+=`<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="${Math.max(20,bf)}" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p>`;
      if(b.k==='p'){
        body+=pxml(b.p,MG,bf,true);
      }else if(b.k==='i'){
        body+=para(pic(b.i),{bf,ind:Math.max(0,tw(b.i.x-MG))});
      }else{
        const t=b.t,cols=t.xs.slice(1).map((x,i)=>Math.max(20,tw(x-t.xs[i])));
        let x=`<w:tbl><w:tblPr><w:tblW w:w="${cols.reduce((a,c)=>a+c,0)}" w:type="dxa"/><w:tblInd w:w="${Math.max(0,tw(t.x0-MG))}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="40" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="40" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${cols.map(c=>`<w:gridCol w:w="${c}"/>`).join('')}</w:tblGrid>`;
        for(let r=0;r<t.nr;r++){
          x+=`<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${tw(t.ys[r+1]-t.ys[r])}" w:hRule="atLeast"/></w:trPr>`;
          let c=0;
          while(c<t.nc){
            const k=t.own[r][c],w=tw(k.x1-k.x0),bd=(n,on)=>`<w:${n} w:val="${on?'single':'nil'}" w:sz="4" w:space="0" w:color="000000"/>`,fl=cellFill(m,k);
            let inner='',many=false;
            if(k.r===r){
              const ps=cellParas(k);many=ps.length>1||(k.y1-k.y0)>40;let last=k.y0;
              ps.forEach(p=>{const top=p.lines[0].y-p.lines[0].s*.9;inner+=pxml(p,k.x0+2,many?tw(Math.max(0,Math.min(400,top-last))):0,many);last=p.lines[p.lines.length-1].y+p.lines[0].s*.25});
              k.im.forEach(i=>{inner+=para(pic(i),{})});
            }
            let pr=`<w:tcW w:w="${w}" w:type="dxa"/>${k.cs>1?`<w:gridSpan w:val="${k.cs}"/>`:''}${k.rs>1?`<w:vMerge${k.r===r?' w:val="restart"':''}/>`:''}<w:tcBorders>${bd('top',k.bt)}${bd('left',k.bl)}${bd('bottom',k.bb)}${bd('right',k.br)}</w:tcBorders>${fl?`<w:shd w:val="clear" w:color="auto" w:fill="${fl}"/>`:''}`;
            if(!many&&k.r===r)pr+='<w:vAlign w:val="center"/>';
            x+=`<w:tc><w:tcPr>${pr}</w:tcPr>${inner||'<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p>'}</w:tc>`;
            c=k.c+k.cs;
          }
          x+='</w:tr>';
        }
        body+=x+'</w:tbl>'+`<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p>`;
      }
      last=b.y1;
    });
    if(pi<pg.length-1)body+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  });
  const z=new JSZip(),NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
  z.file('[Content_Types].xml',H+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
  z.file('_rels/.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  z.file('word/_rels/document.xml.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'+media.map(m=>`<Relationship Id="rIdI${m.n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/img${m.n}.png"/>`).join('')+'</Relationships>');
  z.file('word/styles.xml',H+'<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>');
  media.forEach(m=>z.file(`word/media/img${m.n}.png`,m.b));
  const p0=pg[0];
  z.file('word/document.xml',H+`<w:document ${NS}><w:body>${body}<w:sectPr><w:pgSz w:w="${tw(p0.w)}" w:h="${tw(p0.h)}"/><w:pgMar w:top="${tw(MG)}" w:right="${tw(MG)}" w:bottom="${tw(MG)}" w:left="${tw(MG)}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return z.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}

/* ============================ EXCEL ============================ */
async function toExcel(){
  const pg=await model(),H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const fonts=[],fills=['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>'],xfs=[],reg={};
  const fnt=(sz,b,i)=>{const x=`<font>${b?'<b/>':''}${i?'<i/>':''}<sz val="${sz}"/><name val="Arial"/></font>`;let k=fonts.indexOf(x);if(k<0)k=fonts.push(x)-1;return k};
  const fil=h=>{if(!h)return 0;const x=`<fill><patternFill patternType="solid"><fgColor rgb="FF${h}"/></patternFill></fill>`;let k=fills.indexOf(x);if(k<0)k=fills.push(x)-1;return k};
  const bds=[],bd=(t,r,b,l)=>{const e=(n,on)=>on?`<${n} style="thin"><color rgb="FF000000"/></${n}>`:`<${n}/>`,x=`<border>${e('left',l)}${e('right',r)}${e('top',t)}${e('bottom',b)}<diagonal/></border>`;let k=bds.indexOf(x);if(k<0)k=bds.push(x)-1;return k};
  bd(0,0,0,0);
  const sty=o=>{const key=JSON.stringify(o);if(reg[key]!==undefined)return reg[key];
    const x=`<xf numFmtId="${o.nf||0}" fontId="${fnt(Math.max(6,Math.min(36,Math.round(o.sz||10))),o.b,o.i)}" fillId="${fil(o.fl)}" borderId="${bd(o.bt,o.br,o.bb,o.bl)}" applyFont="1" applyFill="1" applyBorder="1"${o.nf?' applyNumberFormat="1"':''} applyAlignment="1"><alignment horizontal="${o.h||'general'}" vertical="${o.v||'top'}"${o.wr?' wrapText="1"':''}/></xf>`;
    xfs.push(x);return reg[key]=xfs.length-1};
  sty({});
  const colL=n=>{let s='';n++;while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};
  const num=t=>{const s=t.trim();if(!/^-?\(?\$?\s?\d[\d,]*(\.\d+)?\)?$/.test(s.replace(/^\$\s?/,''))&&!/^-?\d[\d,]*(\.\d+)?$/.test(s))return null;
    const c=s.replace(/[$\s,()]/g,'');if(!c||/^0\d/.test(c)||c.length>15)return null;const n=parseFloat(c);if(isNaN(n))return null;return{n:s.startsWith('(')?-n:n,nf:/\.\d/.test(s)?4:/,/.test(s)?3:0}};
  const sheets=[];
  pg.forEach((m,pi)=>{
    const cx0=[];m.tables.forEach(t=>t.cells.forEach(k=>{if(complex(k))cx0.push(...k.tx)}));
    const ls=toLines([...m.free,...cx0],1.2),cells={},merges=[],minW={};
    const X=cl([...m.tables.flatMap(t=>t.xs),...ls.flatMap(l=>l.seg.map(s=>s.x))],4),Y=cl([...m.tables.flatMap(t=>t.ys),...ls.map(l=>l.y-l.s*.9)],3);
    X.push(Math.max(m.w,X[X.length-1]+10));Y.push(Math.max(m.h*.0+Y[Y.length-1]+14,Y[Y.length-1]+14));
    m.tables.forEach(t=>t.cells.forEach(k=>{
      const c0=nearest(X,k.x0),c1=Math.max(c0,nearest(X,k.x1)-1),r0=nearest(Y,k.y0),r1=Math.max(r0,nearest(Y,k.y1)-1),ps=cellParas(k);
      const cxk=complex(k),txt=cxk?'':ps.map(p=>p.t).join('\n'),p0=ps[0],fl=cellFill(m,k),nm=!cxk&&ps.length===1?num(ps[0].t):null;
      for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){
        const o={sz:p0?p0.s:10,b:p0?p0.b:0,i:p0?p0.i:0,fl,bt:r===r0&&k.bt,bb:r===r1&&k.bb,bl:c===c0&&k.bl,br:c===c1&&k.br,h:p0?(nm?'right':p0.al):undefined,wr:ps.length>1||ps.some(p=>p.lines.length>1)||(p0&&p0.t.length*p0.s*.5>k.x1-k.x0),v:k.y1-k.y0>30?'top':'center'};
        if(cxk)o.sz=10,o.b=0,o.i=0,o.wr=0;
        cells[r+','+c]={o};
        if(r===r0&&c===c0&&!cxk)Object.assign(cells[r+','+c],nm?{n:nm.n,o:{...o,nf:nm.nf}}:{t:txt});
        if(nm&&r===r0&&c===c0&&c0===c1)minW[c0]=Math.max(minW[c0]||0,ps[0].t.length*ps[0].s*.62+6);
      }
      if(!cxk&&(r1>r0||c1>c0))merges.push(`${colL(c0)}${r0+1}:${colL(c1)}${r1+1}`);
    }));
    ls.forEach(l=>l.seg.forEach(s=>{
      const c=nearest(X,s.x),r=nearest(Y,l.y-l.s*.9),key=r+','+c;if(cells[key]&&(cells[key].t||cells[key].n!==undefined))return;
      const nm=num(s.t),o={...(cells[key]?cells[key].o:{}),sz:s.s,b:s.b,i:s.i,nf:nm?nm.nf:0,h:nm?'right':undefined,v:'top',wr:0};if(nm)(minW[c]=Math.max(minW[c]||0,s.t.length*s.s*.62+6));
      cells[key]=nm?{n:nm.n,o}:{t:s.t,o};
    }));
    Object.values(cells).forEach(k=>{k.s=sty(k.o)});
    const maxR=Y.length-1,maxC=X.length-1;
    let sx='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="12"/><cols>';
    for(let c=0;c<maxC;c++)sx+=`<col min="${c+1}" max="${c+1}" width="${Math.max(1,(Math.max(X[c+1]-X[c],minW[c]||0)*1.3333-5)/7).toFixed(2)}" customWidth="1"/>`;
    sx+='</cols><sheetData>';
    for(let r=0;r<maxR;r++){
      const ht=Math.max(4,Math.min(400,Y[r+1]-Y[r]));sx+=`<row r="${r+1}" ht="${ht.toFixed(1)}" customHeight="1">`;
      for(let c=0;c<maxC;c++){const k=cells[r+','+c];if(!k)continue;const ref=colL(c)+(r+1);
        sx+=k.n!==undefined?`<c r="${ref}" s="${k.s}"><v>${k.n}</v></c>`:k.t!==undefined&&k.t!==''?`<c r="${ref}" s="${k.s}" t="inlineStr"><is><t xml:space="preserve">${esc(k.t)}</t></is></c>`:`<c r="${ref}" s="${k.s}"/>`}
      sx+='</row>';
    }
    sx+='</sheetData>'+(merges.length?`<mergeCells count="${merges.length}">${merges.map(x=>`<mergeCell ref="${x}"/>`).join('')}</mergeCells>`:'')+'<pageMargins left="0.4" right="0.4" top="0.4" bottom="0.4" header="0.3" footer="0.3"/></worksheet>';
    sheets.push(sx);
  });
  const z=new JSZip();
  z.file('[Content_Types].xml',H+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')+'</Types>');
  z.file('_rels/.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  z.file('xl/workbook.xml',H+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+sheets.map((_,i)=>`<sheet name="Página ${i+1}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')+'</sheets></workbook>');
  z.file('xl/_rels/workbook.xml.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')+`<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  z.file('xl/styles.xml',H+`<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="${bds.length}">${bds.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs></styleSheet>`);
  sheets.forEach((s,i)=>z.file(`xl/worksheets/sheet${i+1}.xml`,s));
  return z.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}

/* ========================== POWERPOINT ========================== */
let pptLib=null;
const loadPpt=()=>window.PptxGenJS?Promise.resolve():(pptLib=pptLib||new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/pptxgenjs/3.12.0/pptxgen.bundle.js';s.onload=ok;s.onerror=()=>no(new Error('No se pudo cargar la librería de PowerPoint (revisa tu internet)'));document.head.append(s)}));
async function toPpt(){
  await loadPpt();const pg=await model(),P=new PptxGenJS(),I=v=>v/72;
  P.defineLayout({name:'PDF',width:I(pg[0].w),height:I(pg[0].h)});P.layout='PDF';
  pg.forEach(m=>{
    const sl=P.addSlide();
    m.tables.forEach(t=>{
      const rows=[];
      for(let r=0;r<t.nr;r++){
        const row=[];
        t.cells.filter(k=>k.r===r).sort((a,b)=>a.c-b.c).forEach(k=>{
          const cxk=complex(k),ps=cxk?[]:cellParas(k),p0=ps[0],fl=cellFill(m,k),ln=on=>on?{type:'solid',pt:.75,color:'000000'}:{type:'none'};
          const o={fontFace:'Arial',fontSize:p0?Math.max(5,Math.round(p0.s*10)/10):8,bold:!!(p0&&p0.b),italic:!!(p0&&p0.i),align:p0?p0.al:'left',valign:'middle',color:'000000',border:[ln(k.bt),ln(k.br),ln(k.bb),ln(k.bl)],margin:0.02};
          if(fl)o.fill={color:fl};if(k.cs>1)o.colspan=k.cs;if(k.rs>1)o.rowspan=k.rs;
          row.push({text:ps.map(p=>p.t).join('\n'),options:o});
        });
        rows.push(row);
      }
      if(rows.every(r=>r.length===0))return;
      sl.addTable(rows,{x:I(t.x0),y:I(t.y0),colW:t.xs.slice(1).map((x,i)=>I(x-t.xs[i])),rowH:t.ys.slice(1).map((y,i)=>I(y-t.ys[i])),autoPage:false});
    });
    toLines([...m.free,...m.tables.flatMap(t=>t.cells.filter(complex).flatMap(k=>k.tx))],1.2).forEach(l=>l.seg.forEach(s=>{
      sl.addText(s.t,{x:I(s.x),y:I(l.y-l.s*1.0),w:I(s.x1-s.x)*1.12+.05,h:I(l.s*1.35),fontFace:'Arial',fontSize:Math.max(5,Math.round(s.s*10)/10),bold:!!s.b,italic:!!s.i,margin:0,valign:'top',align:'left',wrap:false,color:'000000'});
    }));
    m.imgs.forEach(i=>sl.addImage({data:i.png.replace(/^data:/,''),x:I(i.x),y:I(i.y),w:I(i.w),h:I(i.h)}));
  });
  return P.write({outputType:'blob'});
}

const run=(fn,ext)=>async()=>{if(need())return;toast('Convirtiendo… puede tardar unos segundos');try{const b=await fn();if(b)await save(b,fname+ext)}catch(err){console.error(err);dbg('fallo',err);const m=err&&err.message?err.message:String(err);try{TP.dialog('No se pudo convertir','<p>'+esc(m)+'</p><p class="note">Si el problema sigue, abre Ayuda → Diagnóstico, descarga el informe y envíamelo.</p>',[{label:'Cerrar',value:true}])}catch(e){toast(m)}}};
A.p2doc=run(toWord,'.docx');A.p2xls=run(toExcel,'.xlsx');A.p2ppt=run(toPpt,'.pptx');
window.TPConvert={toWord,toExcel,toPpt,model,analyze:grab,findTables,cellParas,toLines,toParas,alignIn,cellFill,complex,cl,nearest,TOL};
})();

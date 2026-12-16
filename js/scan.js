/* Escáner de documentos con cámara: captura, recorte con perspectiva, saneado y PDF. */
(()=>{
const st=document.createElement('style');
st.textContent=`#sc{position:fixed;inset:0;z-index:60;background:#0d0f14;color:#fff;display:none;flex-direction:column;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}
#sc.on{display:flex}.sch{display:flex;align-items:center;gap:10px;padding:10px 12px}.sch b{flex:1;text-align:center}
#scb{flex:1;min-height:0;display:grid;place-items:center;overflow:hidden}
#scb video,#scb canvas{max-width:100%;max-height:100%;touch-action:none;-webkit-user-select:none;user-select:none}
#scf{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;align-items:center;padding:12px}
#scf .chip{background:#252838;color:#fff}#scf .chip[aria-pressed=true],#scf .chip.go{background:#e14016}
.shut{width:70px;height:70px;border-radius:50%;background:#fff;border:6px solid #e14016;padding:0}`;
document.head.append(st);
const root=document.createElement('div');root.id='sc';
root.innerHTML='<div class="sch"><button class="hb" id="scx">Cerrar</button><b id="sct">Escáner</b><button class="hb solid" id="scd">Terminar (0)</button></div><div id="scb"><video id="scv" playsinline muted autoplay></video><canvas id="scc" hidden></canvas></div><div id="scf"></div>';
document.body.append(root);
const g=id=>document.getElementById(id),vid=g('scv'),ed=g('scc'),foot=g('scf'),gal=document.createElement('input'),cam=document.createElement('input');
gal.type=cam.type='file';gal.accept=cam.accept='image/*';cam.capture='environment';gal.hidden=cam.hidden=true;root.append(gal,cam);
let pages=[],raw=null,q=[],filt='color',stream=null,drag=-1;

const chip=(t,f,cls,pressed)=>{const b=document.createElement('button');b.className='chip '+(cls||'');b.textContent=t;if(pressed!==undefined)b.setAttribute('aria-pressed',pressed);b.onclick=f;foot.append(b);return b};
const count=()=>{g('scd').textContent='Terminar ('+pages.length+')'};
async function startCam(){
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false});
    vid.srcObject=stream;vid.hidden=false;
  }catch(e){vid.hidden=true;toast('No hay acceso a la cámara. Usa los botones de abajo.')}
}
function stopCam(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}}
async function camMode(){
  ed.hidden=true;foot.innerHTML='';g('sct').textContent='Escáner';count();
  if(!stream)await startCam();else vid.hidden=false;
  chip('Galería',()=>gal.click());
  if(stream)chip('',shoot,'shut').setAttribute('aria-label','Tomar foto');
  chip('Cámara del sistema',()=>cam.click());
}
function shoot(){
  if(!vid.videoWidth)return toast('La cámara aún no está lista');
  raw=document.createElement('canvas');raw.width=vid.videoWidth;raw.height=vid.videoHeight;raw.getContext('2d').drawImage(vid,0,0);edit();
}
async function fromFile(f){
  const bm=await createImageBitmap(f),k=Math.min(1,2400/Math.max(bm.width,bm.height));
  raw=document.createElement('canvas');raw.width=Math.round(bm.width*k);raw.height=Math.round(bm.height*k);raw.getContext('2d').drawImage(bm,0,0,raw.width,raw.height);edit();
}
gal.onchange=cam.onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)try{await fromFile(f)}catch(x){toast('No se pudo leer la imagen')}};

function defQ(){const w=raw.width,h=raw.height;q=[[.06*w,.06*h],[.94*w,.06*h],[.94*w,.94*h],[.06*w,.94*h]]}
function auto(){
  const k=Math.min(1,220/raw.width),w=Math.round(raw.width*k),h=Math.round(raw.height*k),c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d');x.drawImage(raw,0,0,w,h);const d=x.getImageData(0,0,w,h).data,L=new Float32Array(w*h);let m=0;
  for(let i=0;i<w*h;i++){L[i]=.3*d[4*i]+.59*d[4*i+1]+.11*d[4*i+2];m+=L[i]}m/=w*h;
  const rc=new Uint16Array(h),cc=new Uint16Array(w);
  for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++)if(L[y*w+xx]>m*1.05){rc[y]++;cc[xx]++}
  const a=(arr,n)=>{let s=0,e=arr.length-1;while(s<e&&arr[s]<n)s++;while(e>s&&arr[e]<n)e--;return[s,e]};
  const[y0,y1]=a(rc,w*.15),[x0,x1]=a(cc,h*.15);
  if(x1-x0<w*.25||y1-y0<h*.25)return toast('No pude detectar el borde; ajusta las esquinas a mano');
  q=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(p=>[p[0]/k,p[1]/k]);draw();
}
function edit(){
  vid.hidden=true;ed.hidden=false;g('sct').textContent='Ajusta las esquinas';defQ();
  const k=Math.min(1,1100/Math.max(raw.width,raw.height));ed.width=Math.round(raw.width*k);ed.height=Math.round(raw.height*k);
  foot.innerHTML='';
  [['Color','color'],['Grises','gray'],['Blanco y negro','bw'],['Original','orig']].forEach(([t,f])=>chip(t,e=>{filt=f;[...foot.querySelectorAll('[aria-pressed]')].forEach(b=>b.setAttribute('aria-pressed',b===e.currentTarget))},'',f===filt));
  chip('Autoajustar',auto);chip('Girar',rot);chip('Repetir',camMode);chip('Agregar página',apply,'go');
  draw();
}
function draw(){
  const x=ed.getContext('2d'),k=ed.width/raw.width;x.drawImage(raw,0,0,ed.width,ed.height);
  x.strokeStyle='#e14016';x.lineWidth=3;x.fillStyle='rgba(225,64,22,.12)';x.beginPath();q.forEach((p,i)=>i?x.lineTo(p[0]*k,p[1]*k):x.moveTo(p[0]*k,p[1]*k));x.closePath();x.fill();x.stroke();
  q.forEach(p=>{x.beginPath();x.arc(p[0]*k,p[1]*k,16,0,7);x.fillStyle='#fff';x.fill();x.stroke()});
}
const pos=e=>{const r=ed.getBoundingClientRect(),k=ed.width/raw.width;return[(e.clientX-r.left)*ed.width/r.width/k,(e.clientY-r.top)*ed.height/r.height/k]};
ed.onpointerdown=e=>{const[x,y]=pos(e),lim=60*raw.width/ed.getBoundingClientRect().width;let b=-1,bd=lim;q.forEach((p,i)=>{const dd=Math.hypot(p[0]-x,p[1]-y);if(dd<bd){bd=dd;b=i}});drag=b;if(b>=0)ed.setPointerCapture(e.pointerId)};
ed.onpointermove=e=>{if(drag<0)return;const[x,y]=pos(e);q[drag]=[Math.max(0,Math.min(raw.width,x)),Math.max(0,Math.min(raw.height,y))];draw()};
ed.onpointerup=ed.onpointercancel=()=>{drag=-1};
function rot(){const c=document.createElement('canvas');c.width=raw.height;c.height=raw.width;const x=c.getContext('2d');x.translate(c.width,0);x.rotate(Math.PI/2);x.drawImage(raw,0,0);raw=c;edit()}

function homog(s,d){
  const A=[],b=[];
  for(let i=0;i<4;i++){const[x,y]=s[i],[u,v]=d[i];A.push([x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]);b.push(u,v)}
  for(let i=0;i<8;i++){let p=i;for(let r=i+1;r<8;r++)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;[A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]];
    for(let r=i+1;r<8;r++){const f=A[r][i]/A[i][i];for(let c=i;c<8;c++)A[r][c]-=f*A[i][c];b[r]-=f*b[i]}}
  const h=Array(8);for(let i=7;i>=0;i--){let t=b[i];for(let c=i+1;c<8;c++)t-=A[i][c]*h[c];h[i]=t/A[i][i]}return h;
}
function warp(){
  const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);let w=Math.max(D(q[0],q[1]),D(q[3],q[2])),h=Math.max(D(q[0],q[3]),D(q[1],q[2]));
  const k=Math.min(1,1800/Math.max(w,h));w=Math.max(20,Math.round(w*k));h=Math.max(20,Math.round(h*k));
  const H=homog([[0,0],[w,0],[w,h],[0,h]],q),sw=raw.width,sh=raw.height,sd=raw.getContext('2d').getImageData(0,0,sw,sh).data,o=document.createElement('canvas');o.width=w;o.height=h;
  const ox=o.getContext('2d'),im=ox.createImageData(w,h),od=im.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const dn=H[6]*x+H[7]*y+1,sx=(H[0]*x+H[1]*y+H[2])/dn,sy=(H[3]*x+H[4]*y+H[5])/dn,x0=Math.floor(sx),y0=Math.floor(sy),fx=sx-x0,fy=sy-y0,o4=4*(y*w+x);
    if(x0<0||y0<0||x0>=sw-1||y0>=sh-1){od[o4]=od[o4+1]=od[o4+2]=255;od[o4+3]=255;continue}
    const i=4*(y0*sw+x0);
    for(let c=0;c<3;c++)od[o4+c]=(sd[i+c]*(1-fx)+sd[i+4+c]*fx)*(1-fy)+(sd[i+4*sw+c]*(1-fx)+sd[i+4*sw+4+c]*fx)*fy;
    od[o4+3]=255;
  }
  ox.putImageData(im,0,0);return o;
}
function fx(c,f){
  if(f==='orig')return c;
  const w=c.width,h=c.height,n=w*h,x=c.getContext('2d'),im=x.getImageData(0,0,w,h),d=im.data,L=new Float32Array(n),hist=new Uint32Array(256);
  for(let i=0;i<n;i++){L[i]=.299*d[4*i]+.587*d[4*i+1]+.114*d[4*i+2];hist[L[i]|0]++}
  let lo=0,hi=255,a=0;while(lo<255&&(a+=hist[lo])<n*.02)lo++;a=0;while(hi>0&&(a+=hist[hi])<n*.02)hi--;
  const sc=255/Math.max(20,hi-lo),cl=v=>v<0?0:v>255?255:v;
  if(f==='bw'){
    const W=w+1,I=new Float64Array(W*(h+1));
    for(let y=0;y<h;y++){let r=0;for(let xx=0;xx<w;xx++){r+=L[y*w+xx];I[(y+1)*W+xx+1]=I[y*W+xx+1]+r}}
    const R=Math.max(8,w>>4);
    for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){
      const x0=Math.max(0,xx-R),x1=Math.min(w,xx+R+1),y0=Math.max(0,y-R),y1=Math.min(h,y+R+1),m=(I[y1*W+x1]-I[y0*W+x1]-I[y1*W+x0]+I[y0*W+x0])/((x1-x0)*(y1-y0)),v=L[y*w+xx]>m*.9?255:0,o=4*(y*w+xx);
      d[o]=d[o+1]=d[o+2]=v;
    }
  }else for(let i=0;i<n;i++){
    const o=4*i;
    if(f==='gray')d[o]=d[o+1]=d[o+2]=cl((L[i]-lo)*sc);
    else{d[o]=cl((d[o]-lo)*sc);d[o+1]=cl((d[o+1]-lo)*sc);d[o+2]=cl((d[o+2]-lo)*sc)}
  }
  x.putImageData(im,0,0);return c;
}
function apply(){
  toast('Procesando…');
  setTimeout(()=>{try{pages.push(fx(warp(),filt));toast('Página '+pages.length+' agregada');camMode()}catch(e){console.error(e);toast('No se pudo procesar la foto')}},30);
}
async function done(){
  if(!pages.length)return toast('Aún no agregaste páginas');
  const d=await PDFLib.PDFDocument.create();
  for(const c of pages){
    const im=await d.embedJpg(Uint8Array.from(atob(c.toDataURL('image/jpeg',.88).split(',')[1]),ch=>ch.charCodeAt(0))),w=595,h=w*c.height/c.width;
    d.addPage([w,h]).drawImage(im,{x:0,y:0,width:w,height:h});
  }
  fname='escaneo';ann=[];cur=0;await load(await d.save());close();toast('PDF creado: edítalo o toca Guardar');
}
function close(){stopCam();root.classList.remove('on')}
g('scx').onclick=()=>{if(pages.length&&!confirmClose())return;close()};
const confirmClose=()=>{if(confirmClose.t&&Date.now()-confirmClose.t<4000)return true;confirmClose.t=Date.now();toast('Tienes páginas sin guardar. Toca Cerrar otra vez para salir');return false};
g('scd').onclick=done;
A.scan=()=>{if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)toast('Este navegador no permite cámara en vivo; usa la cámara del sistema');pages=[];stream=null;root.classList.add('on');camMode()};
})();

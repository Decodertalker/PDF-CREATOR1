/* Taller PDF — Imagen a texto (OCR). Función aparte: no toca el PDF abierto.
   Usa Tesseract.js, que se descarga solo la primera vez que se usa (hace falta conexión). */
(()=>{
const TP=window.TP,Q=s=>document.querySelector(s);
const TESS='https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/5.1.1/tesseract.min.js';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let libP=null;
const loadTess=()=>window.Tesseract?Promise.resolve():(libP=libP||new Promise((ok,no)=>{const s=document.createElement('script');s.src=TESS;s.onload=ok;s.onerror=()=>{libP=null;s.remove();no(new Error('lib'))};document.head.append(s)}));
const LANGS=[['spa+eng','Español + inglés'],['spa','Español'],['eng','Inglés'],['por','Portugués'],['fra','Francés'],['ita','Italiano'],['deu','Alemán'],['cat','Catalán']];
const STAT={'loading tesseract core':'Cargando el motor…','initializing tesseract':'Iniciando…','loading language traineddata':'Descargando el idioma…','initializing api':'Iniciando…'};

/* Prepara la imagen: tamaño adecuado y, si se pide, escala de grises con contraste automático */
function prep(src,enhance){
  const w0=src.width,h0=src.height,m=Math.max(w0,h0);let k=1;if(m<1600)k=Math.min(2.5,1800/m);else if(m>4200)k=4200/m;
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w0*k));c.height=Math.max(1,Math.round(h0*k));
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';x.drawImage(src,0,0,c.width,c.height);
  if(enhance){
    const d=x.getImageData(0,0,c.width,c.height),a=d.data,h=new Uint32Array(256),n=c.width*c.height;
    for(let i=0;i<a.length;i+=4){const g=(.299*a[i]+.587*a[i+1]+.114*a[i+2])|0;a[i]=a[i+1]=a[i+2]=g;h[g]++}
    let lo=0,hi=255,s=0;for(;lo<255;lo++){s+=h[lo];if(s>n*.01)break}s=0;for(;hi>0;hi--){s+=h[hi];if(s>n*.01)break}
    if(hi-lo>20){const f=255/(hi-lo);for(let i=0;i<a.length;i+=4){const v=Math.max(0,Math.min(255,(a[i]-lo)*f));a[i]=a[i+1]=a[i+2]=v}}
    x.putImageData(d,0,0);
  }
  return c;
}
const fileItem=f=>({name:f.name||'imagen',url:URL.createObjectURL(f),src:()=>createImageBitmap(f)});
const pageItem=()=>({name:`Página ${cur+1}`,src:async()=>{
  const p=await doc.getPage(cur+1),v1=p.getViewport({scale:1}),v=p.getViewport({scale:Math.min(3,Math.max(1.5,2200/Math.max(v1.width,v1.height)))}),c=document.createElement('canvas');
  c.width=Math.round(v.width);c.height=Math.round(v.height);await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;return c}});

async function open(first){
  let items=first||[],busy=false,closed=false,worker=null,wlang='',stamp=0,self=null;
  const body=`<div class="ocr">
    <div class="ocr-zone" tabindex="0" role="button" aria-label="Elegir imágenes"><svg class="ic" aria-hidden="true"><use href="#i-image"/></svg><b>Elegir imágenes</b><small>o suéltalas aquí · también puedes pegarlas con Ctrl+V</small></div>
    <input type="file" accept="image/*" multiple hidden>
    <div class="ocr-thumbs"></div>
    <div class="fr2"><div class="fr"><label>Idioma del texto</label><select class="inp" id="ocL">${LANGS.map(l=>`<option value="${l[0]}">${l[1]}</option>`).join('')}</select></div>
    <div class="fr"><label>Opciones</label><label class="chk"><input type="checkbox" id="ocE" checked> Mejorar la imagen</label></div></div>
    <div class="ocr-prog" hidden><div class="ocr-bar"><i></i></div><span aria-live="polite"></span></div>
    <textarea class="ta" id="ocT" rows="9" placeholder="El texto reconocido aparecerá aquí. Puedes corregirlo antes de copiarlo."></textarea>
    <div class="ocr-act"><button class="chip" data-o="copy">Copiar</button><button class="chip" data-o="txt">Guardar .txt</button><button class="chip" data-o="pdf">Crear PDF</button><button class="chip" data-o="redo">Reconocer de nuevo</button></div></div>`;
  const done=TP.dialog('Imagen a texto',body,[{label:'Cerrar',value:true}],bg=>{
    self=bg;const $=s=>bg.querySelector(s),zone=$('.ocr-zone'),fi=$('input[type=file]'),th=$('.ocr-thumbs'),ta=$('#ocT'),prog=$('.ocr-prog'),bar=prog.querySelector('i'),lab=prog.querySelector('span');
    const setP=(t,p)=>{prog.hidden=false;lab.textContent=t;bar.style.width=Math.round((p||0)*100)+'%'};
    const renderThumbs=()=>{th.innerHTML=items.map(i=>i.url?`<img alt="" src="${i.url}" title="${esc(i.name)}">`:`<span class="pg">${esc(i.name)}</span>`).join('');th.hidden=!items.length};
    const add=fs=>{fs=[...fs].filter(f=>f.type.startsWith('image/'));if(!fs.length)return toast('Elige imágenes (JPG, PNG, WebP…)');items=fs.map(fileItem);renderThumbs();run()};
    zone.onclick=()=>fi.click();zone.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fi.click()}};
    fi.onchange=()=>{add(fi.files);fi.value=''};
    ['dragenter','dragover','dragleave','drop'].forEach(ev=>zone.addEventListener(ev,e=>{e.preventDefault();e.stopPropagation();if(ev==='dragenter'||ev==='dragover')zone.classList.add('hot');else zone.classList.remove('hot');if(ev==='drop')add(e.dataTransfer.files)}));
    bg.addEventListener('paste',e=>{const f=[...(e.clipboardData?e.clipboardData.files:[])];if(f.length){e.preventDefault();e.stopPropagation();add(f)}},true);
    const progress=(i,m)=>{if(closed)return;if(m.status==='recognizing text')setP(`Reconociendo${items.length>1?` (${i+1} de ${items.length})`:''}… ${Math.round(m.progress*100)} %`,(i+m.progress)/items.length);else if(STAT[m.status])setP(STAT[m.status],0)};
    async function run(){
      if(busy||!items.length)return;busy=true;const my=++stamp;ta.value='';ta.placeholder='Reconociendo…';setP('Cargando el motor…',0);
      try{
        try{await loadTess()}catch(e){throw new Error('No se pudo cargar el motor de reconocimiento. La primera vez necesita conexión a internet.')}
        const lang=$('#ocL').value;
        if(!worker||wlang!==lang){if(worker){try{await worker.terminate()}catch(e){}worker=null}wlang=lang;worker=await Tesseract.createWorker(lang,1,{logger:m=>progress(run.i||0,m)})}
        const out=[];
        for(let i=0;i<items.length;i++){
          if(closed||my!==stamp)return;run.i=i;
          const c=prep(await items[i].src(),$('#ocE').checked),r=await worker.recognize(c),t=(r.data.text||'').trim();
          out.push((items.length>1?`— ${items[i].name} —\n`:'')+t);
        }
        if(closed)return;
        const all=out.join('\n\n').trim();ta.value=all;ta.placeholder='';
        setP(all?'Listo. Revisa el texto y corrige lo que haga falta.':'No se encontró texto. Prueba con una imagen más nítida o cambia el idioma.',1);
        if(all)ta.focus();
      }catch(e){if(!closed){ta.placeholder='';setP(e&&e.message||'No se pudo reconocer el texto.',0);bar.style.width='0'}}
      finally{busy=false}
    }
    $('#ocL').onchange=()=>{if(items.length)run()};$('#ocE').onchange=()=>{if(items.length)run()};
    bg.querySelectorAll('[data-o]').forEach(b=>b.onclick=async()=>{
      const o=b.dataset.o,t=ta.value;
      if(o==='redo'){if(items.length)run();else fi.click();return}
      if(!t.trim())return toast('Todavía no hay texto');
      if(o==='copy'){try{await navigator.clipboard.writeText(t)}catch(e){ta.select();document.execCommand('copy')}toast('Texto copiado')}
      else if(o==='txt'){await save(new Blob([t],{type:'text/plain'}),(items[0]&&items[0].name||'texto').replace(/\.[a-z0-9]+$/i,'')+'.txt')}
      else if(o==='pdf'){bg.querySelector('.row .btn').click();await txt2pdf(t)}
    });
    renderThumbs();if(items.length)run();
    bg._stop=()=>{closed=true;items.forEach(i=>i.url&&URL.revokeObjectURL(i.url));if(worker)worker.terminate().catch(()=>{})};
  });
  await done;if(self&&self._stop)self._stop();
}
Object.assign(A,{
  ocr:()=>open(),
  ocrpage:()=>{if(need())return;open([pageItem()])}
});
})();

/* Taller PDF v1.6 — operaciones de páginas: dividir, extraer, unir en posición, recortar,
   marca de agua, numeración, formularios y reordenar miniaturas arrastrando. */
(()=>{
const Q=s=>document.querySelector(s);
const TP=window.TP,esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const {rgb,degrees,StandardFonts,PDFDocument}=PDFLib;
const kind=f=>f instanceof PDFLib.PDFTextField?'text':f instanceof PDFLib.PDFCheckBox?'check':f instanceof PDFLib.PDFDropdown?'drop':f instanceof PDFLib.PDFRadioGroup?'radio':'';
const hex=h=>{const m=/^#?([0-9a-f]{6})$/i.exec(h||'');const n=m?parseInt(m[1],16):0;return rgb((n>>16&255)/255,(n>>8&255)/255,(n&255)/255)};

/* "1-3, 5, 8-" -> [[0,1,2],[4],[7..n-1]] ; null si no es válido */
function parseRanges(s,n){
  const out=[];
  for(const part of String(s).split(/[,;]+/).map(x=>x.trim()).filter(Boolean)){
    const m=/^(\d*)\s*-\s*(\d*)$/.exec(part)||/^(\d+)$/.exec(part);if(!m)return null;
    let a,b;if(m.length===2){a=b=+m[1]}else{a=m[1]?+m[1]:1;b=m[2]?+m[2]:n}
    if(!(a>=1&&b>=1&&a<=n&&b<=n))return null;
    const r=[];if(a<=b)for(let i=a;i<=b;i++)r.push(i-1);else for(let i=a;i>=b;i--)r.push(i-1);
    out.push(r);
  }
  return out.length?out:null;
}
const pagesSel=(mode,txt,n,c)=>mode==='all'?[...Array(n).keys()]:mode==='cur'?[c]:(()=>{const r=parseRanges(txt,n);return r?[...new Set(r.flat())].sort((a,b)=>a-b):null})();
const pagesField=(n)=>`<div class="fr"><label>Páginas</label><select id="pm" class="inp"><option value="all">Todas (${n})</option><option value="cur">Solo la actual</option><option value="rng">Intervalo…</option></select></div>
  <div class="fr" id="pmr" hidden><label>Intervalo</label><input id="pr" class="inp" placeholder="Ej.: 1-3, 5, 8-"></div>`;
const pagesInit=bg=>{const s=bg.querySelector('#pm'),r=bg.querySelector('#pmr');s.onchange=()=>{r.hidden=s.value!=='rng';if(!r.hidden)bg.querySelector('#pr').focus()}};
const pagesRead=bg=>{
  const n=doc.numPages,p=pagesSel(bg.querySelector('#pm').value,bg.querySelector('#pr').value,n,cur);
  if(!p||!p.length){toast('Intervalo no válido. Ejemplo: 1-3, 5, 8-');return null}return p;
};
const sub=async(d,idx)=>{const n=await PDFDocument.create();(await n.copyPages(d,idx)).forEach(p=>n.addPage(p));return n};

/* ---------- extraer ---------- */
const extract=async()=>{
  if(need())return;const n=doc.numPages;
  const r=await TP.dialog('Extraer páginas',`<div class="fr"><label>Páginas a extraer</label><input id="er" class="inp" placeholder="Ej.: 1-3, 5, 8-" value="${cur+1}"></div><p class="note">Se crea un PDF nuevo; el documento actual no cambia.</p>`,
    [{label:'Cancelar',alt:1,value:false},{label:'Extraer',value:bg=>{const x=parseRanges(bg.querySelector('#er').value,n);if(!x){toast('Intervalo no válido. Ejemplo: 1-3, 5, 8-');return}return x.flat()}}],
    bg=>setTimeout(()=>{const i=bg.querySelector('#er');i.focus();i.select()},80));
  if(!r)return;
  hcommit();const d=await bake(),o=await sub(d,r);
  if(await save(await o.save(),`${fname}-extracto.pdf`))toast(`${r.length} página${r.length>1?'s':''} extraída${r.length>1?'s':''}`);
};

/* ---------- dividir ---------- */
const split=async()=>{
  if(need())return;const n=doc.numPages;if(n<2)return toast('El PDF solo tiene una página');
  const r=await TP.dialog('Dividir PDF',`<div class="fr"><label>Dividir</label><select id="sm" class="inp"><option value="n">Cada N páginas</option><option value="r">Por intervalos</option></select></div>
    <div class="fr" id="sn"><label>Páginas por archivo</label><input id="sv" type="number" min="1" max="${n}" value="1" class="inp"></div>
    <div class="fr" id="sr" hidden><label>Intervalos (uno por archivo)</label><input id="spx" class="inp" placeholder="Ej.: 1-3, 4-6, 7-"></div>
    <p class="note">Se descarga un ZIP con los archivos.</p>`,
    [{label:'Cancelar',alt:1,value:false},{label:'Dividir',value:bg=>{
      if(bg.querySelector('#sm').value==='n'){const k=Math.max(1,Math.min(n,parseInt(bg.querySelector('#sv').value)||1)),g=[];for(let i=0;i<n;i+=k)g.push(Array.from({length:Math.min(k,n-i)},(_,j)=>i+j));return g}
      const x=parseRanges(bg.querySelector('#spx').value,n);if(!x){toast('Intervalos no válidos. Ejemplo: 1-3, 4-6, 7-');return}return x}}],
    bg=>{const m=bg.querySelector('#sm');m.onchange=()=>{bg.querySelector('#sn').hidden=m.value!=='n';bg.querySelector('#sr').hidden=m.value!=='r'}});
  if(!r)return;
  toast('Dividiendo…');hcommit();const d=await bake(),z=new JSZip(),pad=String(r.length).length;
  for(let i=0;i<r.length;i++){const o=await sub(d,r[i]);z.file(`${fname}-${String(i+1).padStart(pad,'0')}.pdf`,await o.save())}
  if(await save(await z.generateAsync({type:'blob'}),`${fname}-dividido.zip`))toast(`${r.length} archivos creados`);
};

/* ---------- unir en una posición ---------- */
const merge=()=>Q('#fMerge').click();
Q('#fMerge').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;if(need())return;
  try{
    const src=await PDFDocument.load(await f.arrayBuffer(),{ignoreEncryption:true}),m=src.getPageCount(),n=doc.numPages;
    const pos=await TP.dialog('Unir PDF',`<p><b>${esc(f.name)}</b> · ${m} página${m>1?'s':''}</p><div class="fr"><label>Insertar</label><select id="mp" class="inp"><option value="${n}">Al final</option><option value="0">Al principio</option><option value="${cur+1}" selected>Después de la página ${cur+1}</option></select></div>`,
      [{label:'Cancelar',alt:1,value:false},{label:'Unir',value:bg=>+bg.querySelector('#mp').value}]);
    if(pos===false||pos===undefined)return;
    await struct(async d=>{const ps=await d.copyPages(src,src.getPageIndices());ps.forEach((p,i)=>d.insertPage(pos+i,p))});
    cur=Math.min(pos,doc.numPages-1);show();toast(`${m} página${m>1?'s':''} unida${m>1?'s':''}`);
  }catch(x){toast('No se pudo unir ese PDF')}
};

/* ---------- recortar ---------- */
const crop=async()=>{
  if(need())return;
  const pg=(await bake()).getPage(cur),mp=pgMap(pg),u='pt';
  const r=await TP.dialog('Recortar páginas',`<div class="fr2"><div class="fr"><label>Arriba (${u})</label><input id="c0" type="number" min="0" value="0" class="inp"></div><div class="fr"><label>Abajo (${u})</label><input id="c1" type="number" min="0" value="0" class="inp"></div>
    <div class="fr"><label>Izquierda (${u})</label><input id="c2" type="number" min="0" value="0" class="inp"></div><div class="fr"><label>Derecha (${u})</label><input id="c3" type="number" min="0" value="0" class="inp"></div></div>
    <div class="fr"><label>Aplicar a</label><select id="cmode" class="inp"><option value="cur">Solo la página actual</option><option value="all">Todas las páginas</option></select></div>
    <p class="note">Página actual: ${Math.round(mp.vw)} × ${Math.round(mp.vh)} pt. El recorte oculta el contenido, no lo borra; para eliminar información usa Censurar.</p>`,
    [{label:'Cancelar',alt:1,value:false},{label:'Recortar',value:bg=>{
      const v=[0,1,2,3].map(i=>Math.max(0,+bg.querySelector('#c'+i).value||0));
      if(v.every(x=>!x)){toast('Indica algún margen');return}
      if(v[0]+v[1]>=mp.vh-20||v[2]+v[3]>=mp.vw-20){toast('Los márgenes dejan la página sin contenido');return}
      return{v,all:bg.querySelector('#cmode').value==='all'}}}]);
  if(!r)return;
  await struct(async d=>{
    const idx=r.all?d.getPageIndices():[cur];
    for(const i of idx){
      const p=d.getPage(i),m=pgMap(p),[t,b,l,rr]=r.v;
      if(t+b>=m.vh-5||l+rr>=m.vw-5)continue;
      const c=[m.P(l,t),m.P(m.vw-rr,m.vh-b)],x0=Math.min(c[0][0],c[1][0]),y0=Math.min(c[0][1],c[1][1]),x1=Math.max(c[0][0],c[1][0]),y1=Math.max(c[0][1],c[1][1]);
      p.setCropBox(x0,y0,x1-x0,y1-y0);
    }
  });
  toast('Recorte aplicado');
};

/* ---------- marca de agua ---------- */
const wmark=async()=>{
  if(need())return;
  const r=await TP.dialog('Marca de agua',`<div class="fr"><label>Texto</label><input id="wt" class="inp" value="CONFIDENCIAL"></div>
    <div class="fr2"><div class="fr"><label>Tamaño</label><input id="ws" type="number" min="8" max="300" value="72" class="inp"></div><div class="fr"><label>Opacidad (%)</label><input id="wo" type="number" min="5" max="100" value="20" class="inp"></div>
    <div class="fr"><label>Ángulo (°)</label><input id="wa" type="number" min="-180" max="180" value="45" class="inp"></div><div class="fr"><label>Color</label><input id="wc" type="color" value="#888888" class="inp"></div></div>${pagesField(doc.numPages)}`,
    [{label:'Cancelar',alt:1,value:false},{label:'Aplicar',value:bg=>{const t=clean(bg.querySelector('#wt').value).trim();if(!t){toast('Escribe el texto');return}const p=pagesRead(bg);if(!p)return;
      return{t,p,s:Math.max(8,+bg.querySelector('#ws').value||72),o:Math.min(1,Math.max(.05,(+bg.querySelector('#wo').value||20)/100)),a:+bg.querySelector('#wa').value||0,c:bg.querySelector('#wc').value}}}],pagesInit);
  if(!r)return;
  await struct(async d=>{
    const f=await d.embedFont(StandardFonts.HelveticaBold),tw=f.widthOfTextAtSize(r.t,r.s),th=r.s*.7;
    for(const i of r.p){
      const pg=d.getPage(i),m=pgMap(pg),C=m.P(m.vw/2,m.vh/2),ph=(m.R-r.a)*Math.PI/180;
      // a>0 = texto ascendente (antihorario) visto en pantalla
      const ox=C[0]-(tw/2*Math.cos(ph)-th/2*Math.sin(ph)),oy=C[1]-(tw/2*Math.sin(ph)+th/2*Math.cos(ph));
      pg.drawText(r.t,{x:ox,y:oy,size:r.s,font:f,color:hex(r.c),opacity:r.o,rotate:degrees(m.R+r.a)});
    }
  });
  toast('Marca de agua añadida');
};

/* ---------- numeración ---------- */
const numbers=async()=>{
  if(need())return;
  const r=await TP.dialog('Numerar páginas',`<div class="fr"><label>Posición</label><select id="np" class="inp"><option value="bc">Abajo, centro</option><option value="br">Abajo, derecha</option><option value="bl">Abajo, izquierda</option><option value="tc">Arriba, centro</option><option value="tr">Arriba, derecha</option><option value="tl">Arriba, izquierda</option></select></div>
    <div class="fr"><label>Formato</label><select id="nf" class="inp"><option value="{n}">1</option><option value="Página {n}">Página 1</option><option value="Página {n} de {t}">Página 1 de N</option><option value="{n} / {t}">1 / N</option><option value="- {n} -">- 1 -</option></select></div>
    <div class="fr2"><div class="fr"><label>Empezar en</label><input id="nst" type="number" value="1" class="inp"></div><div class="fr"><label>Tamaño</label><input id="nz" type="number" min="6" max="40" value="11" class="inp"></div></div>${pagesField(doc.numPages)}`,
    [{label:'Cancelar',alt:1,value:false},{label:'Aplicar',value:bg=>{const p=pagesRead(bg);if(!p)return;return{p,pos:bg.querySelector('#np').value,f:bg.querySelector('#nf').value,st:parseInt(bg.querySelector('#nst').value)||1,s:Math.max(6,+bg.querySelector('#nz').value||11)}}}],pagesInit);
  if(!r)return;
  await struct(async d=>{
    const f=await d.embedFont(StandardFonts.Helvetica),tot=d.getPageCount(),mg=28;
    r.p.forEach((i,k)=>{
      const pg=d.getPage(i),m=pgMap(pg),t=r.f.replace('{n}',r.st+k).replace('{t}',r.st+r.p.length-1),w=f.widthOfTextAtSize(t,r.s),ax=r.pos[1]==='l'?0:r.pos[1]==='c'?.5:1,
        vx=r.pos[1]==='l'?mg:r.pos[1]==='c'?m.vw/2:m.vw-mg,vy=r.pos[0]==='b'?m.vh-mg+r.s*.3:mg+r.s*.7,P=m.P(vx,vy),a=m.R*Math.PI/180;
      pg.drawText(t,{x:P[0]-ax*w*Math.cos(a),y:P[1]-ax*w*Math.sin(a),size:r.s,font:f,color:rgb(.2,.2,.2),rotate:degrees(m.R)});
    });
  });
  toast('Páginas numeradas');
};

/* ---------- formularios ---------- */
const formfill=async()=>{
  if(need())return;
  hcommit();const d=await bake();let fields;
  try{fields=d.getForm().getFields()}catch(e){fields=[]}
  if(!fields.length)return toast('Este PDF no tiene campos de formulario');
  const rows=fields.map((f,i)=>{
    const k=kind(f),nm=esc(f.getName());
    if(k==='text')return`<div class="fr"><label>${nm}</label><input class="inp" data-i="${i}" value="${esc(f.getText()||'')}"></div>`;
    if(k==='check')return`<label class="chk"><input type="checkbox" data-i="${i}" ${f.isChecked()?'checked':''}> ${nm}</label>`;
    if(k==='drop'||k==='radio'){const sel=(k==='drop'?f.getSelected()[0]:f.getSelected())||'';return`<div class="fr"><label>${nm}</label><select class="inp" data-i="${i}"><option value=""></option>${f.getOptions().map(o=>`<option ${o===sel?'selected':''}>${esc(o)}</option>`).join('')}</select></div>`}
    return'';
  }).join('');
  const r=await TP.dialog('Rellenar formulario',`<div class="form-body">${rows}</div>`,[{label:'Cancelar',alt:1,value:false},{label:'Aplicar',value:bg=>[...bg.querySelectorAll('[data-i]')].map(e=>[+e.dataset.i,e.type==='checkbox'?e.checked:e.value])}]);
  if(!r)return;
  await struct(async doc2=>{
    const fm=doc2.getForm(),fs=fm.getFields();
    for(const [i,v] of r){const f=fs[i],k=kind(f);
      try{if(k==='text')f.setText(clean(v)||undefined);else if(k==='check')v?f.check():f.uncheck();else if(k==='drop'){v?f.select(v):f.clear()}else if(k==='radio'&&v)f.select(v)}catch(e){}}
    try{fm.updateFieldAppearances(await doc2.embedFont(StandardFonts.Helvetica))}catch(e){}
  });
  toast('Formulario actualizado');
};
const flatten=async()=>{
  if(need())return;
  hcommit();const d=await bake();let n=0;try{n=d.getForm().getFields().length}catch(e){}
  if(!n)return toast('Este PDF no tiene campos de formulario');
  await struct(async x=>{const f=x.getForm();f.updateFieldAppearances(await x.embedFont(StandardFonts.Helvetica));f.flatten()});
  toast('Formulario aplanado: ya no se puede editar');
};
Object.assign(A,{split,extract,merge,crop,wmark,numbers,formfill,flatten});

/* ---------- reordenar miniaturas arrastrando ---------- */
(()=>{
  const box=Q('#th');let st=null,line=null;
  const items=()=>[...box.querySelectorAll('.th')];
  const target=y=>{ // índice de inserción según Y (lista vertical) o X (móvil, horizontal)
    const its=items();let t=its.length;
    for(let i=0;i<its.length;i++){const r=its[i].getBoundingClientRect(),horiz=box.scrollWidth>box.clientWidth&&box.scrollHeight<=box.clientHeight+4;
      if((horiz?st.x:y)<(horiz?r.left+r.width/2:r.top+r.height/2)){t=i;break}}
    return t;
  };
  const showLine=t=>{
    if(!line){line=document.createElement('div');line.className='dropline';box.append(line)}
    const its=items(),ref=its[Math.min(t,its.length-1)],r=ref.getBoundingClientRect(),b=box.getBoundingClientRect(),horiz=box.scrollWidth>box.clientWidth&&box.scrollHeight<=box.clientHeight+4;
    if(horiz){line.style.cssText=`left:${(t>=its.length?r.right:r.left)-b.left+box.scrollLeft-2}px;top:${r.top-b.top+box.scrollTop}px;width:3px;height:${r.height}px`}
    else{line.style.cssText=`left:${r.left-b.left+box.scrollLeft}px;top:${(t>=its.length?r.bottom:r.top)-b.top+box.scrollTop-2}px;width:${r.width}px;height:3px`}
  };
  const end=()=>{if(st&&st.el)st.el.classList.remove('dragging');if(line){line.remove();line=null}st=null;document.body.classList.remove('thdrag')};
  box.addEventListener('pointerdown',e=>{
    const b=e.target.closest('.th');if(!b||e.button!==0||e.pointerType==='touch')return;
    st={el:b,i:b._i,x:e.clientX,sx:e.clientX,sy:e.clientY,on:false,t:b._i};
  });
  addEventListener('pointermove',e=>{
    if(!st)return;st.x=e.clientX;
    if(!st.on){if(Math.hypot(e.clientX-st.sx,e.clientY-st.sy)<7)return;st.on=true;st.el.classList.add('dragging');document.body.classList.add('thdrag')}
    st.t=target(e.clientY);showLine(st.t);
  });
  addEventListener('pointerup',async()=>{
    if(!st)return;const s=st;
    if(!s.on){end();return}
    end();window._thSwallow=true;setTimeout(()=>window._thSwallow=false,0);
    const n=doc.numPages;let t=s.t;if(t===s.i||t===s.i+1)return;
    const o=[...Array(n).keys()].filter(i=>i!==s.i);o.splice(t>s.i?t-1:t,0,s.i);
    cur=o.indexOf(cur);await struct(reorder(o));
  });
  addEventListener('keydown',e=>{if(e.key==='Escape'&&st)end()});
  box.addEventListener('click',e=>{if(window._thSwallow){e.stopImmediatePropagation();e.preventDefault()}},true);
})();
})();

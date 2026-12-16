/* Conversión Office <-> PDF, 100 % en el navegador. Las librerías se cargan solo al usarlas. */
(()=>{
const {rgb,StandardFonts:SF,PDFDocument:PD}=PDFLib,CDN='https://cdnjs.cloudflare.com/ajax/libs/';
const lib=u=>(lib.c[u]=lib.c[u]||new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>no(new Error('No se pudo cargar '+u));document.head.append(s)}));lib.c={};
const fonts=d=>Promise.all([SF.Helvetica,SF.HelveticaBold,SF.HelveticaOblique,SF.HelveticaBoldOblique].map(f=>d.embedFont(f)));
const ws=t=>clean(t).replace(/\s+/g,' ');
const b64=u=>Uint8Array.from(atob(u),c=>c.charCodeAt(0));

class Wr{
  constructor(d,F,W=595,H=842,M=56){Object.assign(this,{d,F,W,H,M});if(d)this.np()}
  np(){this.pg=this.d.addPage([this.W,this.H]);this.y=this.H-this.M}
  wrap(runs,size,maxW){
    const L=[];let l=[],w=0;
    for(const r of runs){const f=this.F[(r.b?1:0)+(r.i?2:0)];
      for(const tk of ws(r.t).split(/( )/)){if(!tk)continue;const tw=f.widthOfTextAtSize(tk,size);
        if(w+tw>maxW&&l.length&&tk!==' '){L.push(l);l=[];w=0}
        if(!l.length&&tk===' ')continue;l.push({t:tk,f,w:tw});w+=tw}}
    if(l.length)L.push(l);return L;
  }
  para(runs,size=11,o={}){
    const ind=o.ind||0,lh=size*1.35;
    for(const l of this.wrap(runs,size,this.W-2*this.M-ind)){
      if(this.y-lh<this.M)this.np();this.y-=lh;let x=this.M+ind;
      for(const s of l){this.pg.drawText(s.t,{x,y:this.y+size*.25,size,font:s.f,color:rgb(0,0,0)});x+=s.w}}
    this.y-=o.gap??5;
  }
  async img(u8,png){
    const im=await(png?this.d.embedPng(u8):this.d.embedJpg(u8)),s=Math.min(1,(this.W-2*this.M)/im.width,(this.H-2*this.M)/im.height),h=im.height*s;
    if(this.y-h<this.M)this.np();this.pg.drawImage(im,{x:this.M,y:this.y-h,width:im.width*s,height:h});this.y-=h+8;
  }
  table(rows){
    const n=Math.max(...rows.map(r=>r.length)),cw=(this.W-2*this.M)/n,sz=9,pad=3;
    for(const r of rows){
      const cells=Array.from({length:n},(_,i)=>this.wrap([{t:r[i]||''}],sz,cw-2*pad)),h=Math.max(1,...cells.map(c=>c.length))*sz*1.3+2*pad;
      if(this.y-h<this.M)this.np();
      cells.forEach((c,i)=>{const x=this.M+i*cw;this.pg.drawRectangle({x,y:this.y-h,width:cw,height:h,borderColor:rgb(.6,.6,.6),borderWidth:.5});
        c.forEach((l,k)=>{let tx=x+pad;l.forEach(s=>{this.pg.drawText(s.t,{x:tx,y:this.y-pad-(k+1)*sz*1.3+sz*.35,size:sz,font:s.f,color:rgb(0,0,0)});tx+=s.w})})});
      this.y-=h;
    }
    this.y-=8;
  }
}

async function docx2pdf(buf){
  await lib(CDN+'mammoth/1.6.0/mammoth.browser.min.js');
  const html=(await mammoth.convertToHtml({arrayBuffer:buf})).value,dom=new DOMParser().parseFromString(html,'text/html'),d=await PD.create(),w=new Wr(d,await fonts(d));
  const runs=(n,b=0,i=0)=>[...n.childNodes].flatMap(c=>c.nodeType===3?[{t:c.textContent,b,i}]:c.tagName==='IMG'?[]:runs(c,b||/^(STRONG|B)$/.test(c.tagName),i||/^(EM|I)$/.test(c.tagName))),HS={H1:22,H2:18,H3:15,H4:13,H5:12,H6:11};
  for(const n of dom.body.children){
    const t=n.tagName;
    if(HS[t])w.para(runs(n,1),HS[t],{gap:8});
    else if(t==='P'){w.para(runs(n),11);
      for(const im of n.querySelectorAll('img')){const m=/^data:image\/(png|jpe?g);base64,(.+)$/.exec(im.src);if(m)try{await w.img(b64(m[2]),m[1]==='png')}catch(e){}}}
    else if(t==='UL'||t==='OL')[...n.children].forEach((li,k)=>w.para([{t:t==='UL'?'• ':(k+1)+'. '},...runs(li)],11,{ind:14,gap:2}));
    else if(t==='TABLE')w.table([...n.rows].map(r=>[...r.cells].map(c=>c.textContent)));
  }
  return d;
}

async function xlsx2pdf(buf){
  await lib(CDN+'xlsx/0.18.5/xlsx.full.min.js');
  const wb=XLSX.read(buf,{type:'array'}),d=await PD.create(),F=await fonts(d);
  for(const nm of wb.SheetNames){
    const rows=XLSX.utils.sheet_to_json(wb.Sheets[nm],{header:1,raw:false,defval:''}).filter(r=>r.some(c=>String(c).trim()));if(!rows.length)continue;
    const n=Math.max(...rows.map(r=>r.length)),cw=Array.from({length:n},(_,c)=>Math.min(160,Math.max(36,Math.max(...rows.map(r=>String(r[c]??'').length))*5+8))),tot=cw.reduce((a,b)=>a+b,0),land=tot>520,W=land?842:595,H=land?595:842,M=36,k=Math.min(1,(W-2*M)/tot),sz=Math.max(5,9*k);
    let pg=d.addPage([W,H]),y=H-M;pg.drawText(clean(nm),{x:M,y:y-12,size:12,font:F[1]});y-=24;
    rows.forEach((r,ri)=>{const h=sz*1.7;if(y-h<M){pg=d.addPage([W,H]);y=H-M}let x=M;
      cw.forEach((w0,c)=>{const wd=w0*k,f=ri?F[0]:F[1];pg.drawRectangle({x,y:y-h,width:wd,height:h,borderColor:rgb(.75,.75,.75),borderWidth:.4});
        let t=ws(String(r[c]??'')).trim();while(t&&f.widthOfTextAtSize(t,sz)>wd-4)t=t.slice(0,-1);
        if(t)pg.drawText(t,{x:x+2,y:y-h+sz*.5,size:sz,font:f});x+=wd});y-=h});
  }
  if(!d.getPageCount())throw new Error('vacío');
  return d;
}

async function pptx2pdf(buf){
  const z=await JSZip.loadAsync(buf),X=async p=>new DOMParser().parseFromString(await z.file(p).async('string'),'text/xml'),E=12700;
  const sz=(await X('ppt/presentation.xml')).getElementsByTagName('p:sldSz')[0],PW=+sz.getAttribute('cx')/E,PH=+sz.getAttribute('cy')/E;
  const names=Object.keys(z.files).filter(f=>/^ppt\/slides\/slide\d+\.xml$/.test(f)).sort((a,b)=>a.match(/\d+/)[0]-b.match(/\d+/)[0]),d=await PD.create(),F=await fonts(d),wr=Object.assign(Object.create(Wr.prototype),{F});
  const geo=e=>{const o=e.getElementsByTagName('a:off')[0],x=[...e.getElementsByTagName('a:ext')].find(q=>q.hasAttribute('cx'));return o&&x?{x:+o.getAttribute('x')/E,y:+o.getAttribute('y')/E,w:+x.getAttribute('cx')/E,h:+x.getAttribute('cy')/E}:null};
  for(const nm of names){
    const pg=d.addPage([PW,PH]),sx=await X(nm),rp=nm.replace('slides/','slides/_rels/')+'.rels',rel={};
    if(z.file(rp))[...(await X(rp)).getElementsByTagName('Relationship')].forEach(r=>rel[r.getAttribute('Id')]=r.getAttribute('Target'));
    let cy=PH*.06,first=true;
    for(const e of [...sx.getElementsByTagName('*')].filter(e=>e.nodeName==='p:sp'||e.nodeName==='p:pic')){
      const g=geo(e);
      if(e.nodeName==='p:pic'){
        const bl=e.getElementsByTagName('a:blip')[0],t=bl&&rel[bl.getAttribute('r:embed')];if(!t||!g)continue;
        const path='ppt/'+t.replace('../',''),f=z.file(path),ex=path.split('.').pop().toLowerCase();
        try{if(f&&/^(png|jpe?g)$/.test(ex)){const u8=await f.async('uint8array'),im=await(ex==='png'?d.embedPng(u8):d.embedJpg(u8));pg.drawImage(im,{x:g.x,y:PH-g.y-g.h,width:g.w,height:g.h})}}catch(x){}
        continue;
      }
      const box=g||{x:PW*.06,y:cy,w:PW*.88};let top=box.y;
      for(const p of e.getElementsByTagName('a:p')){
        const rs=[...p.getElementsByTagName('a:r')].map(r=>{const pr=r.getElementsByTagName('a:rPr')[0],t=r.getElementsByTagName('a:t')[0];return{t:t?t.textContent:'',b:pr&&pr.getAttribute('b')==='1',i:pr&&pr.getAttribute('i')==='1',s:pr&&pr.getAttribute('sz')?+pr.getAttribute('sz')/100:0}});
        if(!rs.length||!rs.some(r=>r.t.trim()))continue;
        const s=rs.find(r=>r.s)?.s||(first?30:18);
        for(const l of wr.wrap(rs,s,box.w-6)){let x=box.x+3;top+=s*1.25;for(const q of l){pg.drawText(q.t,{x,y:PH-top+s*.25,size:s,font:q.f,color:rgb(0,0,0)});x+=q.w}}
        top+=s*.3;
      }
      if(!g)cy=top+8;first=false;
    }
  }
  if(!d.getPageCount())throw new Error('vacío');
  return d;
}

async function pdfLines(pj){
  const out=[],U=pdfjsLib.Util;
  for(let i=1;i<=pj.numPages;i++){
    const p=await pj.getPage(i),v=p.getViewport({scale:1}),tc=await p.getTextContent(),ls=[];
    tc.items.filter(t=>t.str.trim()).map(t=>{const m=U.transform(v.transform,t.transform);return{x:m[4],y:m[5],s:Math.hypot(m[2],m[3]),w:t.width,t:t.str}}).sort((a,b)=>a.y-b.y||a.x-b.x)
      .forEach(t=>{const l=ls.find(l=>Math.abs(l.y-t.y)<t.s*.45);l?l.it.push(t):ls.push({y:t.y,s:t.s,it:[t]})});
    ls.forEach(l=>l.it.sort((a,b)=>a.x-b.x));ls.sort((a,b)=>a.y-b.y);out.push(ls);
  }
  return out;
}
const esc=t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
async function pdf2docx(){
  const pgs=await pdfLines(await bakedPdfjs()),H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';let body='';
  pgs.forEach((ls,pi)=>{
    const ss=ls.map(l=>l.s).sort((a,b)=>a-b),med=ss[ss.length>>1]||11,ps=[];let prev=null;
    ls.forEach(l=>{const t=l.it.map(x=>x.t).join(' ').replace(/\s+/g,' ').trim(),big=l.s>med*1.25;
      if(!prev||l.y-prev.y>prev.s*1.9||big||prev.big)ps.push({t,big,s:l.s});else ps[ps.length-1].t+=' '+t;prev=Object.assign(l,{big})});
    ps.forEach(p=>{body+=`<w:p><w:r><w:rPr>${p.big?'<w:b/>':''}<w:sz w:val="${Math.max(16,Math.min(72,Math.round((p.big?p.s:med)*2)))}"/></w:rPr><w:t xml:space="preserve">${esc(p.t)}</w:t></w:r></w:p>`});
    if(pi<pgs.length-1)body+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  });
  const z=new JSZip();
  z.file('[Content_Types].xml',H+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  z.file('_rels/.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  z.file('word/document.xml',H+`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`);
  return z.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
async function pdf2xlsx(){
  await lib(CDN+'xlsx/0.18.5/xlsx.full.min.js');
  const pgs=await pdfLines(await bakedPdfjs()),wb=XLSX.utils.book_new();
  pgs.forEach((ls,i)=>{
    const rows=ls.map(l=>{const c=[];let last=null;l.it.forEach(t=>{if(last&&t.x-(last.x+last.w)<8)c[c.length-1]+=' '+t.t;else c.push(t.t);last=t});return c});
    XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows.length?rows:[['']]),('Página '+(i+1)).slice(0,31));
  });
  return new Blob([XLSX.write(wb,{type:'array',bookType:'xlsx'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
async function pdf2pptx(){
  await lib(CDN+'pptxgenjs/3.12.0/pptxgen.bundle.js');
  const pj=await bakedPdfjs(),P=new PptxGenJS();
  for(let i=1;i<=pj.numPages;i++){
    const p=await pj.getPage(i),v1=p.getViewport({scale:1}),v=p.getViewport({scale:2}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;
    await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;
    if(i===1){P.defineLayout({name:'PDF',width:v1.width/72,height:v1.height/72});P.layout='PDF'}
    P.addSlide().addImage({data:c.toDataURL('image/jpeg',.9).replace(/^data:/,''),x:0,y:0,w:v1.width/72,h:v1.height/72});
  }
  return P.write({outputType:'blob'});
}

const inp=document.createElement('input');inp.type='file';inp.hidden=true;inp.accept='.docx,.xlsx,.xls,.csv,.ods,.pptx';document.body.append(inp);
inp.onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  const x=f.name.split('.').pop().toLowerCase(),base=f.name.replace(/\.[^.]+$/,'');
  if(x==='doc'||x==='ppt')return toast('Formato antiguo: guárdalo como .docx o .pptx e inténtalo de nuevo');
  toast('Convirtiendo…');
  try{
    const buf=await f.arrayBuffer(),d=await(x==='docx'?docx2pdf:x==='pptx'?pptx2pdf:xlsx2pdf)(buf);
    fname=base;ann=[];cur=0;await load(await d.save());toast('Listo: revisa y toca Guardar');
  }catch(err){console.error(err);toast('No se pudo convertir ese archivo')}
};
const out=(fn,ext)=>async()=>{if(need())return;toast('Convirtiendo…');try{await save(await fn(),fname+ext)}catch(err){console.error(err);toast('No se pudo convertir')}};
A.office=()=>inp.click();
A.p2doc=out(pdf2docx,'.docx');A.p2xls=out(pdf2xlsx,'.xlsx');A.p2ppt=out(pdf2pptx,'.pptx');
})();

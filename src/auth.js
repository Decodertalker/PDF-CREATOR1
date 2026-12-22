/* PDFCHAR — acceso con usuario y contraseña.
   AVISO: es una web estática (sin servidor). Esta puerta frena el uso casual, pero NO es seguridad real:
   los usuarios se guardan en el navegador de cada equipo (localStorage) y quien sepa abrir las herramientas
   de desarrollo puede saltársela. Las contraseñas se guardan con sal + SHA-256, nunca en texto plano. */
(()=>{
const KEY='pdfchar-users',SES='pdfchar-session',ADMIN='admin',ASALT='pdfchar·admin·v1',AHASH='1694fcda7972f5fe281aa65261e22179acb406dc62b88c35da2cdeaf4e40c907';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function sha(t){
  try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
  catch(e){let h=2166136261;for(const c of t){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return'f'+(h>>>0).toString(16)}
}
const rnd=()=>{try{return[...crypto.getRandomValues(new Uint8Array(12))].map(x=>x.toString(16).padStart(2,'0')).join('')}catch(e){return String(Math.random()).slice(2)}};
const load=()=>{try{const u=JSON.parse(localStorage.getItem(KEY)||'{}');return u&&typeof u==='object'?u:{}}catch(e){return{}}};
const save=u=>{try{localStorage.setItem(KEY,JSON.stringify(u));return true}catch(e){return false}};
function users(){const u=load();u[ADMIN]={salt:ASALT,hash:AHASH,role:'admin'};return u} /* el administrador siempre existe y no se puede borrar ni alterar */
const who=()=>{try{return sessionStorage.getItem(SES)}catch(e){return null}};
const isAdmin=()=>who()===ADMIN;

const css=document.createElement('style');css.textContent=`
#lg{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;padding:20px;background:radial-gradient(1200px 700px at 20% 10%,#0a2a5c 0,#00112b 60%);color:#fff;font:15px/1.4 system-ui,Segoe UI,Roboto,sans-serif}
#lg .box{width:min(380px,100%);background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.15);border-radius:18px;padding:26px 24px;backdrop-filter:blur(8px);box-shadow:0 20px 60px rgba(0,0,0,.45)}
#lg h1{margin:0 0 4px;font-size:24px;letter-spacing:.5px}#lg h1 b{color:#fe6400}
#lg p{margin:0 0 18px;opacity:.75;font-size:13.5px}
#lg label{display:block;font-size:12.5px;opacity:.85;margin:12px 0 5px}
#lg input{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px;border:1.5px solid rgba(255,255,255,.22);background:rgba(0,0,0,.28);color:#fff;font:inherit;outline:none}
#lg input:focus{border-color:#fe6400;box-shadow:0 0 0 3px rgba(254,100,0,.25)}
#lg button{margin-top:18px;width:100%;padding:12px;border:0;border-radius:11px;background:#fe6400;color:#fff;font:700 15px inherit;cursor:pointer}
#lg button:disabled{opacity:.5;cursor:default}
#lg .er{min-height:20px;margin-top:12px;color:#ffb199;font-size:13px}
#au{position:fixed;inset:0;z-index:99990;display:grid;place-items:center;padding:16px;background:rgba(0,10,30,.55);backdrop-filter:blur(3px)}
#au .box{width:min(460px,100%);max-height:90vh;overflow:auto;background:var(--bg,#fff);color:var(--tx,#10203a);border-radius:16px;padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.4)}
@media (prefers-color-scheme:dark){#au .box{background:#0b1d3a;color:#eaf1ff}}
#au h3{margin:0 0 12px}#au .u{display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid rgba(128,128,128,.25)}
#au .u span{flex:1}#au .u em{font-style:normal;font-size:11px;background:#fe6400;color:#fff;border-radius:6px;padding:1px 6px;margin-left:6px}
#au input{padding:9px 10px;border-radius:8px;border:1.5px solid rgba(128,128,128,.45);background:transparent;color:inherit;font:inherit;min-width:0;flex:1}
#au button{padding:9px 14px;border:0;border-radius:9px;background:#fe6400;color:#fff;font:600 14px inherit;cursor:pointer}
#au button.g{background:rgba(128,128,128,.3);color:inherit}
#au .f{display:flex;gap:8px;margin:12px 0 6px;flex-wrap:wrap}#au .m{min-height:18px;font-size:13px;margin:4px 0}
body:not(.is-admin) .adm-only{display:none!important}`;
document.head.append(css);

const lock=on=>{[...document.body.children].forEach(e=>{if(e.id==='lg'||e.id==='au'||e.tagName==='SCRIPT'||e.tagName==='STYLE')return;if(on)e.setAttribute('inert','');else e.removeAttribute('inert')})};
let lg=null,fails=0,until=0;
function gate(){
  if(lg)return;lock(true);document.body.classList.remove('is-admin');
  lg=document.createElement('div');lg.id='lg';
  lg.innerHTML=`<form class="box" autocomplete="on"><h1>PDF<b>CHAR</b></h1><p>Inicia sesión para continuar.</p>
  <label for="lgu">Usuario</label><input id="lgu" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" required>
  <label for="lgp">Contraseña</label><input id="lgp" name="password" type="password" autocomplete="current-password" required>
  <div class="er" role="alert"></div><button type="submit">Entrar</button></form>`;
  document.body.append(lg);
  const f=lg.querySelector('form'),er=lg.querySelector('.er'),bt=lg.querySelector('button');
  setTimeout(()=>lg&&lg.querySelector('#lgu').focus(),50);
  f.addEventListener('submit',async e=>{
    e.preventDefault();const left=until-Date.now();if(left>0){er.textContent='Demasiados intentos. Espera '+Math.ceil(left/1000)+' s.';return}
    const u=f.username.value.trim(),p=f.password.value;bt.disabled=true;
    const rec=users()[u],ok=rec&&(await sha(rec.salt+p))===rec.hash;bt.disabled=false;
    if(!ok){fails++;f.password.value='';if(fails>=5){until=Date.now()+30000;fails=0;er.textContent='Demasiados intentos. Espera 30 s.'}else er.textContent='Usuario o contraseña incorrectos.';return}
    fails=0;try{sessionStorage.setItem(SES,u)}catch(e){}
    lg.remove();lg=null;lock(false);document.body.classList.toggle('is-admin',u===ADMIN);
    try{window.toast&&toast('Sesión iniciada: '+u)}catch(e){}
  });
}
async function logout(){
  try{if(typeof hdirty==='function'&&hdirty()&&!confirm('Hay cambios sin guardar. ¿Cerrar sesión y descartarlos?'))return}catch(e){}
  window.TPloggingOut=true;try{sessionStorage.removeItem(SES)}catch(e){}
  await new Promise(ok=>{try{const r=indexedDB.deleteDatabase('taller-pdf');r.onsuccess=r.onerror=ok;setTimeout(ok,800)}catch(e){ok()}});
  location.reload();
}

function panel(){
  if(!isAdmin())return;document.getElementById('au')?.remove();
  const bg=document.createElement('div');bg.id='au';
  const draw=()=>{const u=users(),names=Object.keys(u).sort((a,b)=>a===ADMIN?-1:b===ADMIN?1:a.localeCompare(b));
    bg.innerHTML=`<div class="box" role="dialog" aria-label="Usuarios"><h3>Usuarios</h3>
    ${names.map(n=>`<div class="u"><span>${esc(n)}${n===ADMIN?'<em>administrador</em>':''}</span>${n===ADMIN?'':`<button class="g" data-del="${esc(n)}">Eliminar</button>`}</div>`).join('')}
    <div class="f"><input id="nu" placeholder="Nuevo usuario" autocomplete="off" autocapitalize="off"><input id="np" type="text" placeholder="Contraseña" autocomplete="off"><button id="mk">Crear</button></div>
    <div class="m" id="mm"></div>
    <p style="font-size:12px;opacity:.7;margin:6px 0 12px">Los usuarios se guardan en este navegador. En otro equipo o navegador hay que crearlos de nuevo.</p>
    <div class="f" style="justify-content:flex-end"><button class="g" id="cl">Cerrar</button></div></div>`;
    const mm=bg.querySelector('#mm');
    bg.querySelector('#cl').onclick=()=>bg.remove();
    bg.querySelector('#mk').onclick=async()=>{
      const n=bg.querySelector('#nu').value.trim(),p=bg.querySelector('#np').value;
      if(!/^[\w.\-@ñÑáéíóúÁÉÍÓÚ]{3,32}$/.test(n))return mm.textContent='Usuario: 3 a 32 caracteres (letras, números, . _ - @).';
      if(p.length<6)return mm.textContent='La contraseña debe tener al menos 6 caracteres.';
      const cur=load();if(n.toLowerCase()===ADMIN||Object.keys(cur).some(k=>k.toLowerCase()===n.toLowerCase()))return mm.textContent='Ese usuario ya existe.';
      const salt=rnd();cur[n]={salt,hash:await sha(salt+p),role:'user'};if(!save(cur))return mm.textContent='No se pudo guardar (almacenamiento bloqueado).';draw();bg.querySelector('#mm').textContent='Usuario «'+n+'» creado.'};
    bg.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{const n=b.dataset.del,cur=load();if(!confirm('¿Eliminar al usuario «'+n+'»?'))return;delete cur[n];save(cur);draw()});
  };
  bg.addEventListener('pointerdown',e=>{if(e.target===bg)bg.remove()});
  draw();document.body.append(bg);
}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-ui]');if(!b)return;if(b.dataset.ui==='users')panel();else if(b.dataset.ui==='logout')logout()});
addEventListener('keydown',e=>{if(lg&&!lg.contains(e.target)){e.stopImmediatePropagation();e.preventDefault()}},true);

const s=who();
if(s&&users()[s]){document.body.classList.toggle('is-admin',s===ADMIN)}else gate();
window.TPAuth={logout,who};
})();

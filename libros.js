/* ===== BIBLIOTECA Y LECTOR DE PDF (Mi 2027) =====
   El PDF queda en el teléfono (IndexedDB) y una copia privada en la nube de Joan, para seguir en otro aparato. */
window.Libros=(function(){
'use strict';
const BK='libros',LIM=50*1024*1024,CF='ab_lector';
let PJ=null,DB=null,B=null,PDF=null,PG=1,TXT=null,MODO='texto',ZM=1,CFG={t:20,i:1.65,c:'sepia'},VISTO=0,LOCK=null,HABLA=false,TAREA=null,OUT=null,GEN=0;
try{CFG=Object.assign(CFG,JSON.parse(localStorage.getItem(CF))||{});}catch(e){}
const $=function(i){return document.getElementById(i);},esc=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});};
function motor(){if(!PJ)PJ=import('./pdf.min.mjs').then(function(m){m.GlobalWorkerOptions.workerSrc='pdf.worker.min.mjs';return m;}).catch(function(e){PJ=null;throw e;});return PJ;}
/* archivo en el teléfono */
function db(){if(!DB)DB=new Promise(function(ok,no){const r=indexedDB.open('abasha-libros',1);r.onupgradeneeded=function(){r.result.createObjectStore('pdf');r.result.createObjectStore('tapa');};r.onsuccess=function(){ok(r.result);};r.onerror=function(){no(r.error);};});return DB;}
async function pon(t,k,v){const d=await db();return new Promise(function(ok,no){const x=d.transaction(t,'readwrite');v===undefined?x.objectStore(t).delete(k):x.objectStore(t).put(v,k);x.oncomplete=ok;x.onerror=function(){no(x.error);};});}
async function saca(t,k){const d=await db();return new Promise(function(ok,no){const r=d.transaction(t).objectStore(t).get(k);r.onsuccess=function(){ok(r.result);};r.onerror=function(){no(r.error);};});}
/* copia privada en la nube */
function ruta(id){return SBU+'/storage/v1/object/'+BK+'/joan/'+id+'.pdf';}
async function sube(id,buf){const r=await sfetch(ruta(id),{method:'POST',headers:{'Content-Type':'application/pdf','x-upsert':'true'},body:buf});if(!r.ok)throw new Error('nube '+r.status);}
async function baja(id){const r=await sfetch(SBU+'/storage/v1/object/authenticated/'+BK+'/joan/'+id+'.pdf');if(!r.ok)throw new Error('nube '+r.status);return r.arrayBuffer();}
async function archivo(id){let b=null;try{b=await saca('pdf',id);}catch(e){}if(b)return b;toast('Bajando tu libro…','info');b=await baja(id);try{await pon('pdf',id,b);}catch(e){}return b;}
async function abre(buf){const m=await motor();return m.getDocument({data:new Uint8Array(buf.slice(0)),isEvalSupported:false}).promise;}

async function sumar(fs){
  for(const f of fs){
    if(!/\.pdf$/i.test(f.name)&&f.type!=='application/pdf'){toast(f.name+' no es un PDF','error');continue;}
    if(f.size>LIM){toast(f.name+' pesa más de 50 MB y no cabe','error');continue;}
    toast('Agregando '+f.name.replace(/\.pdf$/i,'')+'…','info');
    const buf=await f.arrayBuffer();let d;
    try{d=await abre(buf);}catch(e){toast(e&&e.name==='PasswordException'?'Ese PDF tiene contraseña y no se puede abrir':'Ese PDF está dañado y no se puede abrir','error');continue;}
    let t='',a='';try{const m=await d.getMetadata();t=(m.info.Title||'').trim();a=(m.info.Author||'').trim();}catch(e){}
    const fn=f.name.replace(/\.pdf$/i,'').replace(/[_]+/g,' ').trim();if(t.length<3||/^(untitled|microsoft word|documento|sin t[ií]tulo)/i.test(t)||/\.(docx?|indd|pdf|qxd)$/i.test(t))t=fn;
    const id='l'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
    let local=true;try{await pon('pdf',id,buf);if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();}catch(e){local=false;}
    try{await pon('tapa',id,await tapa(d));}catch(e){}
    const tot=d.numPages;d.destroy();let nube=true;
    try{await sube(id,buf);}catch(e){nube=false;}
    if(!local&&!nube){toast('No se pudo guardar el libro. Revisá la señal.','error');continue;}
    vMut(function(x){x.libros.push({id:id,t:t.slice(0,120),a:a.slice(0,80),pag:1,tot:tot,ult:Date.now(),nube:nube?1:0,fr:[]});},nube?'Listo: '+t.slice(0,40):'Guardado solo en este teléfono. Se sube cuando haya señal.');
  }
}
async function tapa(d){const p=await d.getPage(1),v0=p.getViewport({scale:1}),v=p.getViewport({scale:260/v0.width}),c=document.createElement('canvas');c.width=v.width;c.height=Math.min(v.height,380);await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;return c.toDataURL('image/webp',.72);}
const TP={};
async function tapas(){
  document.querySelectorAll('[data-tapa]').forEach(async function(el){const id=el.dataset.tapa;try{if(TP[id]===undefined)TP[id]=await saca('tapa',id)||null;if(TP[id]&&!el._t){el._t=1;el.style.backgroundImage='url('+TP[id]+')';el.textContent='';el.setAttribute('aria-label','Portada');}}catch(e){}});
  /* los que quedaron sin subir */
  if(navigator.onLine!==false)V.libros.filter(function(b){return !b.nube&&!b._s;}).forEach(async function(b){b._s=1;try{const f=await saca('pdf',b.id);if(f){await sube(b.id,f);vMut(function(x){const y=x.libros.find(function(z){return z.id===b.id;});if(y){y.nube=1;delete y._s;}});}}catch(e){}});
}

/* ---------- lector ---------- */
const CSS=`
#lb{position:fixed;inset:0;z-index:2500;display:none;flex-direction:column;background:var(--lf);color:var(--lt);--lf:#f6ecd9;--lt:#3a2d1c;--lg:#8b7657;--ll:rgba(58,45,28,.16);--la:#9a4a1c;font-family:-apple-system,Inter,Roboto,system-ui,sans-serif;}
#lb.on{display:flex;}#lb[data-c=claro]{--lf:#fff;--lt:#1d2129;--lg:#6a7180;--ll:rgba(20,25,35,.14);--la:#0067c5;}#lb[data-c=noche]{--lf:#0d0f13;--lt:#c9cbd0;--lg:#8a8f9a;--ll:rgba(255,255,255,.14);--la:#e5b769;}
#lb button{font:600 15px -apple-system,Inter,Roboto,system-ui,sans-serif;color:var(--lt);background:transparent;border:0;min-height:48px;min-width:48px;padding:0 12px;cursor:pointer;-webkit-tap-highlight-color:transparent;}
#lb button:focus-visible{outline:2px solid var(--la);outline-offset:-3px;border-radius:8px;}
.lb-t{display:flex;align-items:center;border-bottom:1px solid var(--ll);padding-top:env(safe-area-inset-top);}.lb-t b{flex:1;min-width:0;font-weight:600;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
#lb-c{flex:1;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;}
#lb-x{max-width:36em;margin:0 auto;padding:26px 24px 60px;font-family:Literata,Georgia,'Noto Serif',serif;font-size:var(--tt);line-height:var(--ti);overflow-wrap:break-word;hyphens:auto;-webkit-hyphens:auto;user-select:text;-webkit-user-select:text;}
#lb-x p{margin:0 0 .85em;}#lb-x h3{font-size:1.28em;line-height:1.25;margin:1.1em 0 .6em;font-weight:700;text-wrap:balance;}#lb-x mark{background:color-mix(in srgb,var(--la) 26%,transparent);color:inherit;}#lb-x .lee{background:color-mix(in srgb,var(--la) 16%,transparent);border-radius:4px;}
#lb-v{display:none;margin:0 auto;}#lb-v canvas{display:block;margin:0 auto;}#lb[data-c=noche] #lb-v canvas{filter:invert(.9) hue-rotate(180deg);}#lb[data-c=sepia] #lb-v canvas{filter:sepia(.35) brightness(.97);}
.lb-b{border-top:1px solid var(--ll);padding-bottom:env(safe-area-inset-bottom);}.lb-b .pr{height:3px;background:var(--ll);}.lb-b .pr i{display:block;height:100%;background:var(--la);}
.lb-b .fl{display:flex;align-items:center;justify-content:space-between;}.lb-b .fl .pg{flex:1;font-size:14px;color:var(--lg);font-weight:500;}.lb-b .fl .mv{font-size:26px;min-width:64px;}
#lb-s{position:absolute;left:0;right:0;bottom:0;max-height:78%;overflow:auto;background:var(--lf);border-top:1px solid var(--ll);border-radius:18px 18px 0 0;box-shadow:0 -12px 40px rgba(0,0,0,.28);padding:16px 18px calc(18px + env(safe-area-inset-bottom));display:none;}#lb-s.on{display:block;}
#lb-s h4{margin:0 0 8px;font-size:18px;}#lb-s .f{display:flex;gap:8px;margin-bottom:12px;}#lb-s .f button{flex:1;border:1px solid var(--ll);border-radius:11px;}#lb-s .f button[aria-pressed=true]{border:2px solid var(--la);color:var(--la);}
#lb-s .l{display:block;width:100%;text-align:left;border-top:1px solid var(--ll);padding:12px 2px;font-weight:500;line-height:1.35;min-height:0;}#lb-s .l small{display:block;color:var(--lg);margin-top:3px;}
#lb-f{position:absolute;left:50%;bottom:86px;transform:translateX(-50%);background:var(--la)!important;color:var(--lf)!important;border-radius:24px!important;padding:0 20px!important;box-shadow:0 6px 20px rgba(0,0,0,.3);display:none;white-space:nowrap;}#lb-f.on{display:block;}
@media(min-width:700px){#lb-x{padding-top:44px;}}`;
function monta(){
  if($('lb'))return;
  const l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Literata:opsz,wght@7..72,400;7..72,700&display=swap';document.head.appendChild(l);
  const s=document.createElement('style');s.textContent=CSS;document.head.appendChild(s);
  const d=document.createElement('div');d.id='lb';d.setAttribute('role','dialog');d.setAttribute('aria-label','Lector');
  d.innerHTML='<div class="lb-t"><button type="button" id="lb-q" aria-label="Cerrar libro">←</button><b id="lb-n"></b><button type="button" id="lb-i" aria-label="Índice y frases">☰</button><button type="button" id="lb-a" aria-label="Letra y colores">Aa</button></div>'+
    '<div id="lb-c"><article id="lb-x" lang="es"></article><div id="lb-v"></div></div>'+
    '<div class="lb-b"><div class="pr"><i id="lb-p"></i></div><div class="fl"><button type="button" class="mv" id="lb-ant" aria-label="Página anterior">‹</button><button type="button" class="pg" id="lb-g"></button><button type="button" class="mv" id="lb-sig" aria-label="Página siguiente">›</button></div></div>'+
    '<button type="button" id="lb-f">Guardar frase</button><div id="lb-s"></div>';
  document.body.appendChild(d);
  $('lb-q').onclick=cierra;$('lb-ant').onclick=function(){va(PG-1);};$('lb-sig').onclick=function(){va(PG+1);};
  $('lb-a').onclick=function(){hoja('letra');};$('lb-i').onclick=function(){hoja('indice');};
  $('lb-g').onclick=function(){const n=parseInt(prompt('¿A qué página querés ir? (1 a '+B.tot+')',PG));if(n)va(n);};
  let x0=0,y0=0,t0=0;const c=$('lb-c');
  c.addEventListener('touchstart',function(e){if(e.touches.length!==1){t0=0;return;}x0=e.touches[0].clientX;y0=e.touches[0].clientY;t0=Date.now();},{passive:true});
  c.addEventListener('touchend',function(e){if(!t0||Date.now()-t0>600||(MODO==='hoja'&&ZM>1))return;const q=e.changedTouches[0],dx=q.clientX-x0,dy=q.clientY-y0;if(Math.abs(dx)>70&&Math.abs(dy)<50&&!String(getSelection()))va(PG+(dx<0?1:-1));},{passive:true});
  c.addEventListener('click',function(){if($('lb-s').classList.contains('on'))hoja('');});
  document.addEventListener('selectionchange',function(){const q=getSelection(),t=String(q).trim(),dentro=q.anchorNode&&$('lb-x').contains(q.anchorNode);$('lb-f').classList.toggle('on',!!(B&&dentro&&t.length>3));});
  $('lb-f').onclick=guardaFrase;
  document.addEventListener('keydown',function(e){if(!B)return;if(e.key==='ArrowRight')va(PG+1);else if(e.key==='ArrowLeft')va(PG-1);else if(e.key==='Escape')cierra();});
  document.addEventListener('visibilitychange',function(){if(B&&document.visibilityState==='visible')despierto();});
  window.addEventListener('popstate',function(){if(B)cierra(true);});
  let w=innerWidth;window.addEventListener('resize',function(){if(B&&MODO==='hoja'&&innerWidth!==w){w=innerWidth;pinta();}});
}
function estilo(){const d=$('lb');d.dataset.c=CFG.c;d.style.setProperty('--tt',CFG.t+'px');d.style.setProperty('--ti',CFG.i);try{localStorage.setItem(CF,JSON.stringify(CFG));}catch(e){}}
async function despierto(){try{if(navigator.wakeLock)LOCK=await navigator.wakeLock.request('screen');}catch(e){}}
async function abrir(id){
  const b=V.libros.find(function(x){return x.id===id;});if(!b)return;
  monta();estilo();B=b;PG=Math.max(1,Math.min(b.pag||1,b.tot||1));MODO=b.modo||'texto';ZM=1;OUT=null;
  $('lb-n').textContent=b.t;$('lb-v').innerHTML='';$('lb-v').style.display='none';$('lb-x').style.display='block';$('lb-x').innerHTML='<p>Abriendo…</p>';$('lb-g').textContent='';$('lb').classList.add('on');document.body.style.overflow='hidden';
  try{history.pushState({libro:1},'');}catch(e){}despierto();
  try{const p=await abre(await archivo(id));if(B!==b){p.destroy();return;}PDF=p;if(p.numPages!==b.tot)b.tot=p.numPages;}
  catch(e){if(B===b)$('lb-x').innerHTML='<p>No se pudo abrir el libro. Si lo agregaste en otro aparato, necesitás internet la primera vez.</p>';return;}
  VISTO=Date.now();await pinta();
}
function guardaPos(){const id=B.id,p=PG,t=B.tot,m=MODO;B.pag=p;vMut(function(x){const y=x.libros.find(function(z){return z.id===id;});if(y){y.pag=p;y.tot=t;y.modo=m;y.ult=Date.now();}});}
function cierra(atras){calla();guardaPos();B=null;if(PDF){PDF.destroy();PDF=null;}hoja('');$('lb').classList.remove('on');$('lb-f').classList.remove('on');document.body.style.overflow='';if(LOCK){try{LOCK.release();}catch(e){}LOCK=null;}if(atras!==true)try{history.back();}catch(e){}renderVida(true);}
async function va(n){
  if(!PDF)return;n=Math.max(1,Math.min(n,B.tot));if(n===PG)return;
  /* cuenta como leída si de verdad estuvo en la página */
  if(n===PG+1&&Date.now()-VISTO>6000)vPagina(B.id);
  const h=HABLA;calla();PG=n;VISTO=Date.now();guardaPos();await pinta();if(h)habla();
}
async function pinta(){
  const g=++GEN;$('lb-g').textContent='Página '+PG+' de '+B.tot+' · '+Math.round(PG/B.tot*100)+'%';$('lb-p').style.width=(PG/B.tot*100)+'%';$('lb-c').scrollTop=0;$('lb-ant').style.opacity=PG>1?1:.3;$('lb-sig').style.opacity=PG<B.tot?1:.3;
  if(MODO==='texto'){
    let ps=[];try{ps=await texto(PG);}catch(e){}if(g!==GEN)return;TXT=ps;
    const n=ps.reduce(function(a,p){return a+p.t.length;},0);
    if(n<25){$('lb-x').style.display='none';$('lb-v').style.display='block';await dibuja(g);return;} /* página escaneada o solo imagen */
    $('lb-v').style.display='none';$('lb-x').style.display='block';const fr=(B.fr||[]).filter(function(f){return f.p===PG;});
    $('lb-x').innerHTML=ps.map(function(p){let h=esc(p.t);fr.forEach(function(f){const q=esc(f.t);if(h.indexOf(q)>=0)h=h.replace(q,function(){return '<mark>'+q+'</mark>';});});return p.h?'<h3>'+h+'</h3>':'<p>'+h+'</p>';}).join('');
  }else{TXT=null;$('lb-x').style.display='none';$('lb-v').style.display='block';await dibuja(g);}
}
async function dibuja(g){
  const p=await PDF.getPage(PG);if(g!==GEN)return;const w=Math.min($('lb-c').clientWidth,900)*ZM,v0=p.getViewport({scale:1}),dpr=Math.min(window.devicePixelRatio||1,ZM>1?2:3),v=p.getViewport({scale:w/v0.width*dpr}),c=document.createElement('canvas');
  c.width=v.width;c.height=v.height;c.style.width=w+'px';c.style.height=(v.height/dpr)+'px';if(TAREA)try{TAREA.cancel();}catch(e){}
  TAREA=p.render({canvasContext:c.getContext('2d'),viewport:v});try{await TAREA.promise;}catch(e){return;}if(g!==GEN)return;$('lb-v').innerHTML='';$('lb-v').appendChild(c);
}
/* arma párrafos legibles a partir de los pedazos de texto del PDF */
async function texto(n){
  const p=await PDF.getPage(n),c=await p.getTextContent(),alto=p.getViewport({scale:1}).height,L=[];let l=null;
  c.items.forEach(function(i){
    if(i.str===undefined)return;const y=i.transform[5],x=i.transform[4],h=Math.hypot(i.transform[2],i.transform[3])||i.height||10;
    if(!i.str.trim()){if(l&&i.str&&!/\s$/.test(l.t))l.t+=' ';if(l&&i.hasEOL)l.fin=1;return;}
    if(l&&Math.abs(y-l.y)<h*.55&&!l.fin&&x>=l.x1-h*2){if(x-l.x1>h*.18&&!/\s$/.test(l.t)&&!/^\s/.test(i.str))l.t+=' ';l.t+=i.str;l.x1=x+i.width;l.h=Math.max(l.h,h);}
    else{if(l&&Math.abs(y-l.y)<h*.55&&l.fin&&x>=l.x1-h){if(!/\s$/.test(l.t))l.t+=' ';l.t+=i.str;l.x1=x+i.width;l.fin=0;}else{l={t:i.str,y:y,x:x,x1:x+i.width,h:h};L.push(l);}}
    if(i.hasEOL)l.fin=1;
  });
  L.forEach(function(q){q.t=q.t.replace(/\s+/g,' ').trim();});
  let R=L.filter(function(q){return q.t&&!((q.y<alto*.09||q.y>alto*.92)&&/^[\W_]*(p[áa]g(ina)?\.?\s*)?[\divxlc]{1,5}[\W_]*$/i.test(q.t));});
  if(!R.length)return [];
  const med=function(a){a=a.slice().sort(function(x,y){return x-y;});return a[Math.floor(a.length/2)];};
  const hm=med(R.reduce(function(a,q){for(let k=0;k<Math.max(1,q.t.length/20);k++)a.push(q.h);return a;},[])),xs=med(R.map(function(q){return q.x;})),x1=Math.max.apply(null,R.map(function(q){return q.x1;}));
  const gs=[];for(let k=1;k<R.length;k++){const d=R[k-1].y-R[k].y;if(d>0&&d<hm*4)gs.push(d);}const gm=gs.length?med(gs):hm*1.3,O=[];
  R.forEach(function(q,k){
    const a=R[k-1],tit=q.h>hm*1.18&&q.t.length<120,u=O[O.length-1],d=a?a.y-q.y:0;
    const corte=!u||u.h!==tit||(tit?Math.abs(a.h-q.h)>1:(d>gm*1.45||d<-hm*3&&/[.!?:»"”]$/.test(a.t)||(q.x-xs>hm*.7&&q.x-a.x>hm*.5)||(a.x1<x1-hm*6&&/[.!?:»"”]$/.test(a.t))||/^[•●▪◦–—-]\s/.test(q.t)));
    if(corte)O.push({t:q.t,h:tit});else if(/[a-záéíóúñü]-$/i.test(u.t)&&/^[a-záéíóúñü]/.test(q.t))u.t=u.t.slice(0,-1)+q.t;else u.t+=' '+q.t;
  });
  return O;
}
/* frases, índice y ajustes */
function guardaFrase(){const t=String(getSelection()).replace(/\s+/g,' ').trim().slice(0,600),id=B.id,p=PG;if(!t)return;B.fr=(B.fr||[]);vMut(function(x){const y=x.libros.find(function(z){return z.id===id;});if(y){y.fr=y.fr||[];if(!y.fr.some(function(f){return f.t===t;}))y.fr.push({p:p,t:t});}},'Frase guardada');B=V.libros.find(function(z){return z.id===id;})||B;getSelection().removeAllRanges();$('lb-f').classList.remove('on');pinta();}
async function hoja(q){
  const s=$('lb-s');if(!q||(s.classList.contains('on')&&s.dataset.q===q)){s.classList.remove('on');return;}
  s.dataset.q=q;const b=function(on,f,t){return '<button type="button"'+(on===null?'':' aria-pressed="'+!!on+'"')+' data-f="'+f+'">'+t+'</button>';};
  if(q==='letra'){
    s.innerHTML='<h4>Letra y colores</h4><div class="f">'+b(null,'t-','A−')+b(null,'t+','A+')+'</div><div class="f">'+b(CFG.i<1.5,'i1.45','Líneas juntas')+b(CFG.i>=1.5&&CFG.i<1.8,'i1.65','Normal')+b(CFG.i>=1.8,'i1.9','Separadas')+'</div><div class="f">'+b(CFG.c==='claro','cclaro','Claro')+b(CFG.c==='sepia','csepia','Sepia')+b(CFG.c==='noche','cnoche','Noche')+'</div>'+
      '<div class="f">'+b(MODO==='texto','mtexto','Letra cómoda')+b(MODO==='hoja','mhoja','Página original')+'</div>'+(MODO==='hoja'?'<div class="f">'+b(ZM===1,'z1','100%')+b(ZM===1.5,'z1.5','150%')+b(ZM===2.2,'z2.2','220%')+'</div>':'')+
      (window.speechSynthesis&&MODO==='texto'?'<div class="f">'+b(null,'voz',HABLA?'Parar la lectura en voz alta':'🔊 Que me lo lea en voz alta')+'</div>':'');
  }else{
    if(!OUT)try{OUT=await PDF.getOutline()||[];}catch(e){OUT=[];}
    const fr=B.fr||[];
    s.innerHTML='<h4>Índice</h4>'+(OUT.length?OUT.slice(0,120).map(function(o,i){return '<button type="button" class="l" data-f="o'+i+'">'+esc(o.title)+'</button>';}).join(''):'<p style="color:var(--lg);margin:0 0 14px;">Este PDF no trae índice. Tocá el número de página para saltar a otra.</p>')+
      '<h4 style="margin-top:18px;">Mis frases</h4>'+(fr.length?fr.map(function(f,i){return '<button type="button" class="l" data-f="f'+i+'">'+esc(f.t)+'<small>Página '+f.p+'</small></button>';}).join(''):'<p style="color:var(--lg);margin:0;">Mantené el dedo sobre un texto para guardarlo aquí.</p>')+
      '<button type="button" class="l" data-f="n" style="margin-top:14px;">Cambiar el título</button><button type="button" class="l" data-f="x" style="color:#c8322b;">Borrar este libro</button>';
  }
  s.classList.add('on');s.scrollTop=0;
  s.onclick=function(e){const t=e.target.closest('[data-f]');if(t)orden(t.dataset.f);};
}
async function orden(f){
  const r=function(){const q=$('lb-s').dataset.q;$('lb-s').classList.remove('on');hoja(q);};
  if(f==='t-'||f==='t+'){CFG.t=Math.max(15,Math.min(38,CFG.t+(f==='t+'?2:-2)));estilo();}
  else if(f[0]==='i'&&!isNaN(f.slice(1))){CFG.i=+f.slice(1);estilo();r();}
  else if(f[0]==='c'){CFG.c=f.slice(1);estilo();r();}
  else if(f==='mtexto'||f==='mhoja'){calla();MODO=f.slice(1);ZM=1;guardaPos();await pinta();r();}
  else if(f[0]==='z'){ZM=+f.slice(1);await pinta();r();}
  else if(f==='voz'){if(HABLA)calla();else habla();hoja('');}
  else if(f[0]==='o'){const o=OUT[+f.slice(1)];try{let d=o.dest;if(typeof d==='string')d=await PDF.getDestination(d);const i=await PDF.getPageIndex(d[0]);hoja('');VISTO=Date.now();va(i+1);}catch(e){toast('Ese capítulo no se pudo abrir','error');}}
  else if(f[0]==='f'){const q=B.fr[+f.slice(1)];hoja('');VISTO=Date.now();va(q.p);}
  else if(f==='n'){const t=prompt('Título del libro',B.t);if(t&&t.trim()){const id=B.id;vMut(function(x){const y=x.libros.find(function(z){return z.id===id;});if(y)y.t=t.trim().slice(0,120);});$('lb-n').textContent=t.trim();}}
  else if(f==='x'){if(!confirm('¿Borrar "'+B.t+'" de tu biblioteca? También se borran sus frases.'))return;const id=B.id;cierra();try{await pon('pdf',id);await pon('tapa',id);}catch(e){}vMut(function(x){x.libros=x.libros.filter(function(z){return z.id!==id;});},'Libro borrado');try{await sfetch(ruta(id),{method:'DELETE'});}catch(e){}}
}
/* leer en voz alta con la voz del teléfono */
function calla(){HABLA=false;try{speechSynthesis.cancel();}catch(e){}document.querySelectorAll('#lb-x .lee').forEach(function(e){e.classList.remove('lee');});}
function habla(){
  if(!TXT||!TXT.length||!window.speechSynthesis)return;HABLA=true;let i=0;const g=GEN,vs=speechSynthesis.getVoices().filter(function(v){return /^es/i.test(v.lang);}),vz=vs.find(function(v){return /es[-_](CR|MX|US|419)/i.test(v.lang);})||vs[0];
  const sig=function(){
    if(!HABLA||g!==GEN)return;const E=$('lb-x').children;document.querySelectorAll('#lb-x .lee').forEach(function(e){e.classList.remove('lee');});
    if(i>=TXT.length){if(PG<B.tot)va(PG+1);else calla();return;}
    if(E[i]){E[i].classList.add('lee');E[i].scrollIntoView({block:'center',behavior:'smooth'});}
    const T=(TXT[i].t.match(/[^.!?;]{1,220}[.!?;]*\s*|\S{1,220}/g)||[TXT[i].t]);let j=0;i++;
    const pd=function(){if(!HABLA||g!==GEN)return;if(j>=T.length){sig();return;}const u=new SpeechSynthesisUtterance(T[j++]);u.lang=vz?vz.lang:'es-MX';if(vz)u.voice=vz;u.onend=pd;u.onerror=function(e){if(e.error!=='canceled'&&e.error!=='interrupted'){calla();toast('Tu teléfono no tiene voz en español','error');}};speechSynthesis.speak(u);};pd();
  };sig();
}
return {abrir:abrir,sumar:sumar,tapas:tapas,_t:function(){return {pg:PG,modo:MODO,txt:TXT,b:B};}};
})();

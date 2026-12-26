import {KINDS,seed,sanitize,merge,same,newId,run,walk,usedIn,durText,stepLine} from './model.js';
import {configured,connected,remembered,connect,disconnect,readRemote,writeRemote} from './drive.js';

// ---------- Stato ----------
const KEY='lindy-hop.data';
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function readLocal(){try{const s=JSON.parse(localStorage.getItem(KEY));return s&&{doc:sanitize(s.doc),pending:!!s.pending}}catch{return null}}
const local=readLocal()||{doc:seed(),pending:true};
let D=local.doc,pending=local.pending;
let view='sequenze',cur={sequenze:null,blocchi:null},undo=[],search='',editing=null,arm=null;
let busy=false,again=false,rev=0,timer,note='';
const step=id=>D.passi.find(x=>x.id===id);
function persist(){try{localStorage.setItem(KEY,JSON.stringify({doc:D,pending}))}catch{note='Questo browser non riesce a conservare i dati sul dispositivo.'}}
function changed(){rev++;pending=true;persist();showStatus();clearTimeout(timer);timer=setTimeout(sync,1200)}
function touch(kind,id){D[kind].find(x=>x.id===id).upd=Date.now();changed()}
function remove(kind,id){D[kind]=D[kind].filter(x=>x.id!==id);D.tomb[id]=Date.now();changed()}
// ---------- Disegno ----------
const Y={aperta:34,chiusa:110},y=p=>Y[p]??72;
function trace(segs){
 let x=14,g='';const w=s=>Math.max(96,(+s.durata||8)*14);
 segs.forEach((r,i)=>{
  const W=w(r.s),a=y(r.from),b=y(r.to),m=x+W/2,unk=!Y[r.from]||!Y[r.to];
  if(i&&r.st==='bad')g+=`<path d="M${x} ${y(segs[i-1].to)}V${a}" stroke="#fff" stroke-width="3" stroke-dasharray="3 5"/>`;
  g+=`<path d="M${x} ${a}C${m} ${a} ${m} ${b} ${x+W} ${b}" fill="none" stroke="#ffc933" stroke-width="7" stroke-linecap="round" ${unk?'stroke-dasharray="1 13"':''}/><circle cx="${x}" cy="${a}" r="8" fill="${r.st==='bad'?'#24122e':'#fff'}" stroke="#fff" stroke-width="3"/>`;
  const ws=r.s.nome.split(' '),lines=[''];for(const q of ws){const l=lines.length-1;if((lines[l]+' '+q).trim().length>W/8.2&&lines[l])lines.push(q);else lines[l]=(lines[l]+' '+q).trim()}
  lines.slice(0,2).forEach((l,j)=>g+=`<text x="${x-6}" y="${146+j*17}" fill="#fff" font-size="14" font-weight="600">${esc(l.length>W/7.5?l.slice(0,W/7.5-1)+'…':l)}</text>`);
  g+=`<text x="${x-6}" y="${181}" fill="#fff" font-size="13">${r.s.durata?esc(r.s.durata)+' tempi':'? tempi'}</text>`;x+=W;
 });
 if(segs.length)g+=`<circle cx="${x}" cy="${y(segs.at(-1).to)}" r="8" fill="#ffc933" stroke="#fff" stroke-width="3"/>`;
 const T=Math.max(x+20,300);
 return`<div class="trace"><div class="lanes" aria-hidden="true"><span style="top:34px">Aperta</span><span style="top:110px">Chiusa</span></div><div class="scroll" tabindex="0" role="img" aria-label="Andamento tra posizione aperta e chiusa"><svg width="${T}" height="192"><path d="M0 34H${T}M0 110H${T}" stroke="#fff" stroke-opacity=".35"/>${g}</svg></div><p class="sum">${durText(segs)}</p></div>`;
}
// ---------- Viste ----------
function render(){
 document.querySelectorAll('nav button').forEach(b=>b.dataset.v===view?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
 $('main').innerHTML=view==='passi'?viewSteps():viewEditor(view);showStatus();
}
function viewSteps(){
 return`<div class="bar"><label>Cerca un passo<input id="search" type="search" value="${esc(search)}"></label><button class="main" data-do="newStep">Nuovo passo</button></div><div class="cards" id="cards">${cards()}</div>`;
}
function cards(){
 const q=search.trim().toLowerCase(),l=D.passi.filter(s=>(s.nome+' '+s.desc).toLowerCase().includes(q)).sort((a,b)=>a.nome.localeCompare(b.nome,'it'));
 return l.map(s=>{const miss=[!s.durata&&'durata',!s.da&&'partenza',!s.a&&'arrivo'].filter(Boolean);
 return`<article class="card"><h3>${esc(s.nome)}</h3><p>${esc(stepLine(s))}</p>${s.desc?`<p class="soft">${esc(s.desc)}</p>`:''}<div><button data-do="editStep" data-id="${esc(s.id)}">${miss.length?'Completa: '+miss.join(', '):'Modifica'}</button></div></article>`}).join('')||`<p class="empty">${q?'Nessun passo trovato.':'Non hai ancora passi. Aggiungi il primo.'}</p>`;
}
function viewEditor(k){
 const list=D[k],o=list.find(x=>x.id===cur[k])||list[0],one=k==='blocchi'?'blocco':'sequenza',nw=k==='blocchi'?'Nuovo blocco':'Nuova sequenza';
 if(!o)return`<div class="empty"><h2>${k==='blocchi'?'Nessun blocco':'Nessuna sequenza'}</h2><p style="margin:8px 0 16px">Scegli un passo di partenza e l'app ti mostra quali possono seguire.</p><button class="main" data-do="new">${nw}</button></div>`;
 cur[k]=o.id;const{out,pos}=walk(D,o.items),segs=out.flatMap(r=>r.segs);
 const items=out.map((r,i)=>`<li><div class="t">${r.st!=='ok'?`<p class="gap ${r.st==='bad'?'bad':'soft'}">${r.st==='bad'?'Collegamento interrotto. ':'Da verificare. '}${esc(r.why)}</p>`:''}<b>${esc(r.name)}</b><p class="soft">${r.isBlock?esc(r.segs.map(g=>g.s.nome).join(' + '))||'Blocco vuoto':esc(step(o.items[i])?stepLine(r.segs[0].s):'Toglilo dalla lista')}</p></div><button class="icon" data-do="up" data-i="${i}" aria-label="Sposta su ${esc(r.name)}" ${i?'':'disabled'}>↑</button><button class="icon" data-do="down" data-i="${i}" aria-label="Sposta giù ${esc(r.name)}" ${i<out.length-1?'':'disabled'}>↓</button><button class="icon" data-do="rm" data-i="${i}" aria-label="Togli ${esc(r.name)}">×</button></li>`).join('');
 const cand=[...(k==='sequenze'?D.blocchi.filter(b=>b.items.length):[]),...D.passi].map(c=>({c,r:run(D,c.id,pos)}));
 const grp=(st,title,txt)=>{const l=cand.filter(x=>x.r.st===st);if(!l.length)return'';
  return`<section><h3>${title}</h3>${txt?`<p class="soft">${txt}</p>`:''}${l.map(({c,r})=>`<button data-do="add" data-id="${esc(c.id)}" ${st==='bad'?'disabled':''}><b>${esc(c.nome)}</b>${r.isBlock?' (blocco)':''}<br><span class="soft">${esc(st==='ok'?(r.isBlock?r.segs.map(g=>g.s.nome).join(' + '):stepLine(c)):r.why)}</span></button>`).join('')}</section>`};
 const here=o.items.length?(Y[pos]?`Ora siete in posizione ${pos}.`:pos==='libera'?'Posizione ancora libera.':"L'arrivo dell'ultimo passo è da precisare."):'Scegli da dove partire.';
 return`<div class="bar"><label>${k==='blocchi'?'Blocco':'Sequenza'}<select id="pick">${list.map(x=>`<option value="${esc(x.id)}" ${x===o?'selected':''}>${esc(x.nome)}</option>`).join('')}</select></label><label>Nome<input id="name" maxlength="80" value="${esc(o.nome)}"></label><button class="main" data-do="new">${nw}</button></div>
 ${trace(segs)}
 <div class="cols"><section><h2>Passi in ordine</h2>${items?`<ol class="items">${items}</ol>`:'<p style="margin-top:12px">Ancora vuota. Aggiungi il primo passo.</p>'}<div class="row" style="margin-top:14px"><button data-do="undo" ${undo.some(u=>u.id===o.id)?'':'disabled'}>Annulla ultima modifica</button><button data-do="dup">Duplica</button><button class="warn" data-do="del">${arm===o.id?'Conferma: elimina':'Elimina '+one}</button></div><p id="edMsg" class="bad" role="alert"></p></section>
 <section class="next"><h2>Cosa può seguire</h2><p style="margin:6px 0 16px">${here}</p>${grp('ok','Si collegano')}${grp('unk','Da verificare','Puoi aggiungerli, ma manca un dato per controllare.')}${grp('bad','Non si collegano')}</section></div>`;
}
const obj=()=>D[view].find(x=>x.id===cur[view]);
function change(f){const o=obj();undo.push({id:o.id,items:[...o.items]});undo=undo.slice(-50);f(o.items);touch(view,o.id);render()}
function openStep(id){
 editing=id;const s=step(id)||{nome:'',durata:'',da:'',a:'',desc:''};$('stepTitle').textContent=id?'Modifica passo':'Nuovo passo';
 for(const f of['nome','durata','da','a','desc'])$('f-'+f).value=s[f];
 $('stepDel').hidden=!id;$('stepDel').textContent='Elimina';$('stepMsg').textContent='';arm=null;$('stepDlg').showModal();
}
const acts={
 view(b){view=b.dataset.v;arm=null;history.replaceState(null,'','#'+view);render()},
 drive(){connected()?(disconnect(),showStatus()):connect().then(()=>sync(),fail)},
 close(b){b.closest('dialog').close()},
 newStep(){openStep(null)},editStep(b){openStep(b.dataset.id)},
 delStep(b){const u=usedIn(D,editing);if(u.length){$('stepMsg').textContent='È usato in: '+u.join(', ')+'. Toglilo da lì prima di eliminarlo.';return}
  if(arm!==editing){arm=editing;b.textContent='Conferma: elimina';return}
  remove('passi',editing);$('stepDlg').close();render()},
 new(){const id=newId(view),b=view==='blocchi';D[view].push({id,nome:(b?'Nuovo blocco ':'Nuova sequenza ')+(D[view].length+1),items:[]});cur[view]=id;touch(view,id);render();$('name').select()},
 dup(){const o=obj(),id=newId(view);D[view].push({id,nome:o.nome+' (copia)',items:[...o.items]});cur[view]=id;touch(view,id);render()},
 del(){const o=obj(),u=usedIn(D,o.id);if(u.length){$('edMsg').textContent='È usato in: '+u.join(', ')+'. Toglilo da lì prima di eliminarlo.';return}
  if(arm!==o.id){arm=o.id;render();return}arm=null;remove(view,o.id);cur[view]=null;render()},
 add(b){change(l=>l.push(b.dataset.id))},rm(b){change(l=>l.splice(+b.dataset.i,1))},
 up(b){const i=+b.dataset.i;change(l=>l.splice(i-1,0,...l.splice(i,1)))},down(b){const i=+b.dataset.i;change(l=>l.splice(i+1,0,...l.splice(i,1)))},
 undo(){const o=obj(),i=undo.findLastIndex(u=>u.id===o.id);if(i<0)return;o.items=undo.splice(i,1)[0].items;touch(view,o.id);render()},
 retry(){connected()?sync():acts.drive()}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b&&!b.disabled)acts[b.dataset.do](b)});
$('main').addEventListener('input',e=>{if(e.target.id==='search'){search=e.target.value;$('cards').innerHTML=cards()}if(e.target.id==='name'&&e.target.value.trim()){const o=obj();o.nome=e.target.value.trim();const op=$('pick').selectedOptions[0];op.textContent=o.nome;touch(view,o.id)}});
$('main').addEventListener('change',e=>{if(e.target.id==='pick'){cur[view]=e.target.value;arm=null;render()}});
$('stepForm').addEventListener('submit',e=>{e.preventDefault();const v=f=>$('f-'+f).value.trim();if(!v('nome'))return;
 const id=editing||newId('passi'),s={id,nome:v('nome'),durata:v('durata')?+v('durata'):'',da:v('da'),a:v('a'),desc:v('desc')};
 const i=D.passi.findIndex(x=>x.id===id);i<0?D.passi.push(s):D.passi[i]=s;touch('passi',id);$('stepDlg').close();render()});
// ---------- Google Drive ----------
const WHY={popup_failed_to_open:"Il browser ha bloccato la finestra di Google.",popup_closed:'Accesso annullato.',access_denied:'Accesso a Drive non concesso.',scope:"Serve il permesso di salvare il file su Drive.",expired:'Accesso a Google scaduto.',format:'Il file su Drive non è leggibile: non lo sovrascrivo.',offline:'Drive non è raggiungibile.'};
function fail(e){console.error(e);note=WHY[e?.code]||'Drive ha risposto con un errore.';showStatus()}
async function sync(){
 if(!connected())return showStatus();
 if(busy){again=true;return}
 busy=true;note='';showStatus();
 try{
  const remote=await readRemote();
  // D può essere cambiato durante la lettura: si unisce sempre la versione attuale.
  const before=D;if(remote.doc)D=merge(D,sanitize(remote.doc));
  const at=rev;
  if(!remote.doc||!same(D,remote.doc))await writeRemote(remote.id,D);
  if(at===rev)pending=false;
  persist();
  const typing=document.activeElement?.matches('main input')||$('stepDlg').open;
  if(!same(before,D)&&!typing)render();
 }catch(e){fail(e)}
 busy=false;showStatus();
 if(again){again=false;sync()}
}
function showStatus(){
 const p=$('status'),b=$('driveBtn');b.hidden=!configured();b.textContent=connected()?'Esci da Google':'Collega Google Drive';
 p.textContent=!configured()?'I dati restano su questo dispositivo: manca il Client ID in js/config.js.':note?note+(pending?' Le modifiche restano su questo dispositivo. ':' '):busy?'Sincronizzazione con Drive…':connected()?(pending?'Modifiche da salvare…':'Salvato su Google Drive.'):remembered()?'Accedi a Google per aggiornare i dati da Drive.':'I dati restano su questo dispositivo finché non colleghi Google Drive.';
 if(note&&configured()&&!busy){const r=document.createElement('button');r.textContent='Riprova';r.dataset.do='retry';p.append(r)}
}
// ---------- Avvio ----------
const route=()=>{const h=location.hash.slice(1);if(KINDS.includes(h))view=h};
addEventListener('hashchange',()=>{route();render()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
addEventListener('online',sync);
route();render();sync();

/* Accueil, navigation, chat et clients. Lecture seule des données : les actions passent par les boutons existants. */
(()=>{const q=s=>document.querySelector(s),mk=(t,id,h)=>{const e=document.createElement(t);if(id)e.id=id;e.innerHTML=h||'';return e};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DATA=()=>{try{return JSON.parse(localStorage.getItem('premium-qualite-v1'))||{}}catch(e){return{}}};
const L={
fr:{seen:'Vu par',sending:'Envoi de la photo…',fail:'Photo non envoyée',attach:'Envoyer une photo',plus:'Plus',cl:'Clients',hello:'Tableau de bord',sales:'Ventes du jour',vs:'vs hier',profit:'Bénéfice estimé',count:'Ventes',due:'Dettes clients',sell:'Vendre',stock:'Stock',debt:'Dettes',close:'Clôture',week:'7 derniers jours',top:'Meilleurs produits du mois',none:'Aucune vente pour le moment',undo:'↶ Annuler',q:['Stock bientôt fini','Besoin de monnaie','Client en attente','Caisse fermée'],n:'Clients',debtors:'Débiteurs',find:'Chercher un client',wa:'Rappel WhatsApp',hist:'Historique',msg:'Bonjour {n}, petit rappel : il reste {a} à régler chez {s}. Merci !',paid:'Paiement'},
en:{seen:'Seen by',sending:'Sending photo…',fail:'Photo not sent',attach:'Send a photo',plus:'More',cl:'Customers',hello:'Dashboard',sales:'Sales today',vs:'vs yesterday',profit:'Estimated profit',count:'Sales',due:'Customer debt',sell:'Sell',stock:'Stock',debt:'Debts',close:'Close day',week:'Last 7 days',top:'Best products this month',none:'No sales yet',undo:'↶ Undo',q:['Stock running low','Need change','Customer waiting','Till closed'],n:'Customers',debtors:'Debtors',find:'Find a customer',wa:'WhatsApp reminder',hist:'History',msg:'Hello {n}, a reminder: {a} is still due at {s}. Thank you!',paid:'Payment'},
es:{seen:'Visto por',sending:'Enviando foto…',fail:'Foto no enviada',attach:'Enviar una foto',plus:'Más',cl:'Clientes',hello:'Panel',sales:'Ventas de hoy',vs:'vs ayer',profit:'Beneficio estimado',count:'Ventas',due:'Deudas',sell:'Vender',stock:'Stock',debt:'Deudas',close:'Cierre',week:'Últimos 7 días',top:'Mejores productos del mes',none:'Sin ventas todavía',undo:'↶ Deshacer',q:['Stock casi agotado','Necesito cambio','Cliente esperando','Caja cerrada'],n:'Clientes',debtors:'Deudores',find:'Buscar cliente',wa:'Recordatorio WhatsApp',hist:'Historial',msg:'Hola {n}, quedan {a} por pagar en {s}. ¡Gracias!',paid:'Pago'},
pt:{seen:'Visto por',sending:'A enviar foto…',fail:'Foto não enviada',attach:'Enviar uma foto',plus:'Mais',cl:'Clientes',hello:'Painel',sales:'Vendas de hoje',vs:'vs ontem',profit:'Lucro estimado',count:'Vendas',due:'Dívidas',sell:'Vender',stock:'Stock',debt:'Dívidas',close:'Fecho',week:'Últimos 7 dias',top:'Melhores produtos do mês',none:'Ainda sem vendas',undo:'↶ Anular',q:['Stock a acabar','Preciso de troco','Cliente à espera','Caixa fechada'],n:'Clientes',debtors:'Devedores',find:'Procurar cliente',wa:'Lembrete WhatsApp',hist:'Histórico',msg:'Olá {n}, faltam {a} por pagar em {s}. Obrigado!',paid:'Pagamento'}};
const lang=()=>(window.pqLang&&window.pqLang())||'fr',T=()=>L[lang()]||L.fr;
const IC={sell:'<path d="M3 4h2l2.5 11h10L20 7H6"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',stock:'<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',debt:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6"/><path d="M17 5a3 3 0 0 1 0 6"/>',close:'<path d="M5 11h14v10H5z"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',plus:'<path d="M5 12h.01M12 12h.01M19 12h.01"/>',suivi:'<path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/>',stats:'<path d="M3 17l5-6 4 3 8-9"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'};
const svg=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'+IC[k]+'</svg>';
const go=(v)=>{const b=document.createElement('button');b.dataset.act='go';b.dataset.arg=v;document.body.append(b);b.click();b.remove()};
const seller=()=>document.body.classList.contains('role-seller');
/* barre du bas : 5 entrées */
const tabs=q('#tabs');const tab=(id,icon)=>{const b=mk('button',id,svg(icon)+'<span></span>');b.type='button';return b};
/* icônes au trait pour les trois premiers onglets */
[['home','<path d="M3 11 12 3l9 8v10H3z"/>'],['pos',IC.sell],['sheet',IC.stock],['settings',IC.settings]].forEach(([v,p])=>{const b=q('#tabs [data-arg='+v+']');if(!b)return;IC[v]=p;b.querySelectorAll('img,svg').forEach(e=>e.remove());b.insertAdjacentHTML('afterbegin',svg(v))});
const bc=tab('tCl','debt'),bm=tab('tMore','plus');bc.dataset.act='go';bc.dataset.arg='clients';tabs.append(bc,bm);
const more=mk('div','more','<div></div>');document.body.append(more);
bm.addEventListener('click',()=>{const items=(seller()?[['settings','settings']]:[['resellers','debt'],['suivi','suivi'],['stats','stats'],['settings','settings']]);
more.firstChild.innerHTML=items.map(([v,i])=>{const s=q('#tabs [data-arg='+v+'] span');return'<button type="button" data-v="'+v+'">'+svg(i)+esc(s?s.textContent:v)+'</button>'}).join('');more.classList.add('on')});
more.addEventListener('click',e=>{const b=e.target.closest('[data-v]');more.classList.remove('on');if(b)go(b.dataset.v)});
/* accueil */
const home=q('#v-home'),dash=mk('div','dash');home.prepend(dash);const al=q('#alerts');dash.after(al);
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const cur=(d,n)=>{const s=(Math.round(n*100)/100).toLocaleString(lang(),{maximumFractionDigits:2});return((d.set||{}).monnaie||'$')==='$'?'$'+s:s+' FC'};
let sig='';
function draw(){const d=DATA(),t=T(),rows={};(d.books||[]).forEach(b=>(b.rows||[]).forEach(r=>rows[r.id]=r));
const days=[...Array(7)].map((_,i)=>{const x=new Date();x.setDate(x.getDate()-6+i);return{k:iso(x),l:x.toLocaleDateString(lang(),{weekday:'short'}),v:0}});
let n=0,profit=0,due=0;const top={},month=days[6].k.slice(0,7);
(d.moves||[]).forEach(m=>{const v=(+m.sold||0)*(+m.price||0);const day=days.find(x=>x.k===m.date);if(day)day.v+=v;
if(m.date===days[6].k&&+m.sold>0){if(m.aid)n++;const r=rows[m.aid];/* même coût unitaire que l'application : coût + dépenses réparties */profit+=r?v-((+r.cost||0)+(+r.qty>0?(+r.exp||0)/r.qty:0))*m.sold:v}
if(m.date&&m.date.startsWith(month)&&m.aid&&+m.sold>0){const k=m.item||(rows[m.aid]||{}).desc;if(k)top[k]=(top[k]||0)+v}
if(m.credit&&m.cid)due+=v});
(d.pays||[]).forEach(p=>{if(String(p.rid).startsWith('c:'))due-=+p.amount||0});
const today=days[6].v,y=days[5].v,dl=y?Math.round((today-y)/y*100):null,max=Math.max(1,...days.map(x=>x.v));
const best=Object.entries(top).sort((a,b)=>b[1]-a[1]).slice(0,5),name=(d.brand||{}).name||'Kin Brute';
const off=q('#accOut').style.display!=='none';
const html='<div class="top"><div><small>'+esc(t.hello)+'</small><h1>'+esc(name)+'</h1></div><button type="button" class="av" data-act="go" data-arg="settings">'+esc(name.slice(0,1).toUpperCase())+'<i class="'+(off?'off':'')+'"></i></button></div>'+
'<div class="main"><small>'+esc(t.sales)+'</small><b>'+esc(cur(d,today))+'</b>'+(dl===null?'':'<span class="pill">'+(dl>=0?'▲ ':'▼ ')+Math.abs(dl)+'% '+esc(t.vs)+'</span>')+'</div>'+
'<div class="two"><div class="box"><small>'+esc(t.profit)+'</small><b>'+esc(cur(d,profit))+'</b></div><div class="box"><small>'+esc(t.due)+'</small><b>'+esc(cur(d,Math.max(0,due)))+'</b></div></div>'+
'<div class="quick">'+[['sell','pos'],['stock','sheet'],['debt','clients'],['close','pos']].map(([k,v])=>'<button type="button" data-act="go" data-arg="'+v+'">'+svg(k)+esc(t[k])+'</button>').join('')+'</div>'+
'<div class="box"><small>'+esc(t.week)+' · '+n+' '+esc(t.count.toLowerCase())+'</small><div class="bars">'+days.map(x=>'<span title="'+esc(cur(d,x.v))+'"><i style="height:'+Math.round(x.v/max*85)+'%"></i>'+esc(x.l)+'</span>').join('')+'</div></div>'+
'<div class="box" style="margin:10px 0"><small>'+esc(t.top)+'</small>'+(best.length?'<ul style="padding:0;margin:6px 0 0">'+best.map(([k,v])=>'<li><span>'+esc(k)+'</span><b style="font-size:.9rem">'+esc(cur(d,v))+'</b></li>').join('')+'</ul>':'<p class="mu">'+esc(t.none)+'</p>')+'</div>';
if(html!==sig){sig=html;dash.innerHTML=html}}
/* annuler : remplace la barre du haut */
const chip=mk('button','undoChip');chip.type='button';chip.dataset.act='undo';document.body.append(chip);let ct;
const bu=q('#bUndo');new MutationObserver(()=>{if(!bu.disabled){chip.style.display='block';clearTimeout(ct);ct=setTimeout(()=>chip.style.display='none',5000)}else chip.style.display='none'}).observe(bu,{attributes:true,attributeFilter:['disabled']});
let undoLen=0;document.addEventListener('click',e=>{if(e.target.closest('[data-act^=del],[data-act=posPay]')&&!bu.disabled){chip.style.display='block';clearTimeout(ct);ct=setTimeout(()=>chip.style.display='none',5000)}});
/* chat : messages rapides */
const ci=q('#chatIn'),quick=mk('div','quickMsg');ci&&ci.parentNode.before(quick);
quick.addEventListener('click',e=>{const b=e.target.closest('button');if(b){ci.value=b.textContent;ci.focus()}});
/* chat : photos (stockage privé) et « vu » */
const cl=q('#chatList'),C=()=>window.pqChat&&window.pqChat.ctx(),urls={};let reads=[],rShop='',rChan=null,sent=0,busy=false;
const file=mk('input','cFile');file.type='file';file.accept='image/*';file.hidden=true;
const clip=mk('button','cClip','📎');clip.type='button';if(ci){ci.before(clip);document.body.append(file)}
clip.addEventListener('click',()=>{const c=C();if(!c||!c.shop)return;if(c.locked){document.querySelector('#v-chat [data-act=chatSend]').click();return}file.click()});
const shrink=f=>new Promise((ok,ko)=>{const u=URL.createObjectURL(f),i=new Image();i.onload=()=>{const k=Math.min(1,1280/Math.max(i.width,i.height)),cv=document.createElement('canvas');cv.width=Math.round(i.width*k);cv.height=Math.round(i.height*k);cv.getContext('2d').drawImage(i,0,0,cv.width,cv.height);URL.revokeObjectURL(u);cv.toBlob(b=>b?ok(b):ko(),'image/jpeg',.72)};i.onerror=()=>{URL.revokeObjectURL(u);ko()};i.src=u});
file.addEventListener('change',async()=>{const f=file.files[0],c=C();file.value='';if(!f||!c||!c.shop||busy)return;busy=true;clip.disabled=true;window.pqChat.toast(T().sending);
try{const blob=await shrink(f),path=c.shop+'/'+crypto.randomUUID()+'.jpg',r=await c.sb.storage.from('chat').upload(path,blob,{contentType:'image/jpeg'});if(r.error)throw r.error;
const cap=ci.value.trim();await window.pqChat.photo(path,cap);ci.value=''}catch(e){window.pqChat.toast(T().fail)}busy=false;clip.disabled=false});
const zoom=mk('div','cZoom','<img alt="">');document.body.append(zoom);zoom.onclick=()=>zoom.classList.remove('on');
cl.addEventListener('click',e=>{const i=e.target.closest('.cimg');if(i&&i.src){zoom.firstChild.src=i.src;zoom.classList.add('on')}});
async function photos(){const c=C();if(!c)return;const imgs=[...cl.querySelectorAll('.cimg')],now=Date.now();
const need=[...new Set(imgs.map(i=>i.dataset.path).filter(p=>!urls[p]||urls[p].t<now))];
const set=()=>imgs.forEach(i=>{const u=urls[i.dataset.path];if(u&&u.u&&i.getAttribute('src')!==u.u){i.onload=()=>cl.scrollTop=cl.scrollHeight;i.src=u.u}});
set();if(!need.length)return;need.forEach(p=>urls[p]={u:'',t:now+30000});
try{const r=await c.sb.storage.from('chat').createSignedUrls(need,3600);(r.data||[]).forEach(x=>{if(x.signedUrl)urls[x.path]={u:x.signedUrl,t:now+3000000}});set()}catch(e){}}
function ticks(){const c=C();if(!c)return;const others=reads.filter(r=>r.user_id!==c.uid),mine=[...cl.querySelectorAll('.cmsg.me')];
mine.forEach(el=>{const seen=others.some(r=>+r.last_id>=+el.dataset.mid),tm=el.querySelector('time');let s=tm.querySelector('.tk');if(!s){s=mk('span');s.className='tk';tm.append(s)}const v=seen?' ✓✓':' ✓';if(s.textContent!==v)s.textContent=v;s.classList.toggle('seen',seen)});
const last=mine[mine.length-1];let by=cl.querySelector('.cBy');const names=last?others.filter(r=>+r.last_id>=+last.dataset.mid).map(r=>String(r.email||'').split('@')[0]):[];
if(!names.length){by&&by.remove();return}const txt=T().seen+' '+names.join(', ');if(by&&by.previousElementSibling===last&&by.textContent===txt)return;by&&by.remove();by=mk('div','',esc(txt));by.className='cBy';last.after(by)}
async function loadReads(){const c=C();if(!c||!c.shop)return;try{const r=await c.sb.from('chat_reads').select('user_id,email,last_id').eq('shop_id',c.shop);if(r.data&&C().shop===c.shop){reads=r.data;ticks()}}catch(e){}}
async function markRead(){const c=C();if(!c||!c.shop||!c.uid||c.locked||document.hidden||!q('#v-chat.on'))return;const id=c.msgs.reduce((m,x)=>Math.max(m,+x.id||0),0);if(!id||id===sent)return;sent=id;
try{const r=await c.sb.from('chat_reads').upsert({shop_id:c.shop,user_id:c.uid,last_id:id},{onConflict:'shop_id,user_id'});if(r.error)sent=0}catch(e){sent=0}}
let poll=0;
function chatTick(){const c=C();if(!c)return;if(rShop!==c.shop){try{rChan&&c.sb.removeChannel(rChan)}catch(e){}rChan=null;rShop=c.shop;reads=[];sent=0;if(c.shop)try{rChan=c.sb.channel('reads-'+c.shop).on('postgres_changes',{event:'*',schema:'public',table:'chat_reads',filter:'shop_id=eq.'+c.shop},loadReads).subscribe()}catch(e){}}
clip.title=T().attach;if(!q('#v-chat.on')){poll=0;return}markRead();if(poll++%10===0)loadReads()}
new MutationObserver(()=>{if(cl.querySelector('.cimg'))photos();ticks();markRead()}).observe(cl,{childList:true});setInterval(chatTick,1000);
/* clients */
const list=q('#clientList'),sum=mk('div','cSum'),find=mk('input','cFind');find.type='search';list.before(sum,find);
function cards(){const d=DATA(),t=T();list.querySelectorAll('[data-cid]').forEach(el=>{const c=(d.clients||[]).find(x=>x.id===el.dataset.cid);if(!c)return;el.hidden=!(c.name+' '+(c.phone||'')).toLowerCase().includes(find.value.toLowerCase());
if(el.querySelector('.cAct'))return;const sales=(d.moves||[]).filter(m=>m.cid===c.id),pays=(d.pays||[]).filter(p=>p.rid==='c:'+c.id);
const due=sales.reduce((s,m)=>m.credit?s+m.sold*m.price:s,0)-pays.reduce((s,p)=>s+(+p.amount||0),0),phone=String(c.phone||'').replace(/\D/g,'');
const act=mk('div','','');act.className='cAct';
if(due>0&&phone){const a=mk('a','',esc(t.wa));a.className='btn sm';a.target='_blank';a.rel='noopener';a.href='https://wa.me/'+(phone.startsWith('0')?'243'+phone.slice(1):phone)+'?text='+encodeURIComponent(t.msg.replace('{n}',c.name).replace('{a}',cur(d,due)).replace('{s}',(d.brand||{}).name||''));act.append(a)}
const h=mk('button','',esc(t.hist));h.type='button';h.className='btn sm g2';const box=mk('div','','');box.className='cHist';box.hidden=true;
box.innerHTML=[...sales.map(m=>[m.date,m.item||'—',cur(d,m.sold*m.price)]),...pays.map(p=>[p.date,t.paid,'− '+cur(d,+p.amount||0)])].sort((a,b)=>String(b[0]).localeCompare(String(a[0]))).slice(0,15).map(r=>'<div><span>'+esc(r[0])+' · '+esc(r[1])+'</span><b>'+esc(r[2])+'</b></div>').join('')||'<p class="mu">'+esc(t.none)+'</p>';
h.onclick=()=>box.hidden=!box.hidden;act.append(h);el.append(act,box)});
const due={};(d.moves||[]).forEach(m=>{if(m.credit&&m.cid)due[m.cid]=(due[m.cid]||0)+m.sold*m.price});(d.pays||[]).forEach(p=>{const k=String(p.rid);if(k.startsWith('c:'))due[k.slice(2)]=(due[k.slice(2)]||0)-(+p.amount||0)});
const v=Object.values(due).filter(x=>x>0),html=[[(d.clients||[]).length,t.n],[v.length,t.debtors],[cur(d,v.reduce((a,b)=>a+b,0)),t.due]].map(x=>'<div><b>'+esc(x[0])+'</b><small>'+esc(x[1])+'</small></div>').join('');
if(sum.dataset.h!==html){sum.dataset.h=html;sum.innerHTML=html}}
find.addEventListener('input',cards);new MutationObserver(()=>cards()).observe(list,{childList:true});
let lg='';
function tick(){const t=T();bc.querySelector('span').textContent=t.cl;bm.querySelector('span').textContent=t.plus;bc.hidden=seller();chip.textContent=t.undo;find.placeholder=t.find;
if(lg!==lang()){lg=lang();quick.innerHTML=t.q.map(x=>'<button type="button">'+esc(x)+'</button>').join('')}
const v=(q('.view.on')||{}).id||'';bc.classList.toggle('on',v==='v-clients');bm.classList.toggle('on',['v-resellers','v-suivi','v-stats','v-settings'].includes(v));
const r=q('#tabs [data-arg=resellers]');if(v==='v-clients'&&r)r.classList.remove('on');
if(v==='v-home')draw();if(v==='v-clients')cards()}
new MutationObserver(tick).observe(q('#v-home').parentNode,{subtree:true,attributes:true,attributeFilter:['class']});setInterval(tick,800);tick();
})();

/* chat : en-tête, présence, « écrit », recherche et partage d'article (aucune table ajoutée) */
(()=>{const q=s=>document.querySelector(s),view=q('#v-chat'),list=q('#chatList'),input=q('#chatIn');if(!view||!list||!input)return;
const mk=(tag,id,cls)=>{const e=document.createElement(tag);if(id)e.id=id;if(cls)e.className=cls;return e};
const C=()=>window.pqChat&&window.pqChat.ctx();
const W={fr:{team:'Équipe',here:'Ici maintenant : {n}',alone:'Toi seul pour le moment',typing:'{n} écrit…',find:'Chercher un message',none:'Aucun message trouvé',share:'Partager un article',art:'Chercher un article',empty:'Aucun article',stock:'Stock : {n}',close:'Fermer',err:'Envoi impossible',send:'Envoyer'},
en:{team:'Team',here:'Here now: {n}',alone:'Only you for now',typing:'{n} is typing…',find:'Search messages',none:'No message found',share:'Share an item',art:'Search an item',empty:'No item',stock:'Stock: {n}',close:'Close',err:'Could not send',send:'Send'},
es:{team:'Equipo',here:'Aquí ahora: {n}',alone:'Solo tú por ahora',typing:'{n} está escribiendo…',find:'Buscar un mensaje',none:'No se encontró nada',share:'Compartir un artículo',art:'Buscar un artículo',empty:'Ningún artículo',stock:'Stock: {n}',close:'Cerrar',err:'No se pudo enviar',send:'Enviar'},
pt:{team:'Equipa',here:'Aqui agora: {n}',alone:'Só tu por agora',typing:'{n} está a escrever…',find:'Procurar mensagem',none:'Nada encontrado',share:'Partilhar um artigo',art:'Procurar um artigo',empty:'Nenhum artigo',stock:'Stock: {n}',close:'Fechar',err:'Não foi possível enviar',send:'Enviar'}};
const T=()=>W[(window.pqLang&&window.pqLang())||'fr']||W.fr;
const SVG=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/* en-tête */
const head=mk('div','chHead'),av=mk('i','chAv'),box=mk('div','chWho'),title=mk('b'),sub=mk('small'),faces=mk('div','chFaces'),loupe=mk('button','chLoupe');
loupe.type='button';loupe.innerHTML=SVG('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>');box.append(title,sub);head.append(av,box,faces,loupe);list.before(head);
const find=mk('input','chFind'),nothing=mk('p','chNone');find.type='search';find.hidden=true;nothing.hidden=true;list.before(find,nothing);
loupe.addEventListener('click',()=>{find.hidden=!find.hidden;if(find.hidden){find.value='';filter();list.scrollTop=list.scrollHeight}else find.focus()});
function filter(){const v=norm(find.value.trim());list.classList.toggle('searching',!!v);let n=0;
list.querySelectorAll('.cmsg').forEach(m=>{const p=m.querySelector('.cCard')||m.querySelector('p'),hit=!v||norm(p&&p.textContent).includes(v);m.hidden=!hit;if(hit)n++});nothing.hidden=!v||n>0;nothing.textContent=T().none}
find.addEventListener('input',filter);
/* présence : on ne diffuse que l'identifiant, les noms viennent de la base (réservée à l'équipe) */
let room=null,roomShop='',here=[],ready=false,names={},namesAt=0,lastType=0;const typing={};
async function loadNames(){const c=C();if(!c||!c.shop)return;namesAt=Date.now();try{const r=await c.sb.from('chat_reads').select('user_id,email').eq('shop_id',c.shop);(r.data||[]).forEach(x=>names[x.user_id]=String(x.email||'').split('@')[0]);paint()}catch(e){}}
function nameOf(id){const c=C();if(names[id])return names[id];const m=c&&c.msgs.find(x=>x.user_id===id);return m?String(m.email||'').split('@')[0]:''}
function paint(){const c=C(),t=T();if(!c)return;const shop=window.pqChat.name()||t.team;title.textContent=shop;av.textContent=shop.trim().charAt(0).toUpperCase();
find.placeholder=t.find;loupe.setAttribute('aria-label',t.find);
const others=here.filter(i=>i!==c.uid),known=others.map(nameOf).filter(Boolean);
if(others.length>known.length&&Date.now()-namesAt>15000)loadNames();
const w=Object.keys(typing).filter(i=>typing[i]>Date.now()).map(nameOf).filter(Boolean);
sub.textContent=w.length?t.typing.replace('{n}',w.join(', ')):known.length?t.here.replace('{n}',known.join(', ')):t.alone;sub.classList.toggle('live',w.length>0);
const key=known.join('|');if(faces.dataset.k!==key){faces.dataset.k=key;faces.textContent='';known.slice(0,3).forEach(n=>{const f=mk('i');f.textContent=n.charAt(0).toUpperCase();faces.append(f)})}}
function leave(){if(room){const c=C();try{c.sb.removeChannel(room)}catch(e){}}room=null;roomShop='';here=[];ready=false}
function join(){const c=C();if(!c||!c.sb||!c.shop||!c.uid||c.locked||document.hidden||!view.classList.contains('on')){leave();return}
if(room&&roomShop===c.shop)return;leave();roomShop=c.shop;names={};loadNames();
try{const ch=c.sb.channel('room-'+c.shop,{config:{presence:{key:c.uid}}});room=ch;
ch.on('presence',{event:'sync'},()=>{here=Object.keys(ch.presenceState());paint()})
.on('broadcast',{event:'typing'},m=>{const id=m&&m.payload&&m.payload.u;if(id&&id!==c.uid){typing[id]=Date.now()+3500;paint()}})
.subscribe(s=>{if(s==='SUBSCRIBED'){ready=true;ch.track({})}})}catch(e){room=null}}
input.addEventListener('input',()=>{const c=C();if(!room||!ready||!c||!input.value||Date.now()-lastType<2000)return;lastType=Date.now();try{room.send({type:'broadcast',event:'typing',payload:{u:c.uid}})}catch(e){}});
/* partage d'un article : message texte « 📦 nom », affiché en carte */
const share=mk('button','chShare');share.type='button';share.innerHTML=SVG('<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>');
const clip=q('#cClip');if(clip){clip.innerHTML=SVG('<path d="M4 7h4l2-2h4l2 2h4v12H4z"/><circle cx="12" cy="13" r="3.5"/>');clip.before(share)}else input.before(share);
input.parentNode.id='chBar';
const sheet=mk('div','chPick'),panel=mk('div'),h=mk('b'),search=mk('input'),rows=mk('div',null,'chRows'),close=mk('button',null,'btn sm g2');
search.type='search';close.type='button';panel.append(h,search,rows,close);sheet.append(panel);document.body.append(sheet);
const hide=()=>sheet.classList.remove('on');close.addEventListener('click',hide);sheet.addEventListener('click',e=>{if(e.target===sheet)hide()});
function fill(){const v=norm(search.value.trim()),t=T();rows.textContent='';const items=window.pqChat.items().filter(i=>!v||norm(i.name).includes(v)).slice(0,40);
if(!items.length){const p=mk('p',null,'mu');p.textContent=t.empty;rows.append(p);return}
items.forEach(it=>{const b=mk('button',null,'chItem');b.type='button';b.append(thumb(it,it.name));const d=mk('span'),n=mk('b'),s=mk('small');n.textContent=it.name;s.textContent=it.price+' · '+t.stock.replace('{n}',it.stock+' '+it.uom);d.append(n,s);b.append(d);
b.addEventListener('click',async()=>{hide();try{await window.pqChat.send('📦 '+it.name+'\n'+it.price+' · '+t.stock.replace('{n}',(it.stock+' '+it.uom).trim()))}catch(e){window.pqChat.toast(t.err)}});rows.append(b)})}
function thumb(it,name){if(it&&it.img){const i=mk('img');i.alt='';i.loading='lazy';i.src=it.img;return i}const e=mk('em');e.textContent=String(name).charAt(0).toUpperCase();return e}
search.addEventListener('input',fill);
share.addEventListener('click',()=>{const c=C();if(!c||!c.shop)return;if(c.locked){const s=view.querySelector('[data-act=chatSend]');s&&s.click();return}const t=T();h.textContent=t.share;search.placeholder=t.art;close.textContent=t.close;search.value='';fill();sheet.classList.add('on')});
function cards(){const items=window.pqChat?window.pqChat.items():[];list.querySelectorAll('.cmsg p').forEach(p=>{const x=p.textContent;if(!x.startsWith('📦 ')||x.indexOf('\n')<0)return;
const [first,...rest]=x.split('\n'),name=first.slice(3).trim(),card=mk('div',null,'cCard'),d=mk('span'),n=mk('b'),s=mk('small');
card.append(thumb(items.find(i=>i.name===name),name));n.textContent=name;s.textContent=rest.join(' ');d.append(n,s);card.append(d);p.replaceWith(card)})}
new MutationObserver(m=>{if(!m.some(r=>[...r.addedNodes].some(n=>n.classList&&n.classList.contains('cmsg'))))return;cards();filter()}).observe(list,{childList:true});
let shopSeen='';setInterval(()=>{const c=C();if(!c)return;if(shopSeen!==c.shop){shopSeen=c.shop;find.value='';find.hidden=true;hide();filter()}if(!view.classList.contains('on'))hide();
const send=view.querySelector('[data-act=chatSend]');if(send)send.setAttribute('aria-label',T().send);join();if(view.classList.contains('on'))paint()},1000);
document.addEventListener('visibilitychange',()=>{if(document.hidden)leave();else join()});
})();

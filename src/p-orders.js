/* Kin Brute Marché : réglage de la boutique et commandes reçues (marche.sql) */
(()=>{
const home=document.querySelector('#v-home'),cat=document.querySelector('#catCard');if(!home)return;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=(n,cu)=>{const s=(Math.round(n*100)/100).toLocaleString('fr');return cu==='$'?'$'+s:s+' '+(cu||'FC')};
const toast=m=>window.pqChat&&window.pqChat.toast(m);
const ctx=()=>window.pqChat&&window.pqChat.ctx&&window.pqChat.ctx();
const card=document.createElement('button');card.type='button';card.id='ordCard';
const ov=document.createElement('div');ov.id='ordOv';document.body.append(ov);
// rubrique « Espace client » des réglages, à part du catalogue
const mkCard=document.createElement('div');mkCard.className='card';mkCard.id='mkCard';mkCard.setAttribute('data-own','');const mk=document.createElement('div');mk.id='mkBox';mkCard.append(mk);cat&&cat.after(mkCard);
const place=()=>{if(home.firstElementChild!==card)home.prepend(card)}; // en haut de l'accueil
let list=[],conf=null,shop='',seen=0,busy=false,chats=[],tab='chats',cur=null,msgs=[],seenMsg=null,sending=false;
const ST={new:'Nouvelle',accepted:'En préparation',ready:'Prête',done:'Terminée',refused:'Refusée',cancelled:'Annulée'};
const NEXT={new:[['accepted','Accepter'],['refused','Refuser']],accepted:[['ready','Marquer prête'],['refused','Refuser']],ready:[['done','Remise au client'],['refused','Refuser']]};
function drawCard(){const n=list.filter(o=>o.s==='new').length,u=chats.reduce((s,c)=>s+(c.u||0),0),show=!!(list.length||chats.length||(conf&&conf.on));place();card.classList.toggle('on',show);
 if(!show)return;const h='<span style="font-size:1.6rem">💬</span><span><b>Clients en ligne</b><small>'+(u||n?[u?u+' message'+(u>1?'s':''):'',n?n+' commande'+(n>1?'s':''):''].filter(Boolean).join(' · '):'Messages et commandes')+'</small></span><em>'+(u+n||'›')+'</em>';if(card.innerHTML!==h)card.innerHTML=h}
const bar=()=>'<div class="oh"><h2>Clients en ligne</h2><button class="btn sm g2" data-close>Fermer</button></div><div class="oh">'+[['chats','Messages',chats.reduce((s,c)=>s+(c.u||0),0)],['orders','Commandes',list.filter(o=>o.s==='new').length],['reviews','Avis',0]].map(([k,l,n])=>'<button class="btn sm '+(tab===k?'':'g2')+'" style="flex:1;margin:0 3px" data-tab="'+k+'">'+l+(n?' ('+n+')':'')+'</button>').join('')+'</div>';
const bubble=m=>'<div class="cb'+(m.s?' me':'')+'">'+(String(m.p).startsWith('data:image/jpeg;base64,')?'<img alt="Photo" src="'+esc(m.p)+'">':'')+esc(m.b)+'<small>'+esc(new Date(m.at).toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit'}))+'</small></div>';
function drawChats(){ov.innerHTML=bar()+(chats.length?chats.map(c=>'<button type="button" class="oc row1" data-chat="'+Number(c.id)+'">'+(c.u?'<span class="tg new">'+c.u+'</span>':'')+'<b>'+esc(c.n)+'</b>'+(c.x?' <span class="mu">(bloqué)</span>':'')+'<div class="mu">'+esc(c.last||'')+'</div></button>').join(''):'<div class="oc">Aucun message pour le moment.</div>')}
function drawChat(){const c=chats.find(x=>x.id===cur)||{n:'Client'},r=ctx();ov.innerHTML='<div class="oh"><button class="btn sm g2" data-tab="chats">‹ Retour</button><b>'+esc(c.n)+'</b>'+(r&&r.role!=='seller'?'<button class="btn sm g2" data-block>'+(c.x?'Débloquer':'Bloquer')+'</button>':'<span></span>')+'</div><div class="cms"></div><form class="cf"><label aria-label="Envoyer une photo">📷<input type="file" accept="image/*" hidden></label><input type="text" maxlength="800" placeholder="Votre réponse" autocomplete="off"><button aria-label="Envoyer">➤</button></form>';drawMsgs()}
function drawMsgs(){const m=ov.querySelector('.cms');if(!m)return;m.innerHTML=msgs.map(bubble).join('');ov.scrollTop=ov.scrollHeight}
let reviews=null;
function drawReviews(){ov.innerHTML=bar()+(reviews===null?'<div class="oc">Chargement…</div>':!reviews.length?'<div class="oc">Aucun avis pour le moment. Vos clients peuvent en laisser un après une commande marquée « Remise au client ».</div>':reviews.map(r=>'<div class="oc"><span style="color:#e0a100">'+'★'.repeat(Math.max(0,Math.min(5,+r.st)))+'</span> <b>'+esc(r.n)+'</b><div class="mu">'+esc(new Date(r.at).toLocaleDateString('fr'))+'</div>'+(r.b?'<div>'+esc(r.b)+'</div>':'')+(String(r.p).startsWith('data:image/jpeg;base64,')?'<img alt="Photo du client" style="max-width:200px;width:100%;border-radius:12px;margin-top:8px" src="'+esc(r.p)+'">':'')+'</div>').join(''))}
async function loadReviews(){const c=ctx();if(!c||!c.sb)return;try{const r=await c.sb.rpc('shop_reviews',{s:shop});reviews=r.error?[]:r.data||[]}catch(e){reviews=[];toast('Pas de connexion internet.')}if(cur===null&&tab==='reviews')drawReviews()}
const draw=()=>{if(cur!==null)return;tab==='chats'?drawChats():tab==='reviews'?drawReviews():drawList()};
async function loadMsgs(){const c=ctx(),id=cur;if(id===null||!c||!c.sb)return;const r=await c.sb.rpc('shop_chat_get',{s:shop,c:id,after:msgs.length?msgs[msgs.length-1].i:0});if(r.error||id!==cur)return;const n=(r.data||[]).filter(m=>!msgs.some(x=>x.i===m.i));if(n.length){msgs=msgs.concat(n);drawMsgs()}const k=chats.find(x=>x.id===id);if(k)k.u=0;drawCard()}
async function reply(body,img){const c=ctx();if(sending||cur===null||(!body&&!img))return;sending=true;try{const r=await c.sb.rpc('shop_chat_send',{s:shop,c:cur,body,img});if(r.error||r.data!=='ok')throw 1;const i=ov.querySelector('.cf input[type=text]');if(i&&!img)i.value='';await loadMsgs()}catch(e){toast('Message non envoyé. Vérifiez la connexion.')}sending=false}
const shrink=file=>new Promise((ok,ko)=>{const f=new FileReader();f.onerror=ko;f.onload=()=>{const i=new Image();i.onerror=ko;i.onload=()=>{let max=900,q=.7,out;do{const k=Math.min(1,max/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);out=c.toDataURL('image/jpeg',q);max*=.8;q-=.05}while(out.length>250000&&max>200);ok(out)};i.src=f.result};f.readAsDataURL(file)});
function drawList(){ov.innerHTML=bar()+(list.length?list.map(o=>{const ph=String(o.ph).replace(/\D/g,'');
 return '<div class="oc"><span class="tg '+esc(o.s)+'">'+esc(ST[o.s]||o.s)+'</span><b>'+esc(o.n)+'</b><div class="mu">'+esc(new Date(o.at).toLocaleString('fr'))+' · '+(o.m==='delivery'?'Livraison : '+esc(o.ad):'Vient chercher')+'</div>'+
 '<div style="margin:8px 0">'+o.it.map(x=>esc(x.q+' × '+x.n)+' <span class="mu">'+(x.g?'🎁 offert':esc(money(x.p*x.q,o.cu)))+'</span>').join('<br>')+(+o.fee>0?'<br>Livraison <span class="mu">'+esc(money(+o.fee,o.cu))+'</span>':'')+'</div>'+(o.nt?'<div class="mu">« '+esc(o.nt)+' »</div>':'')+'<b>Total : '+esc(money(o.tot,o.cu))+'</b>'+
 '<div class="btns" style="margin:10px 0 0">'+(NEXT[o.s]||[]).map(([s,l])=>'<button class="btn sm '+(s==='refused'?'g2':'')+'" data-id="'+Number(o.id)+'" data-st="'+s+'">'+l+'</button>').join('')+'<a class="btn sm g2" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/'+ph+'">WhatsApp</a></div></div>'}).join(''):'<div class="oc">Aucune commande pour le moment.</div>')}
function drawConf(){if(!cat)return;const c=ctx();if(!conf||!c||c.role==='seller'){mk.innerHTML='';return}
 if(mk.contains(document.activeElement))return;
 const url=new URL('marche.html',location.href).href;
 const lg=window.pqLogo&&window.pqLogo();
 mk.innerHTML='<h2>Espace client</h2>'+(c.role==='owner'?'<div style="display:flex;gap:12px;align-items:center;margin:10px 0">'+(lg&&lg.startsWith('data:image/')?'<img alt="" src="'+esc(lg)+'" style="width:72px;height:72px;border-radius:50%;object-fit:cover">':'<span style="width:72px;height:72px;border-radius:50%;background:var(--p2);display:flex;align-items:center;justify-content:center;font-size:1.6rem">🏪</span>')+'<button type="button" class="btn sm g2" id="mkPhoto">'+(lg?'Changer la photo de profil':'Ajouter une photo de profil')+'</button></div>':'')+'<div class="mu" style="font-size:.85rem">Les clients voient votre boutique et peuvent vous écrire.'+(conf.pub?'':' Publiez vos articles dans « Catalogue en ligne » pour qu’ils les voient.')+'</div>'+
 '<label><input type="checkbox" id="mkOn"'+(conf.on?' checked':'')+'> Ma boutique est visible par les clients</label><label for="mkArea">Commune / quartier</label><input id="mkArea" maxlength="60" placeholder="Ex. Mont-Ngafula" value="'+esc(conf.area)+'"><label><input type="checkbox" id="mkDl"'+(conf.d?' checked':'')+'> Je propose la livraison</label>'+(conf.fee===undefined?'':offers())+'<div class="btns" style="margin:8px 0 0"><button type="button" class="btn sm" id="mkSave">Enregistrer</button><a class="btn sm g2" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent('Écrivez-nous et commandez en ligne : '+url)+'">Partager</a></div>'}
/* frais, livraison offerte, délai et cadeau (lot2-client.sql) */
function offers(){const num=(id,l,v)=>'<label for="'+id+'" style="margin-top:10px">'+l+' ('+esc(conf.cu)+')</label><input id="'+id+'" type="number" min="0" step="any" inputmode="decimal" value="'+(+v||'')+'">';
 return num('mkFee','Frais de livraison',conf.fee)+num('mkFree','Livraison offerte à partir de',conf.free)+'<label for="mkDt">Délai de livraison</label><input id="mkDt" maxlength="60" placeholder="Ex. Livré en 24 à 48 h" value="'+esc(conf.dt)+'">'+num('mkGf','Cadeau à partir de',conf.gf)+'<label for="mkGi">Article offert</label><select id="mkGi"><option value="">Aucun cadeau</option>'+(conf.names||[]).map(n=>'<option'+(n===conf.gi?' selected':'')+'>'+esc(n)+'</option>').join('')+'</select>'}
async function poll(full){const c=ctx();if(!c||!c.sb||!c.uid||!c.shop){if(!c||!c.shop||c.shop!==shop){list=[];chats=[];conf=null;shop='';drawCard();drawConf()}return}
 if(busy||document.hidden||!navigator.onLine)return;busy=true;
 try{if(c.shop!==shop){shop=c.shop;list=[];chats=[];cur=null;conf=null;seen=0;seenMsg=null;full=true}
  const r=await c.sb.rpc('shop_orders',{s:shop});if(r.error||!Array.isArray(r.data))return;list=r.data;
  if((full||!conf)&&c.role!=='seller'){const k=await c.sb.rpc('market_get',{s:shop});conf=k.error?null:k.data;drawConf()}
  const top=list.reduce((m,o)=>o.s==='new'&&o.id>m?o.id:m,0);if(top>seen){if(seen){toast('📦 Nouvelle commande client');navigator.vibrate&&navigator.vibrate([120,60,120])}seen=top}
  const m=await c.sb.rpc('shop_chats',{s:shop});if(!m.error&&Array.isArray(m.data)){chats=m.data;const u=chats.reduce((s,x)=>s+(x.u||0),0);if(seenMsg!==null&&u>seenMsg){toast('💬 Nouveau message d’un client');navigator.vibrate&&navigator.vibrate([120,60,120])}seenMsg=u}
  drawCard();if(ov.classList.contains('on'))draw()}catch(e){}finally{busy=false}}
card.addEventListener('click',()=>{cur=null;tab=chats.some(x=>x.u)||!list.some(o=>o.s==='new')?'chats':'orders';draw();ov.classList.add('on');poll()});
ov.addEventListener('submit',e=>{e.preventDefault();reply(e.target.querySelector('input[type=text]').value.trim(),'')});
ov.addEventListener('change',async e=>{const f=e.target.files&&e.target.files[0];if(!f)return;e.target.value='';try{await reply('',await shrink(f))}catch(x){toast('Photo illisible.')}});
setInterval(()=>{if(cur!==null&&ov.classList.contains('on')&&!document.hidden)loadMsgs().catch(()=>{})},4000);
ov.addEventListener('click',async e=>{if(e.target.closest('[data-close]')){ov.classList.remove('on');cur=null;return}
 const tb=e.target.closest('[data-tab]');if(tb){tab=tb.dataset.tab;cur=null;if(tab==='reviews')reviews=null;draw();tab==='reviews'?loadReviews():poll();return}
 const ch=e.target.closest('[data-chat]');if(ch){cur=Number(ch.dataset.chat);msgs=[];drawChat();loadMsgs().catch(()=>toast('Pas de connexion internet.'));return}
 if(e.target.closest('[data-block]')){const k=chats.find(x=>x.id===cur);if(!k||(!k.x&&!confirm('Bloquer ce client ?')))return;const c=ctx(),r=await c.sb.rpc('shop_chat_block',{s:shop,c:cur,b:!k.x});if(!r.error&&r.data==='ok'){k.x=!k.x;drawChat()}return}
 const b=e.target.closest('[data-st]');if(!b)return;if(b.dataset.st==='refused'&&!confirm('Refuser cette commande ?'))return;const c=ctx();b.disabled=true;
 try{const r=await c.sb.rpc('set_order_status',{oid:Number(b.dataset.id),st:b.dataset.st});if(r.error||r.data!=='ok')toast('Action impossible. Actualisez la liste.')}catch(x){toast('Pas de connexion internet.')}
 busy=false;await poll();b.disabled=false});
mk.addEventListener('click',async e=>{if(e.target.id==='mkPhoto'){e.target.blur();document.querySelector('#logoFile').click();return}if(e.target.id!=='mkSave')return;const c=ctx(),on=mk.querySelector('#mkOn').checked,ar=mk.querySelector('#mkArea').value,dl=mk.querySelector('#mkDl').checked,v=id=>{const x=mk.querySelector(id);return x?x.value:''};
 try{const r=await c.sb.rpc('set_market',{s:shop,o:on,ar,dl});if(r.error)throw r.error;if(r.data!=='ok'){toast('Action réservée au propriétaire ou au gérant.');return}
  if(mk.querySelector('#mkFee')){const k=await c.sb.rpc('set_offers',{s:shop,fee:+v('#mkFee')||0,free:+v('#mkFree')||0,dt:v('#mkDt'),gf:+v('#mkGf')||0,gi:v('#mkGi')});if(k.error||k.data!=='ok'){toast('Frais et cadeau non enregistrés. Vérifiez les montants.');return}}
  e.target.blur();toast(on?'Votre boutique est visible par les clients ✓':'Votre boutique est masquée ✓');await poll(true)}catch(x){toast('Enregistrement impossible. Vérifiez la connexion.')}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll(true)});
document.addEventListener('click',e=>{if(e.target.closest('[data-arg="settings"],[data-act=catPublish],[data-act=catOff]'))setTimeout(()=>poll(true),1500)});
navigator.serviceWorker&&navigator.serviceWorker.addEventListener('message',()=>setTimeout(poll,500));
setTimeout(()=>poll(true),4000);setTimeout(()=>poll(true),9000);setInterval(poll,30000);
window.pqOrders=()=>poll(true);
})();

/* Kin Brute Marché : réglage de la boutique et commandes reçues (marche.sql) */
(()=>{
const home=document.querySelector('#v-home'),cat=document.querySelector('#catCard');if(!home)return;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=(n,cu)=>{const s=(Math.round(n*100)/100).toLocaleString('fr');return cu==='$'?'$'+s:s+' '+(cu||'FC')};
const toast=m=>window.pqChat&&window.pqChat.toast(m);
const ctx=()=>window.pqChat&&window.pqChat.ctx&&window.pqChat.ctx();
const card=document.createElement('button');card.type='button';card.id='ordCard';
const ov=document.createElement('div');ov.id='ordOv';document.body.append(ov);
const mk=document.createElement('div');mk.id='mkBox';cat&&cat.append(mk);
const place=()=>{if(home.firstElementChild!==card)home.prepend(card)}; // en haut de l'accueil
let list=[],conf=null,shop='',seen=0,busy=false;
const ST={new:'Nouvelle',accepted:'En préparation',ready:'Prête',done:'Terminée',refused:'Refusée',cancelled:'Annulée'};
const NEXT={new:[['accepted','Accepter'],['refused','Refuser']],accepted:[['ready','Marquer prête'],['refused','Refuser']],ready:[['done','Remise au client'],['refused','Refuser']]};
function drawCard(){const n=list.filter(o=>o.s==='new').length,show=!!(list.length||(conf&&conf.on));place();card.classList.toggle('on',show);
 if(show)card.innerHTML='<span style="font-size:1.6rem">📦</span><span><b>Commandes clients</b><small>'+(n?n+' à traiter':list.length?'Tout est traité':'Aucune commande pour le moment')+'</small></span><em>'+(n||'›')+'</em>'}
function drawList(){ov.innerHTML='<div class="oh"><h2>Commandes</h2><button class="btn sm g2" data-close>Fermer</button></div>'+(list.length?list.map(o=>{const ph=String(o.ph).replace(/\D/g,'');
 return '<div class="oc"><span class="tg '+esc(o.s)+'">'+esc(ST[o.s]||o.s)+'</span><b>'+esc(o.n)+'</b><div class="mu">'+esc(new Date(o.at).toLocaleString('fr'))+' · '+(o.m==='delivery'?'Livraison : '+esc(o.ad):'Vient chercher')+'</div>'+
 '<div style="margin:8px 0">'+o.it.map(x=>esc(x.q+' × '+x.n)+' <span class="mu">'+esc(money(x.p*x.q,o.cu))+'</span>').join('<br>')+'</div>'+(o.nt?'<div class="mu">« '+esc(o.nt)+' »</div>':'')+'<b>Total : '+esc(money(o.tot,o.cu))+'</b>'+
 '<div class="btns" style="margin:10px 0 0">'+(NEXT[o.s]||[]).map(([s,l])=>'<button class="btn sm '+(s==='refused'?'g2':'')+'" data-id="'+Number(o.id)+'" data-st="'+s+'">'+l+'</button>').join('')+'<a class="btn sm g2" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/'+ph+'">WhatsApp</a></div></div>'}).join(''):'<div class="oc">Aucune commande pour le moment.</div>')}
function drawConf(){if(!cat)return;const c=ctx();if(!conf||!c||c.locked||c.role==='seller'){mk.innerHTML='';return}
 if(mk.contains(document.activeElement))return;
 const url=new URL('marche.html',location.href).href;
 mk.innerHTML='<hr style="border:0;border-top:1px solid var(--ln);margin:16px 0"><h2>Kin Brute Marché</h2><div class="mu" style="font-size:.85rem">Les clients voient votre boutique et commandent. Les articles viennent de votre catalogue public.</div>'+
 (!conf.pub?'<div class="al w" style="margin-top:8px">Activez d’abord le catalogue public ci-dessus.</div>':
 '<label><input type="checkbox" id="mkOn"'+(conf.on?' checked':'')+'> Afficher ma boutique sur le Marché</label><label for="mkArea">Commune / quartier</label><input id="mkArea" maxlength="60" placeholder="Ex. Mont-Ngafula" value="'+esc(conf.area)+'"><label><input type="checkbox" id="mkDl"'+(conf.d?' checked':'')+'> Je propose la livraison</label><div class="btns" style="margin:8px 0 0"><button type="button" class="btn sm" id="mkSave">Enregistrer</button>'+(conf.on?'<a class="btn sm g2" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent('Commandez chez nous en ligne : '+url)+'">Partager</a>':'')+'</div>')}
async function poll(full){const c=ctx();if(!c||!c.sb||!c.uid||!c.shop||!c.planOk){if(!c||!c.shop||c.shop!==shop){list=[];conf=null;shop='';drawCard();drawConf()}return}
 if(busy||document.hidden||!navigator.onLine)return;busy=true;
 try{if(c.shop!==shop){shop=c.shop;list=[];conf=null;seen=0;full=true}
  const r=await c.sb.rpc('shop_orders',{s:shop});if(r.error||!Array.isArray(r.data))return;list=r.data;
  if((full||!conf)&&c.role!=='seller'){const k=await c.sb.rpc('market_get',{s:shop});conf=k.error?null:k.data;drawConf()}
  const top=list.reduce((m,o)=>o.s==='new'&&o.id>m?o.id:m,0);if(top>seen){if(seen){toast('📦 Nouvelle commande client');navigator.vibrate&&navigator.vibrate([120,60,120])}seen=top}
  drawCard();if(ov.classList.contains('on'))drawList()}catch(e){}finally{busy=false}}
card.addEventListener('click',()=>{drawList();ov.classList.add('on');poll()});
ov.addEventListener('click',async e=>{if(e.target.closest('[data-close]')){ov.classList.remove('on');return}
 const b=e.target.closest('[data-st]');if(!b)return;if(b.dataset.st==='refused'&&!confirm('Refuser cette commande ?'))return;const c=ctx();b.disabled=true;
 try{const r=await c.sb.rpc('set_order_status',{oid:Number(b.dataset.id),st:b.dataset.st});if(r.error||r.data!=='ok')toast('Action impossible. Actualisez la liste.')}catch(x){toast('Pas de connexion internet.')}
 busy=false;await poll();b.disabled=false});
mk.addEventListener('click',async e=>{if(e.target.id!=='mkSave')return;const c=ctx(),on=mk.querySelector('#mkOn').checked,ar=mk.querySelector('#mkArea').value,dl=mk.querySelector('#mkDl').checked;
 try{const r=await c.sb.rpc('set_market',{s:shop,o:on,ar,dl});if(r.error)throw r.error;if(r.data!=='ok'){toast(r.data==='premium'?'Le Marché est réservé à l’abonnement Pro.':'Activez d’abord le catalogue public.');return}
  e.target.blur();toast(on?'Votre boutique est visible sur le Marché ✓':'Enregistré ✓');await poll(true)}catch(x){toast('Enregistrement impossible. Vérifiez la connexion.')}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll(true)});
document.addEventListener('click',e=>{if(e.target.closest('[data-arg="settings"],[data-act=catPublish],[data-act=catOff]'))setTimeout(()=>poll(true),1500)});
navigator.serviceWorker&&navigator.serviceWorker.addEventListener('message',()=>setTimeout(poll,500));
setTimeout(()=>poll(true),4000);setTimeout(()=>poll(true),9000);setInterval(poll,30000);
window.pqOrders=()=>poll(true);
})();

/* Notifications de vente : bouton réservé au propriétaire, dans les réglages. */
(()=>{const q=s=>document.querySelector(s),menu=q('#sMenu');
if(!menu)return;
const L={fr:{on:'Notifications de vente : activées',off:'Activer les notifications de vente',ok:'Notifications activées',stop:'Notifications désactivées',no:'Ce téléphone ou ce navigateur ne gère pas les notifications',deny:'Autorise les notifications dans les réglages du navigateur',pre:'Réservé au Premium',err:'Activation impossible, réessaie'},
en:{on:'Sale notifications: on',off:'Turn on sale notifications',ok:'Notifications on',stop:'Notifications off',no:'This phone or browser does not support notifications',deny:'Allow notifications in the browser settings',pre:'Premium only',err:'Could not turn on, try again'},
es:{on:'Avisos de venta: activados',off:'Activar avisos de venta',ok:'Avisos activados',stop:'Avisos desactivados',no:'Este teléfono o navegador no admite avisos',deny:'Permite los avisos en el navegador',pre:'Solo Premium',err:'No se pudo activar, reintenta'},
pt:{on:'Avisos de venda: ativos',off:'Ativar avisos de venda',ok:'Avisos ativados',stop:'Avisos desativados',no:'Este telemóvel ou navegador não suporta avisos',deny:'Permite os avisos no navegador',pre:'Só Premium',err:'Não foi possível ativar, tenta de novo'}};
const T=()=>L[(window.pqLang&&window.pqLang())||'fr']||L.fr,C=()=>window.pqChat&&window.pqChat.ctx(),say=m=>window.pqChat.toast(m);
const supported='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const row=document.createElement('button');row.type='button';row.className='row';row.id='sNotif';row.hidden=true;row.innerHTML='<em>🔔</em><span></span><i>›</i>';menu.append(row);
let on=false,busy=false,synced='';
const sub=async()=>{const r=await navigator.serviceWorker.ready;return r.pushManager.getSubscription()};
const bytes=s=>Uint8Array.from(atob((s+'='.repeat((4-s.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const save=async(c,s)=>{const j=s.toJSON(),r=await c.sb.rpc('save_push',{s:c.shop,e:j.endpoint,k:j.keys.p256dh,a:j.keys.auth});if(r.error)throw r.error;return r.data};
async function toggle(){const c=C();if(!c||busy)return;if(!supported){say(T().no);return}if(c.locked){say(T().pre);return}busy=true;
try{let s=await sub();
if(on&&s){await c.sb.rpc('drop_push',{e:s.endpoint});await s.unsubscribe();on=false;say(T().stop)}
else{if(await Notification.requestPermission()!=='granted'){say(T().deny);busy=false;return}
 const k=await c.sb.functions.invoke('notify-sale',{body:{action:'key'}});if(k.error||!k.data.key)throw k.error||1;
 if(s)await s.unsubscribe();
 const reg=await navigator.serviceWorker.ready;s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(k.data.key)});
 if(await save(c,s)==='premium'){await s.unsubscribe();say(T().pre)}
 else{on=true;synced=c.shop;say(T().ok);await c.sb.functions.invoke('notify-sale',{body:{action:'test',endpoint:s.endpoint}})}}
}catch(e){say(T().err)}busy=false;draw()}
row.addEventListener('click',toggle);
async function draw(){const c=C(),cl=document.body.classList,owner=!!(c&&c.shop&&c.uid)&&!cl.contains('role-seller')&&!cl.contains('role-manager');
row.hidden=!owner;if(!owner)return;
if(supported&&!busy&&q('#v-settings.on,#v-home.on'))try{const s=await sub();on=!!s&&Notification.permission==='granted';
 /* garde l'abonnement à jour pour la boutique ouverte */if(on&&synced!==c.shop){synced=c.shop;await save(c,s)}}catch(e){}
const t=on?T().on:T().off,sp=row.querySelector('span');if(sp.textContent!==t)sp.textContent=t}
setInterval(draw,1500);
/* son de caisse quand l'appli est ouverte (appli fermée : c'est Android qui choisit le son) */
const SL={fr:['Son de caisse : activé','Son de caisse : coupé'],en:['Cash sound: on','Cash sound: off'],es:['Sonido de caja: activado','Sonido de caja: apagado'],pt:['Som de caixa: ligado','Som de caixa: desligado']};
const muted=()=>{try{return localStorage.getItem('pq-son')==='0'}catch(e){return false}};
let ac=null;
// le navigateur n'autorise le son qu'après un premier toucher
const unlock=()=>{try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume()}catch(e){}};
document.addEventListener('pointerdown',unlock,{passive:true});
function chaching(){if(muted()||!ac)return;const go=()=>{const t0=ac.currentTime+.02;
 [[1318.5,0,.12],[1760,.09,.6],[2637,.09,.45]].forEach(([f,d,len])=>{const o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(0,t0+d);g.gain.linearRampToValueAtTime(.28,t0+d+.008);g.gain.exponentialRampToValueAtTime(.001,t0+d+len);o.connect(g).connect(ac.destination);o.start(t0+d);o.stop(t0+d+len)})};
 ac.state==='running'?go():ac.resume().then(go,()=>{})}
const snd=document.createElement('button');snd.type='button';snd.className='row';snd.id='sSound';snd.hidden=true;snd.innerHTML='<em>🔊</em><span></span><i>›</i>';menu.append(snd);
function drawSound(){snd.hidden=row.hidden;const l=SL[(window.pqLang&&window.pqLang())||'fr']||SL.fr,m=muted(),t=l[m?1:0],sp=snd.querySelector('span');if(sp.textContent!==t)sp.textContent=t;snd.querySelector('em').textContent=m?'🔇':'🔊'}
snd.addEventListener('click',()=>{try{localStorage.setItem('pq-son',muted()?'1':'0')}catch(e){}unlock();drawSound();chaching()});
setInterval(drawSound,1500);
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.type==='pq-sale'&&document.visibilityState==='visible')chaching()});
})();

/* Écran sponsorisé à l'ouverture : comptes Gratuit, une fois par jour, 5 secondes, « Passer » à tout moment. */
(()=>{const SECONDS=5,KEY='pq-splash';
const W={fr:{ad:'Publicité',skip:'Passer',wa:'Voir sur WhatsApp',see:'Voir l’offre',no:'Sans publicité avec',basic:'Basique',h:'Ton stock grandit ?',p:'Articles illimités, clients et crédits. Dès {a} par mois.',cta:'Voir les offres',you:'Tu utilises l’offre gratuite'},
en:{ad:'Advertisement',skip:'Skip',wa:'Open WhatsApp',see:'See the offer',no:'No ads with',basic:'Basic',h:'Is your stock growing?',p:'Unlimited items, customers and credit. From {a} a month.',cta:'See the plans',you:'You are on the free plan'},
es:{ad:'Publicidad',skip:'Saltar',wa:'Ver en WhatsApp',see:'Ver la oferta',no:'Sin publicidad con',basic:'Básico',h:'¿Crece tu stock?',p:'Artículos ilimitados, clientes y créditos. Desde {a} al mes.',cta:'Ver los planes',you:'Usas el plan gratis'},
pt:{ad:'Publicidade',skip:'Saltar',wa:'Ver no WhatsApp',see:'Ver a oferta',no:'Sem publicidade com',basic:'Básico',h:'O seu stock cresce?',p:'Artigos ilimitados, clientes e créditos. Desde {a} por mês.',cta:'Ver os planos',you:'Usa o plano grátis'}};
const lang=()=>(window.pqLang&&window.pqLang())||'fr',T=()=>W[lang()]||W.fr;
const mk=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const ART={ad:'<svg viewBox="0 0 320 260" aria-hidden="true"><ellipse cx="160" cy="236" rx="140" ry="16" fill="#0002"/><g fill="#fff"><path d="M70 96h180l14 40H56z"/><rect x="72" y="136" width="176" height="96" rx="8" opacity=".85"/></g><path d="M56 136a20 16 0 0 0 40 0 20 16 0 0 0 43 0 20 16 0 0 0 42 0 20 16 0 0 0 43 0 20 16 0 0 0 40 0z" fill="#ffc233"/><rect x="138" y="170" width="44" height="62" rx="6" fill="#0003"/><circle cx="246" cy="60" r="30" fill="#ffc233"/><path d="M232 60h28M246 46v28" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>',
house:'<svg viewBox="0 0 320 260" aria-hidden="true"><ellipse cx="160" cy="240" rx="100" ry="13" fill="#0003"/><rect x="98" y="16" width="124" height="222" rx="24" fill="#fff"/><rect x="108" y="34" width="104" height="186" rx="10" fill="#ece9fb"/><g fill="#4a3fe0"><rect x="122" y="140" width="15" height="40" rx="5"/><rect x="144" y="114" width="15" height="66" rx="5"/><rect x="166" y="128" width="15" height="52" rx="5"/><rect x="122" y="50" width="60" height="10" rx="5"/></g><rect x="188" y="80" width="15" height="100" rx="5" fill="#ffc233"/><rect x="122" y="68" width="42" height="8" rx="4" fill="#b7b2e8"/><circle cx="258" cy="62" r="32" fill="#ffc233"/><path d="M244 62c0-12 14-9 14 0s14 12 14 0-14-9-14 0-14 12-14 0z" fill="none" stroke="#fff" stroke-width="4"/></svg>'};
let firstSeen=0,homeSince=0,done=false,busy=false;
const today=()=>new Date().toDateString();
const seen=()=>{try{return localStorage.getItem(KEY)===today()}catch(e){return true}};
const premium=()=>{const b=mk('button');b.dataset.act='go';b.dataset.arg='premium';document.body.append(b);b.click();b.remove()};
function show(ad,c,price){const t=T(),ov=mk('div',ad?'':'house'),top=mk('div','spTop'),skip=mk('button','spSkip'),ring=mk('span','spRing'),n=mk('i',null,SECONDS),art=mk('div','spArt');let left=SECONDS,timer=0;
ov.id='adSplash';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label',ad?t.ad:'Kin Brute');
const close=()=>{clearInterval(timer);document.removeEventListener('keydown',esc);ov.remove()},esc=e=>{if(e.key==='Escape')close()};
skip.type='button';ring.append(n);skip.append(mk('span',null,t.skip),ring);skip.addEventListener('click',close);top.append(mk('span','spTag',ad?t.ad:'Kin Brute'),skip);
art.innerHTML=ART[ad?'ad':'house'];
ov.append(top,art,mk('h2',null,ad?ad.title:t.h),mk('p',null,ad?ad.body:t.p.replace('{a}',price)));
if(ad){const a=mk('a','spCta',/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(ad.link)?t.wa:t.see);a.href=ad.link;a.target='_blank';a.rel='noopener sponsored';
 a.addEventListener('click',()=>{c.sb.rpc('ad_click',{a:ad.id}).then(()=>{},()=>{});setTimeout(close,50)});
 const foot=mk('button','spFoot',t.no+' ');foot.type='button';foot.append(mk('u',null,t.basic));foot.addEventListener('click',()=>{close();premium()});ov.append(a,foot)}
else{const b=mk('button','spCta',t.cta);b.type='button';b.addEventListener('click',()=>{close();premium()});ov.append(b,mk('div','spFoot',t.you))}
document.body.append(ov);document.addEventListener('keydown',esc);ov.tabIndex=-1;ov.focus({preventScroll:true});
/* le compte à rebours s'arrête quand l'application n'est pas à l'écran */
timer=setInterval(()=>{if(document.hidden)return;left--;n.textContent=left;ring.style.setProperty('--d',(SECONDS-left)/SECONDS*360+'deg');if(left<=0)close()},1000)}
async function tick(){if(done||busy)return;const c=window.pqChat&&window.pqChat.ctx();if(!c||!c.sb||!c.uid)return;
/* seulement à l'ouverture : passé 20 secondes, on n'interrompt plus le travail */
if(!firstSeen)firstSeen=Date.now();if(Date.now()-firstSeen>20000){done=true;return}
if(!c.planOk)return;if(!c.free||c.role!=='owner'){done=true;return}
if(seen()){done=true;return}
if(!document.querySelector('#v-home.on')||document.querySelector('.ov.on,#langOv.on,#gate.on,#popOv.on,#splash')){homeSince=0;return}
if(!homeSince){homeSince=Date.now();return}if(Date.now()-homeSince<800)return;
busy=true;try{/* pas de second écran les jours d'annonce plein écran */
 const p=await c.sb.from('popups').select('id').limit(1);if(p.error||(p.data&&p.data.length)){done=true;return}
 const r=await c.sb.from('ads').select('id,title,body,link').order('id');if(r.error){done=true;return}
 const list=(r.data||[]).filter(a=>/^https:\/\//.test(a.link)),ad=list.length?list[Math.floor(Date.now()/864e5)%list.length]:null;
 let price=10000;if(!ad){const k=await c.sb.from('app_config').select('key,value');const x=(k.data||[]).find(v=>v.key==='price_basic_1');if(x&&Number(x.value)>0)price=Number(x.value)}
 done=true;if(!document.querySelector('#v-home.on'))return;
 show(ad,c,price.toLocaleString('fr-FR')+' FC');try{localStorage.setItem(KEY,today())}catch(e){}}catch(e){done=true}finally{busy=false}}
const loop=setInterval(()=>{if(done)clearInterval(loop);else tick().catch(()=>{})},400);
})();

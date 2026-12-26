/* Annonces de l'administrateur et bonus de l'abonnement annuel. */
(()=>{const q=s=>document.querySelector(s);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const L={fr:{h:'📢 Annonce',ok:'Fermer',bonus:'🎁 1 an Pro payé = 6 mois offerts (18 mois au total)'},en:{h:'📢 Announcement',ok:'Close',bonus:'🎁 Pay 1 year of Pro, get 6 months free (18 months)'},es:{h:'📢 Anuncio',ok:'Cerrar',bonus:'🎁 1 año Pro pagado = 6 meses gratis (18 meses)'},pt:{h:'📢 Anúncio',ok:'Fechar',bonus:'🎁 1 ano Pro pago = 6 meses grátis (18 meses)'}};
const T=()=>L[(window.pqLang&&window.pqLang())||'fr']||L.fr;
// bonus affiché en haut de l'écran d'abonnement
const bonus=el('p');bonus.id='payBonus';bonus.style.cssText='background:var(--p2);color:var(--g);font-weight:800;border-radius:12px;padding:10px 12px;margin:8px 0';
const how=q('#payHow');if(how)how.before(bonus);
const card=el('div');card.id='annonce';card.hidden=true;card.setAttribute('role','status');
card.style.cssText='position:fixed;left:12px;right:12px;top:calc(10px + env(safe-area-inset-top));max-width:520px;margin:0 auto;z-index:90;background:var(--p);color:var(--tx);border:2px solid var(--g);border-radius:18px;padding:14px;box-shadow:0 12px 30px rgba(20,10,80,.25)';
document.body.append(card);
let seen=0,last=0;try{seen=Number(localStorage.getItem('pq-annonce'))||0}catch(e){}
async function load(){const c=window.pqChat&&window.pqChat.ctx();if(!c||!c.sb||!c.uid)return false;
 const r=await c.sb.from('announcements').select('id,body').eq('active',true).order('id',{ascending:false}).limit(1),a=r.data&&r.data[0];
 if(!a||a.id===seen){card.hidden=true;return true}
 if(a.id!==last){last=a.id;const b=el('button','btn sm',T().ok);b.type='button';b.onclick=()=>{seen=a.id;try{localStorage.setItem('pq-annonce',a.id)}catch(e){}card.hidden=true};
  card.textContent='';card.append(el('b',null,T().h),el('p',null,a.body),b)}
 card.hidden=false;return true}
let done=0;
setInterval(()=>{const t=T().bonus;if(bonus.textContent!==t)bonus.textContent=t;
 if(Date.now()-done>300000){done=Date.now();load().then(ok=>{if(!ok)done=0},()=>{done=0})}},1500);
})();

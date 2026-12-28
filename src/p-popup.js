/* Annonce plein écran (promotions). Montrée une fois par jour aux propriétaires sans abonnement. */
(()=>{const W={fr:{cta:'J’en profite',copy:'Copier le code',copied:'Code copié',close:'Fermer',from:'Du {a} au {b}'},en:{cta:'Get it',copy:'Copy code',copied:'Code copied',close:'Close',from:'{a} to {b}'},es:{cta:'Aprovechar',copy:'Copiar código',copied:'Código copiado',close:'Cerrar',from:'Del {a} al {b}'},pt:{cta:'Aproveitar',copy:'Copiar código',copied:'Código copiado',close:'Fechar',from:'De {a} a {b}'}};
const T=()=>W[(window.pqLang&&window.pqLang())||'fr']||W.fr;
const mk=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const gift=cls=>{const s=document.createElement('span');s.className=cls;s.innerHTML='<svg viewBox="0 0 120 110" aria-hidden="true"><rect x="18" y="48" width="84" height="56" rx="8" fill="#d81f36"/><rect x="10" y="34" width="100" height="22" rx="7" fill="#f0364c"/><rect x="50" y="34" width="20" height="70" fill="#ffcf4a"/><path d="M60 34C44 6 20 8 24 24c3 10 22 10 36 10zM60 34c16-28 40-26 36-10-3 10-22 10-36 10z" fill="#ffcf4a" stroke="#e7a51d" stroke-width="3"/><circle cx="60" cy="31" r="8" fill="#e7a51d"/></svg>';return s};
const day=d=>String(d).slice(8,10)+'.'+String(d).slice(5,7);
const ov=mk('div');ov.id='popOv';document.body.append(ov);let done=0,asked=false,homeSince=0;
const hide=()=>{ov.classList.remove('on');ov.textContent=''};
function show(p){const t=T(),card=mk('div','popCard'),x=mk('button','popX','✕'),body=mk('div','popBody');x.type='button';x.setAttribute('aria-label',t.close);x.addEventListener('click',hide);
body.append(mk('h2',null,p.title));if(p.big)body.append(mk('strong',null,p.big));if(p.detail)body.append(mk('p',null,p.detail));body.append(mk('small',null,t.from.replace('{a}',day(p.starts)).replace('{b}',day(p.until))));
if(p.code){const c=mk('button','popCode');c.type='button';c.append(mk('b',null,p.code),mk('span',null,t.copy));c.addEventListener('click',()=>{navigator.clipboard&&navigator.clipboard.writeText(p.code).then(()=>c.lastChild.textContent=t.copied,()=>{})});body.append(c)}
const go=mk('button','popGo',t.cta);go.type='button';go.addEventListener('click',()=>{hide();const b=mk('button');b.dataset.act='go';b.dataset.arg='premium';document.body.append(b);b.click();b.remove()});body.append(go);
card.append(x,gift('popGift top'),body,gift('popGift bottom'));ov.textContent='';ov.append(card);ov.classList.add('on')}
async function tick(){const c=window.pqChat&&window.pqChat.ctx(),home=document.querySelector('#v-home.on');
if(!c||!c.sb||!c.uid||!c.free||c.role!=='owner'){homeSince=0;hide();return}
if(!home||document.querySelector('#adSplash')){homeSince=0;return}if(!homeSince)homeSince=Date.now();
/* on laisse la formule se charger, et on ne recouvre pas une autre fenêtre */
if(done===c.uid||asked||Date.now()-homeSince<5000||document.querySelector('.ov.on,#langOv.on,#gate.on'))return;
asked=true;try{const r=await c.sb.from('popups').select('id,title,big,detail,code,starts,until').order('id',{ascending:false}).limit(1);if(r.error)return;
done=c.uid;const p=r.data&&r.data[0];if(!p)return;const key='pq-pop-'+p.id,today=new Date().toDateString();
try{if(localStorage.getItem(key)===today)return}catch(e){}
if(!document.querySelector('#v-home.on'))return;show(p);try{localStorage.setItem(key,today)}catch(e){}}finally{asked=false}}
setInterval(()=>{tick().catch(()=>{})},1500);
})();

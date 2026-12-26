/* Bannière publicitaire : affichée seulement aux comptes Gratuit, sur l'accueil. */
(()=>{const home=document.querySelector('#v-home');if(!home)return;
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const card=el('a','card');card.id='pubCard';card.hidden=true;card.target='_blank';card.rel='noopener sponsored';
home.append(card);
let ads=[],loaded=0,i=0;const start=Date.now();
async function tick(){const c=window.pqChat&&window.pqChat.ctx();
 // on attend que la formule soit chargée avant d'afficher quoi que ce soit
 if(!c||!c.sb||!c.uid||!c.free||Date.now()-start<6000){card.hidden=true;return}
 if(Date.now()-loaded>600000){loaded=Date.now();const r=await c.sb.from('ads').select('id,title,body,link').order('id');ads=r.data||[]}
 if(!ads.length){card.hidden=true;return}
 const a=ads[i++%ads.length];if(!/^https:\/\//.test(a.link))return;
 card.href=a.link;card.onclick=()=>{c.sb.rpc('ad_click',{a:a.id}).then(()=>{},()=>{})};
 card.textContent='';card.append(el('small',null,'Publicité'),el('b',null,a.title));if(a.body)card.append(el('span',null,a.body));card.hidden=false}
setInterval(()=>{tick().catch(()=>{})},8000);setTimeout(()=>{tick().catch(()=>{})},6500);
})();

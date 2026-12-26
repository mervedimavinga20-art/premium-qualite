/* Parrainage : lien d'invitation, gains et numéro M-Pesa (réservé au propriétaire). */
(()=>{const q=s=>document.querySelector(s),menu=q('#sMenu');
// mémorise le code du lien d'invitation jusqu'à la création du compte
try{const c=new URLSearchParams(location.search).get('ref');if(c&&/^[A-Za-z0-9]{4,12}$/.test(c))localStorage.setItem('pq-ref',c)}catch(e){}
if(!menu)return;
const L={fr:{row:'Parrainage : gagne 15 %',h:'Invite et gagne',i:'Gagne 15 % sur chaque invité qui s’abonne, et un bonus au 10ᵉ : 10 abonnés Pro = {t}.',n:'Payé par M-Pesa, sur le premier paiement de chaque invité.',k:'Bonus : {k} / 10 abonnés',inv:'Invités',pay:'Abonnés',due:'À recevoir',paid:'Déjà reçu',phone:'Ton numéro M-Pesa',save:'Enregistrer',copy:'Copier le lien',share:'Partager sur WhatsApp',close:'Fermer',ok:'Enregistré',bad:'Numéro invalide',copied:'Lien copié',err:'Parrainage indisponible pour le moment',msg:'Je gère ma boutique avec Kin Brute : ventes, stock et crédits. Essaie gratuitement : '},
en:{row:'Referrals: earn 15%',h:'Invite and earn',i:'Earn 15% on each invite who subscribes, plus a bonus at the 10th: 10 Pro subscribers = {t}.',n:'Paid by M-Pesa, on each invite’s first payment.',k:'Bonus: {k} / 10 subscribers',inv:'Invited',pay:'Subscribed',due:'To receive',paid:'Already paid',phone:'Your M-Pesa number',save:'Save',copy:'Copy link',share:'Share on WhatsApp',close:'Close',ok:'Saved',bad:'Invalid number',copied:'Link copied',err:'Referrals unavailable right now',msg:'I run my shop with Kin Brute: sales, stock and credit. Try it free: '},
es:{row:'Recomienda y gana 15 %',h:'Invita y gana',i:'Gana 15 % por cada invitado que se suscribe y un bono al 10.º: 10 suscriptores Pro = {t}.',n:'Pago por M-Pesa, sobre el primer pago de cada invitado.',k:'Bono: {k} / 10 suscriptores',inv:'Invitados',pay:'Suscritos',due:'Por recibir',paid:'Ya pagado',phone:'Tu número M-Pesa',save:'Guardar',copy:'Copiar enlace',share:'Compartir en WhatsApp',close:'Cerrar',ok:'Guardado',bad:'Número no válido',copied:'Enlace copiado',err:'No disponible por ahora',msg:'Gestiono mi tienda con Kin Brute. Pruébalo gratis: '},
pt:{row:'Indica e ganha 15 %',h:'Convida e ganha',i:'Ganha 15 % por cada convidado que subscreve e um bónus ao 10.º: 10 subscritores Pro = {t}.',n:'Pago por M-Pesa, sobre o primeiro pagamento de cada convidado.',k:'Bónus: {k} / 10 subscritores',inv:'Convidados',pay:'Subscritos',due:'A receber',paid:'Já pago',phone:'O teu número M-Pesa',save:'Guardar',copy:'Copiar ligação',share:'Partilhar no WhatsApp',close:'Fechar',ok:'Guardado',bad:'Número inválido',copied:'Ligação copiada',err:'Indisponível de momento',msg:'Giro a minha loja com o Kin Brute. Experimenta grátis: '}};
const T=()=>L[(window.pqLang&&window.pqLang())||'fr']||L.fr,C=()=>window.pqChat&&window.pqChat.ctx(),say=m=>window.pqChat.toast(m);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const row=el('button','row');row.type='button';row.id='sRef';row.hidden=true;row.innerHTML='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7C10 3 6 3 7 6c.5 1 2.5 1 5 1zm0 0c2-4 6-4 5-1-.5 1-2.5 1-5 1z"/></svg><span></span><i>›</i>';menu.append(row);
const ov=el('div','ov');ov.id='refOv';const box=el('div','box');ov.append(box);document.body.append(ov);
async function open(){const c=C();if(!c)return;const r=await c.sb.rpc('my_referral');if(r.error){say(T().err);return}
 const d=r.data,l=T(),link=location.origin+location.pathname.replace(/[^/]*$/,'')+'?ref='+d.code,fc=n=>Math.round(Number(n)||0).toLocaleString('fr-FR')+' FC';
 // exemple chiffré : 15 % du prix Pro 1 mois actuel (réglable dans l’admin)
 const cf=await c.sb.from('app_config').select('value').eq('key','price_pro_1').maybeSingle(),u=Math.round((Number(cf.data&&cf.data.value)||20000)*0.15);
 box.textContent='';box.append(el('h2',null,l.h),el('p',null,l.i.replace('{t}',fc(u*10+Math.round(u*10/3)))),el('small',null,l.n));
 const g=el('div','ref-g');[[l.inv,d.invited],[l.pay,d.paying],[l.due,fc(d.due)],[l.paid,fc(d.paid)]].forEach(([k,v])=>{const x=el('div');x.append(el('small',null,k),el('b',null,String(v)));g.append(x)});
 const lk=el('input');lk.readOnly=true;lk.value=link;
 const ph=el('input');ph.inputMode='tel';ph.value=d.phone||'';ph.setAttribute('aria-label',l.phone);
 const btn=(t,cls,f)=>{const b=el('button','btn sm '+cls,t);b.type='button';b.onclick=f;return b};
 const a=el('div','btns');a.append(btn(l.copy,'g2',async()=>{try{await navigator.clipboard.writeText(link);say(l.copied)}catch(e){lk.select()}}),btn(l.share,'',()=>window.open('https://wa.me/?text='+encodeURIComponent(l.msg+link),'_blank')));
 const b=el('div','btns');b.append(btn(l.close,'g2',()=>ov.classList.remove('on')),btn(l.save,'',async()=>{const x=await c.sb.rpc('set_ref_phone',{p:ph.value});say(x.error||x.data!=='ok'?l.bad:l.ok)}));
 const k=(Number(d.paying)||0)%10,bar=el('progress');bar.max=10;bar.value=k;bar.style.cssText='width:100%;accent-color:var(--g)';
 box.append(g,el('b',null,l.k.replace('{k}',k)),bar,lk,a,el('label',null,l.phone),ph,b);ov.classList.add('on')}
row.addEventListener('click',open);
let tried=false;
async function tick(){const c=C(),cl=document.body.classList,owner=!!(c&&c.shop&&c.uid)&&!cl.contains('role-seller')&&!cl.contains('role-manager');
 row.hidden=!owner;const sp=row.querySelector('span');if(sp.textContent!==T().row)sp.textContent=T().row;
 if(owner&&!tried){let code='';try{code=localStorage.getItem('pq-ref')||''}catch(e){}
  if(code){tried=true;const r=await c.sb.rpc('set_referrer',{c:code});if(!r.error)try{localStorage.removeItem('pq-ref')}catch(e){}}}}
setInterval(tick,1500);
})();

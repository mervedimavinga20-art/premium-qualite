/* Menu des réglages : présentation uniquement, champs et boutons d'origine inchangés. */
(()=>{const q=s=>document.querySelector(s),v=q('#v-settings');if(!v)return;
const card=s=>{const e=v.querySelector(s);return e&&e.closest('#v-settings>.card')};
const SEC=[['acc','#accCard'],['team','#accCard'],['cat','#accCard'],['mk','#accCard'],['shop','#sBname'],['money','#sMonnaie'],['lang','#sLang'],['sec','#sPin'],['backup','[data-act=exportData]'],['app','[data-act=demo]']];
const TEAM={FR:'Équipe',EN:'Team',ES:'Equipo',PT:'Equipa'},BACK={FR:'Retour',EN:'Back',ES:'Volver',PT:'Voltar'};
// icônes en traits, comme la barre du bas
const ICO={acc:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
team:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.9 3.1-6 7-6s7 2.1 7 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.4c2.5.7 4 2.6 4 5.6"/>',
cat:'<path d="M5 8h14l-1 13H6z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>',
shop:'<path d="M4 10v10h16V10"/><path d="M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M10 20v-5h4v5"/>',
money:'<rect x="2" y="6" width="20" height="12" rx="3"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>',
lang:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>',
sec:'<rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2"/>',
backup:'<path d="M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.5A3.8 3.8 0 0 1 17 18z"/><path d="M12 15v-5M9.5 12.5L12 10l2.5 2.5"/>',
app:'<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>'};
ICO.mk='<circle cx="8" cy="8" r="3.5"/><path d="M2 20c0-3.9 2.7-6 6-6s6 2.1 6 6"/><path d="M14 4h8v8h-4l-4 3z"/>';
const menu=document.createElement('div');menu.id='sMenu';
menu.innerHTML='<div class="prof"><img alt=""><div><b></b><small></small></div></div>'+SEC.map((s,i)=>'<button class="row" type="button" data-s="'+s[0]+'" style="animation-delay:'+i*.04+'s"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">'+ICO[s[0]]+'</svg><span></span><i>›</i></button>').join('');
const back=document.createElement('button');back.id='sBack';back.type='button';back.hidden=true;
q('#v-settings>h1').after(back,menu);
const ACC={FR:'Compte',EN:'Account',ES:'Cuenta',PT:'Conta'};
const txt=(e,t)=>{if(e&&e.textContent!==t)e.textContent=t};
const title=(id,sel,L)=>id==='acc'?ACC[L]||ACC.FR:id==='team'?TEAM[L]||TEAM.FR:id==='cat'?(q('#catCard h2')||{}).textContent:id==='mk'?'Espace client':(card(sel)&&card(sel).querySelector('h2')||{}).textContent;
let cur='';
function draw(){if(!v.classList.contains('on')&&cur)open('');const L=(q('#bLang')||{}).textContent,c=document.body.classList,seller=c.contains('role-seller'),staff=seller||c.contains('role-manager'),inn=q('#accIn').style.display!=='none';
SEC.forEach(([id,sel])=>{const b=menu.querySelector('[data-s='+id+']');let show=true;
 if(seller)show=['acc','lang','sec'].includes(id);else if(staff)show=!['shop','money','cat','mk','backup','app'].includes(id);
 if(id==='team')show=!seller&&inn&&(q('#ownTeam').style.display!=='none'||!!q('#team').textContent);
 if(id==='cat')show=show&&inn;
 if(id==='mk')show=show&&inn&&!!(q('#mkBox')||{}).textContent;
 b.hidden=!show;txt(b.querySelector('span'),title(id,sel,L)||'')});
txt(menu.querySelector('.prof b'),(q('#hName')||{}).textContent||'Kin Brute');txt(menu.querySelector('.prof small'),q('#accSt').textContent);
const logo=q('header img'),p=menu.querySelector('.prof img'),src=logo&&logo.getAttribute('src')||'icons/set-shop.png';if(p.getAttribute('src')!==src)p.src=src;
txt(back,'‹ '+(BACK[L]||BACK.FR));
if(cur&&menu.querySelector('[data-s='+cur+']').hidden)open('')}
function open(id){cur=id;document.body.classList.toggle('set-sub',!!id);back.hidden=!id;v.querySelectorAll(':scope>.card').forEach(e=>e.classList.remove('s-on'));
if(id){v.dataset.sec=id;card(SEC.find(s=>s[0]===id)[1]).classList.add('s-on')}else delete v.dataset.sec;scrollTo(0,0)}
menu.addEventListener('click',e=>{const b=e.target.closest('.row');if(b)open(b.dataset.s)});
back.addEventListener('click',()=>open(''));
document.addEventListener('click',e=>{if(e.target.closest('#tabs [data-arg=settings]'))open('')});
new MutationObserver(draw).observe(v,{attributes:true,attributeFilter:['class']});
setInterval(draw,500);draw();
})();

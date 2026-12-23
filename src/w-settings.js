/* Menu des réglages : présentation uniquement, champs et boutons d'origine inchangés. */
(()=>{const q=s=>document.querySelector(s),v=q('#v-settings');if(!v)return;
const card=s=>{const e=v.querySelector(s);return e&&e.closest('#v-settings>.card')};
const SEC=[['acc','#accCard'],['team','#accCard'],['cat','#accCard'],['shop','#sBname'],['money','#sMonnaie'],['lang','#sLang'],['sec','#sPin','lock'],['backup','[data-act=exportData]'],['app','[data-act=demo]']];
const TEAM={FR:'Équipe',EN:'Team',ES:'Equipo',PT:'Equipa'},BACK={FR:'Retour',EN:'Back',ES:'Volver',PT:'Voltar'};
const menu=document.createElement('div');menu.id='sMenu';
menu.innerHTML='<div class="prof"><img alt=""><div><b></b><small></small></div></div>'+SEC.map((s,i)=>'<button class="row" type="button" data-s="'+s[0]+'" style="animation-delay:'+i*.04+'s"><img alt="" src="icons/'+(s[2]||'set-'+s[0])+'.png"><span></span><i>›</i></button>').join('');
const back=document.createElement('button');back.id='sBack';back.type='button';back.hidden=true;
q('#v-settings>h1').after(back,menu);
const ACC={FR:'Compte',EN:'Account',ES:'Cuenta',PT:'Conta'};
const txt=(e,t)=>{if(e&&e.textContent!==t)e.textContent=t};
const title=(id,sel,L)=>id==='acc'?ACC[L]||ACC.FR:id==='team'?TEAM[L]||TEAM.FR:id==='cat'?(q('#catCard h2')||{}).textContent:(card(sel)&&card(sel).querySelector('h2')||{}).textContent;
let cur='';
function draw(){if(!v.classList.contains('on')&&cur)open('');const L=(q('#bLang')||{}).textContent,c=document.body.classList,seller=c.contains('role-seller'),staff=seller||c.contains('role-manager'),inn=q('#accIn').style.display!=='none';
SEC.forEach(([id,sel])=>{const b=menu.querySelector('[data-s='+id+']');let show=true;
 if(seller)show=['acc','lang','sec'].includes(id);else if(staff)show=!['shop','money','cat','backup','app'].includes(id);
 if(id==='team')show=!seller&&inn&&(q('#ownTeam').style.display!=='none'||!!q('#team').textContent);
 if(id==='cat')show=show&&inn;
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

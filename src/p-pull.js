/* Tirer vers le bas pour actualiser (dessins originaux en SVG) */
(()=>{
const main=document.querySelector('main');if(!main||!('ontouchstart' in window))return;
const ARM=78,MAX=130,HOLD=108,PAUSE=900;
const arm='<path d="M29 -20h30l-2 66c0 4-1 7-2 9H33c-2-3-3-6-3-10z" fill="url(#pg)"/><rect x="29" y="50" width="30" height="13" rx="6" fill="#e9e6ff"/>';
const F='fill="url(#pg)" stroke="#3a2dbd" stroke-width="1.2" stroke-linejoin="round"',L='fill="none" stroke="#3a2dbd" stroke-width="1.2" stroke-linecap="round"';
const openH='<path d="M32 58C31 70 26 76 19 85C13 93 6 102 10 108C15 113 21 104 25 99L23 126C23 136 34 136 35 127L35 138C36 147 46 147 46 138L47 135C48 143 57 143 57 134L58 126C60 134 68 132 67 123C67 106 68 90 63 80C59 72 56 68 56 58Z" '+F+'/><path d="M35 108V128M46 108L46.5 136M57 107L57.5 127" '+L+'/>';
const fist='<path d="M32 58C30 68 20 77 19 91C19 100 22 105 26 107C26 118 38 120 40 112C41 121 52 121 54 112C56 118 65 116 64 107C71 101 71 89 66 81C61 73 56 68 56 58Z" '+F+'/><path d="M40 98V112M53.5 98V112" '+L+'/><path d="M21 84C23 95 35 101 47 98C55 95 54 86 46 87C38 89 31 85 30 79Z" '+F+'/>';
const hand='<svg class="hand" viewBox="0 0 88 150"><defs><linearGradient id="pg" gradientUnits="userSpaceOnUse" x1="10" x2="72" y1="0" y2="0"><stop offset="0" stop-color="#4a3fe0"/><stop offset=".48" stop-color="#a593ff"/><stop offset="1" stop-color="#5236cc"/></linearGradient></defs><g class="in">'+arm+'<g class="open">'+openH+'</g><g class="fist">'+fist+'</g></g></svg>';
/* plis du « tissu » : ils partent tous du poing */
function folds(w){const cx=w/2,cy=HOLD-6;let p='';
 [[-.02,.30],[.0,.72],[.08,1],[.22,1],[.36,.98],[.64,.98],[.78,1],[.92,1],[1,.72],[1.02,.30],[.14,.10],[.86,.10]].forEach(([u,v],i)=>{const x=u*w,y=v*165,d=i%2?20:12,mx=(cx+x)/2,my=(cy+y)/2+(x<cx?9:-9)*(i%3?1:-1);
  p+='<path d="M'+cx+' '+cy+'Q'+mx+' '+my+' '+x+' '+y+'L'+(x+d*2)+' '+(y+d/2)+'Q'+(mx+d)+' '+(my+3)+' '+cx+' '+cy+'z" fill="url(#pf)"/><path d="M'+cx+' '+cy+'Q'+(mx-3)+' '+(my-3)+' '+(x-d/2)+' '+(y-2)+'" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="2"/>'});
 return '<svg class="folds" viewBox="0 0 '+w+' 170" preserveAspectRatio="none" style="transform-origin:50% '+cy+'px"><defs><radialGradient id="pf" gradientUnits="userSpaceOnUse" cx="'+cx+'" cy="'+cy+'" r="'+Math.max(w*.66,170)+'"><stop offset="0" stop-color="#2b2466" stop-opacity=".3"/><stop offset=".55" stop-color="#2b2466" stop-opacity=".11"/><stop offset="1" stop-color="#2b2466" stop-opacity="0"/></radialGradient></defs>'+p+'</svg>'}
let box,hd,fd,x0=0,y0=0,h=0,track=false,pulling=false,busy=false;
function build(){if(!box){box=document.createElement('div');box.id='pull';box.setAttribute('aria-hidden','true');document.body.append(box)}
 box.className='on';box.innerHTML=folds(Math.round(innerWidth))+hand;hd=box.querySelector('.hand');fd=box.querySelector('.folds')}
/* la main descend avec le doigt : le bout des doigts reste juste au bord de la page */
function draw(v){h=v;main.style.marginTop=v+'px';hd.style.transform='translateY('+(v-138)+'px)';box.classList.toggle('armed',v>=ARM)}
function reset(){box.className='';box.innerHTML='';main.style.marginTop='';main.classList.remove('pull-back');h=0;pulling=busy=false}
function back(){box.classList.remove('grab');box.classList.add('back');main.classList.add('pull-back');void main.offsetWidth;main.style.marginTop='0px';hd.style.transform='translateY(-160px)';setTimeout(reset,460)}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function refresh(){busy=true;box.classList.add('go','grab','ease');main.classList.add('pull-back');draw(HOLD);
 setTimeout(()=>{box.classList.remove('ease');main.classList.remove('pull-back')},430);
 navigator.vibrate&&navigator.vibrate(12);
 let r='err';try{[r]=await Promise.all([window.pqRefresh?Promise.race([window.pqRefresh(),wait(12000).then(()=>'slow')]):'local',wait(PAUSE)])}catch(e){}
 back();const m={ok:'Données actualisées ✓',local:'Affichage actualisé ✓',off:'Pas de connexion internet. Vos données restent sur le téléphone.',slow:'Connexion lente : l’actualisation continue.',err:'Actualisation impossible. Réessayez.'}[r];
 const en={ok:'Data refreshed ✓',local:'Screen refreshed ✓',off:'No internet connection. Your data stays on the phone.',slow:'Slow connection: still refreshing.',err:'Refresh failed. Try again.'}[r];
 window.pqChat&&window.pqChat.toast(window.pqLang&&window.pqLang()==='en'?en:m)}
/* pas d'actualisation dans le chat, les fenêtres ouvertes, les champs, ou une liste déjà défilée */
function allowed(t){if(busy||window.scrollY>0||document.body.classList.contains('booting'))return false;
 if(document.querySelector('.ov.on,#langOv.on,#gate.on,#popOv.on,#adSplash,#splash,#v-chat.on'))return false;
 for(let e=t;e&&e!==document.body;e=e.parentElement){if((e===document.activeElement&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName))||/^(HEADER|NAV)$/.test(e.tagName)||e.scrollTop>0||e.id==='dlg'||e.id==='lock'||e.id==='pwPager')return false}
 return true}
addEventListener('touchstart',e=>{pulling=false;track=e.touches.length===1&&allowed(e.target);if(track){x0=e.touches[0].clientX;y0=e.touches[0].clientY}},{passive:true});
addEventListener('touchmove',e=>{if(!track||busy)return;const dx=e.touches[0].clientX-x0,dy=e.touches[0].clientY-y0;
 if(!pulling){if(Math.abs(dx)<8&&Math.abs(dy)<8)return;if(dy<=0||Math.abs(dx)*1.3>dy||window.scrollY>0||e.touches.length>1){track=false;return}pulling=true;build()}
 if(e.cancelable)e.preventDefault();draw(Math.min(MAX,Math.max(0,dy-8)*.5))},{passive:false});
const end=cancel=>{track=false;if(!pulling||busy)return;pulling=false;if(!cancel&&h>=ARM)refresh();else{busy=true;back()}};
addEventListener('touchend',()=>end(false));addEventListener('touchcancel',()=>end(true));
})();

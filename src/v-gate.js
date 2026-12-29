/* Écran de connexion obligatoire. Réutilise le formulaire et la connexion Supabase existants.
   Protection des données : assurée par les règles de la base, pas par cet écran. */
(()=>{const q=s=>document.querySelector(s),out=q('#accOut');if(!out)return;
/* en-tête à vagues : la même forme, décalée couche par couche */
const layer=(d,i)=>'<path class="l'+i+'" d="M-30-20H430V'+(120+d)+'C320 '+(182+d)+' 215 '+(138+d)+' 120 '+(108+d)+'C70 '+(93+d)+' 25 '+(92+d)+'-30 '+(104+d)+'Z"/>';
const g=document.createElement('div');g.id='gate';
g.innerHTML='<div class="gh"><svg class="gw" viewBox="0 0 400 260" preserveAspectRatio="none"><defs><linearGradient id="gwg"><stop offset="0" stop-color="#6fb0ff"/><stop offset="1" stop-color="#d678ee"/></linearGradient></defs>'+[0,-24,-48,-74].map((d,i)=>layer(d,i)).join('')+'</svg>'+
'<div class="gbrand"><img src="icon-192.png" alt="">Kin Brute</div><button type="button" id="gBack" hidden></button><button id="gLang" type="button"></button><h1></h1><p></p></div>'+
'<form id="gF"><label for="gMail"></label><input id="gMail" type="email" autocomplete="username" inputmode="email" required><label for="gPass"></label><input id="gPass" type="password" autocomplete="current-password" minlength="6" required>'+
'<div id="gConf" hidden><label for="gPass2"></label><input id="gPass2" type="password" autocomplete="new-password" minlength="6"><label class="gok"><input type="checkbox" id="gOk"><span></span></label><a class="glg" href="legal.html#conditions" target="_blank" rel="noopener"></a></div><button class="link" id="gForgot" type="button"></button><button class="btn" id="gIn" type="submit"></button><div class="gsw"><span></span><button class="link" id="gUp" type="button"></button></div><a class="gmk" href="marche.html" id="gClient">🛍️ Je suis client</a></form>'+
'<form id="gShopF" hidden><label for="gShop"></label><input id="gShop" maxlength="60" required><button class="btn" id="gMake" type="submit"></button><p class="mu" id="gHint"></p><button class="link" id="gSkip" type="button"></button></form>';
document.body.append(g);
/* textes repris de l'application : suivent la langue choisie */
/* titres des deux écrans : titre, sous-titre, retour, confirmation, erreur, bascule */
const W={FR:{in:['Bon retour','Reprenez là où vous vous êtes arrêté'],up:['Créez quelque chose de nouveau','Votre boutique, dans votre poche'],back:'← Retour',conf:'Confirmer le mot de passe',diff:'Les deux mots de passe sont différents',no:'Nouveau ici ?',yes:'Déjà un compte ?'},
EN:{in:['Welcome back','Pick up right where you left off'],up:['Create something new','Your shop, in your pocket'],back:'← Back',conf:'Confirm password',diff:'The two passwords do not match',no:'New here?',yes:'Already have an account?'},
ES:{in:['Bienvenido de nuevo','Continúa donde lo dejaste'],up:['Crea algo nuevo','Tu tienda, en tu bolsillo'],back:'← Volver',conf:'Confirmar contraseña',diff:'Las contraseñas no coinciden',no:'¿Nuevo aquí?',yes:'¿Ya tienes cuenta?'},
PT:{in:['Bem-vindo de volta','Continue de onde parou'],up:['Crie algo novo','A sua loja, no seu bolso'],back:'← Voltar',conf:'Confirmar palavra-passe',diff:'As palavras-passe são diferentes',no:'Novo aqui?',yes:'Já tem conta?'}};
const OK={FR:['J’ai 18 ans (ou l’accord de mes parents) et j’accepte les conditions et la politique de confidentialité.','Lire les conditions'],EN:['I am 18 (or have my parents’ consent) and I accept the terms and the privacy policy.','Read the terms (in French)'],ES:['Tengo 18 años (o permiso de mis padres) y acepto las condiciones y la política de privacidad.','Leer las condiciones (en francés)'],PT:['Tenho 18 anos (ou autorização dos meus pais) e aceito as condições e a política de privacidade.','Ler as condições (em francês)']};
let up=false,step2=false;
const word=()=>W[(q('#bLang')||{}).textContent]||W.FR;
const paint=()=>{const w=word(),h=step2?[(q('#bCreate')||{}).textContent,'']:w[up?'up':'in'];g.querySelector('h1').textContent=h[0];g.querySelector('.gh p').textContent=h[1]};
const mode=v=>{up=v;g.classList.toggle('up',up&&!step2);q('#gBack').hidden=!up||step2;q('#gConf').hidden=!up;q('#gPass2').required=up;q('#gOk').required=up;q('#gOk').checked=false;q('#gForgot').hidden=up;q('#gPass2').value='';q('#gPass').autocomplete=up?'new-password':'current-password';labels();
 /* relance l'animation des vagues */ const x=g.querySelector('.gh');x.classList.remove('go');void x.offsetWidth;x.classList.add('go')};
const labels=()=>{const t=s=>{const e=q(s);return e?e.textContent:''};const L=g.querySelectorAll('label'),w=word();L[0].textContent=t('#accOut label[data-i=email]');L[1].textContent=t('#accOut label[data-i=pass]');
const inT=t('#accOut [data-act=cLogin]'),upT=t('#accOut [data-act=cSignup]');q('#gIn').textContent=up?upT:inT;q('#gUp').textContent=up?inT:upT;q('.gsw span').textContent=up?w.yes:w.no;q('#gBack').textContent=w.back;q('label[for=gPass2]').textContent=w.conf;const k=OK[t('#bLang')]||OK.FR;q('.gok span').textContent=k[0];q('.glg').textContent=k[1];paint();q('#gForgot').textContent=t('#accOut [data-act=cForgot]');q('#gLang').textContent=t('#bLang');
const x=TX[t('#bLang')]||TX.FR;q('label[for=gShop]').textContent=t('#v-settings label[data-i=shopName]');q('#gMake').textContent=make.textContent;q('#gSkip').textContent=x[0];q('#gHint').textContent=x[1]};
const known=()=>{try{return !!JSON.parse(localStorage.getItem('pq-cloud')||'{}').email}catch(e){return false}};
/* connecté, ou déjà connecté sur cet appareil (utilisable hors ligne) */
const check=()=>{const was=step2;step2=noShop();if(was!==step2)mode(false);const open=(known()||out.style.display==='none')&&!step2;document.body.classList.toggle('gated',!open);q('#gF').hidden=step2;if(open&&up)mode(false);q('#gShopF').hidden=!step2;if(open)q('#gPass').value=''};
const send=act=>{q('#aMail').value=q('#gMail').value.trim();q('#aPass').value=q('#gPass').value;q('#accOut [data-act='+act+']').click()};
/* étape 2 : compte sans boutique */
const TX={FR:['Je suis employé (ou plus tard)','Employé ? Demande au patron d’ajouter ton email, puis rouvre l’application.'],EN:['I am staff (or later)','Staff? Ask the owner to add your email, then reopen the app.'],ES:['Soy empleado (o más tarde)','¿Empleado? Pide al dueño que añada tu correo y vuelve a abrir la app.'],PT:['Sou funcionário (ou mais tarde)','Funcionário? Peça ao dono para adicionar o seu email e reabra a app.']};
const make=q('#bCreate'),SK='pq-gate-skip';
const skipped=()=>{try{return localStorage.getItem(SK)===JSON.parse(localStorage.getItem('pq-cloud')||'{}').email}catch(e){return false}};
const noShop=()=>out.style.display==='none'&&make.style.display!=='none'&&!skipped();
q('#gSkip').addEventListener('click',()=>{try{localStorage.setItem(SK,JSON.parse(localStorage.getItem('pq-cloud')).email)}catch(e){}check()});
q('#gShopF').addEventListener('submit',e=>{e.preventDefault();const n=q('#gShop').value.trim();if(!n||q('#gMake').disabled)return;const f=q('#sBname');f.value=n;f.dispatchEvent(new Event('input'));q('#gMake').disabled=true;setTimeout(()=>q('#gMake').disabled=false,6000);make.click()});
q('#gF').addEventListener('submit',e=>{e.preventDefault();if(up&&q('#gPass').value!==q('#gPass2').value){window.pqChat.toast(word().diff);return}send(up?'cSignup':'cLogin')});
q('#gUp').addEventListener('click',()=>mode(!up));q('#gBack').addEventListener('click',()=>mode(false));q('#gForgot').addEventListener('click',()=>send('cForgot'));q('#gLang').addEventListener('click',()=>q('#bLang').click());
new MutationObserver(check).observe(out,{attributes:true,attributeFilter:['style']});
new MutationObserver(labels).observe(q('#bLang').parentNode,{subtree:true,childList:true,characterData:true});
new MutationObserver(labels).observe(out,{subtree:true,childList:true,characterData:true});
labels();check();setInterval(check,1000);
g.querySelector('.gh').classList.add('go');
/* premier lancement : commerçant ou client ? */
const role=v=>{try{v===undefined||localStorage.setItem('kb-role',v);return localStorage.getItem('kb-role')}catch(e){return v||'shop'}};
q('#gClient').addEventListener('click',()=>role('client'));
if(!role()&&!known()){const r=document.createElement('div');r.id='roleOv';r.innerHTML='<img src="icon-192.png" alt=""><h1>Bienvenue sur Kin Brute</h1><p>Qui êtes-vous ?</p>'+
'<button type="button" data-r="client"><em>🛍️</em><span><b>Je suis client</b><small>Voir les boutiques, discuter et commander. Sans compte.</small></span></button>'+
'<button type="button" data-r="shop"><em>🏪</em><span><b>Je suis commerçant</b><small>Gérer ma boutique, mes ventes et mes clients.</small></span></button>';
document.body.append(r);r.addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(!b)return;role(b.dataset.r);if(b.dataset.r==='client')location.href='marche.html';else r.remove()})}
})();

/* Écran de connexion obligatoire. Réutilise le formulaire et la connexion Supabase existants.
   Protection des données : assurée par les règles de la base, pas par cet écran. */
(()=>{const q=s=>document.querySelector(s),out=q('#accOut');if(!out)return;
const wave=(d)=>'<svg viewBox="0 0 800 60" preserveAspectRatio="none"><path d="'+d+'"/></svg>';
const top='M0 0H800V30Q700 60 600 30T400 30T200 30T0 30Z';
const g=document.createElement('div');g.id='gate';
g.innerHTML='<button class="ib" id="gLang" type="button"></button><div class="hello">'+wave(top)+wave(top)+wave('M0 30Q100 0 200 30T400 30T600 30T800 30V60H0Z')+'<img src="icons/lock.png" alt=""><span style="position:relative">Kin Brute</span></div>'+
'<form><label for="gMail"></label><input id="gMail" type="email" autocomplete="username" inputmode="email" required><label for="gPass"></label><input id="gPass" type="password" autocomplete="current-password" minlength="6">'+
'<button class="btn" id="gIn" type="submit"></button><button class="btn g2" id="gUp" type="button"></button><button class="link" id="gForgot" type="button"></button></form>';
document.body.append(g);
/* textes repris de l'application : suivent la langue choisie */
const labels=()=>{const t=s=>{const e=q(s);return e?e.textContent:''};const L=g.querySelectorAll('label');L[0].textContent=t('#accOut label[data-i=email]');L[1].textContent=t('#accOut label[data-i=pass]');
q('#gIn').textContent=t('#accOut [data-act=cLogin]');q('#gUp').textContent=t('#accOut [data-act=cSignup]');q('#gForgot').textContent=t('#accOut [data-act=cForgot]');q('#gLang').textContent=t('#bLang')};
const known=()=>{try{return !!JSON.parse(localStorage.getItem('pq-cloud')||'{}').email}catch(e){return false}};
/* connecté, ou déjà connecté sur cet appareil (utilisable hors ligne) */
const check=()=>{const open=known()||out.style.display==='none';document.body.classList.toggle('gated',!open);if(open)q('#gPass').value=''};
const send=act=>{q('#aMail').value=q('#gMail').value.trim();q('#aPass').value=q('#gPass').value;q('#accOut [data-act='+act+']').click()};
g.querySelector('form').addEventListener('submit',e=>{e.preventDefault();send('cLogin')});
q('#gUp').addEventListener('click',()=>send('cSignup'));q('#gForgot').addEventListener('click',()=>send('cForgot'));q('#gLang').addEventListener('click',()=>q('#bLang').click());
new MutationObserver(check).observe(out,{attributes:true,attributeFilter:['style']});
new MutationObserver(labels).observe(q('#bLang').parentNode,{subtree:true,childList:true,characterData:true});
new MutationObserver(labels).observe(out,{subtree:true,childList:true,characterData:true});
labels();check();setInterval(check,1000);
})();

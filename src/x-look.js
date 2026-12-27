/* Chat plein écran : flèche retour, champ arrondi, emojis, dates « Aujourd'hui » */
(()=>{const q=s=>document.querySelector(s),view=q('#v-chat'),list=q('#chatList'),input=q('#chatIn'),bar=q('#chBar'),head=q('#chHead');if(!view||!list||!input||!bar||!head)return;
const mk=(tag,id)=>{const e=document.createElement(tag);if(id)e.id=id;return e};
const W={fr:['Aujourd’hui','Hier','Retour','Emojis','Message'],en:['Today','Yesterday','Back','Emojis','Message'],es:['Hoy','Ayer','Volver','Emojis','Mensaje'],pt:['Hoje','Ontem','Voltar','Emojis','Mensagem']};
const lang=()=>(window.pqLang&&window.pqLang())||'fr',T=()=>W[lang()]||W.fr;
const SVG=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const back=mk('button','chBack');back.type='button';back.innerHTML=SVG('<path d="M15 5l-7 7 7 7"/>');head.prepend(back);
back.addEventListener('click',()=>{const b=mk('button');b.dataset.act='back';document.body.append(b);b.click();b.remove()});
/* champ : emoji, texte, article, photo */
const field=mk('div','chField'),face=mk('button','chFace'),emo=mk('div','chEmo');face.type='button';emo.hidden=true;
face.innerHTML=SVG('<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>');
bar.prepend(field);field.append(face,input);['#chShare','#cClip'].forEach(s=>{const e=q(s);e&&field.append(e)});bar.before(emo);
'😀 😂 😍 😊 😎 🤔 😢 😡 👍 👎 🙏 👏 💪 🔥 ✅ ❌ 💰 📦 🛒 🎉 ❤️'.split(' ').forEach(x=>{const b=mk('button');b.type='button';b.textContent=x;b.addEventListener('click',()=>{const a=input.selectionStart??input.value.length,z=input.selectionEnd??a;if(input.value.length+x.length>1000)return;input.value=input.value.slice(0,a)+x+input.value.slice(z);input.setSelectionRange(a+x.length,a+x.length);input.dispatchEvent(new Event('input'))});emo.append(b)});
face.addEventListener('click',()=>{emo.hidden=!emo.hidden;if(!emo.hidden)input.blur()});
input.addEventListener('focus',()=>{emo.hidden=true});
/* dates : la liste contient la date longue, on remplace les deux derniers jours */
function days(){const loc={fr:'fr-FR',en:'en-GB',es:'es-ES',pt:'pt-PT'}[lang()],f=d=>d.toLocaleDateString(loc,{weekday:'long',day:'numeric',month:'long'}),a=new Date(),b=new Date(Date.now()-86400000);
list.querySelectorAll('.cday span').forEach(s=>{const t=T();if(s.textContent===f(a))s.textContent=t[0];else if(s.textContent===f(b))s.textContent=t[1]})}
new MutationObserver(days).observe(list,{childList:true});
/* plein écran : on suit la hauteur visible pour que la saisie reste au-dessus du clavier */
const vv=window.visualViewport;
function fit(){const on=view.classList.contains('on');document.body.classList.toggle('chatFull',on);
if(!on){emo.hidden=true;view.style.height=view.style.top='';return}
if(vv){const atEnd=list.scrollHeight-list.scrollTop-list.clientHeight<80;view.style.height=vv.height+'px';view.style.top=vv.offsetTop+'px';if(atEnd)list.scrollTop=list.scrollHeight}
const t=T();back.setAttribute('aria-label',t[2]);face.setAttribute('aria-label',t[3]);input.placeholder=t[4]}
new MutationObserver(()=>{fit();if(view.classList.contains('on'))setTimeout(()=>{list.scrollTop=list.scrollHeight},60)}).observe(view,{attributes:true,attributeFilter:['class']});
if(vv){vv.addEventListener('resize',fit);vv.addEventListener('scroll',fit)}fit();
})();

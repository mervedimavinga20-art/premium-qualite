/* Chat, lot 2 : vocaux, réponses, réactions, suppression, message épinglé.
   Tout reste caché tant que chat3.sql n'a pas été lancé dans Supabase. */
(()=>{const q=s=>document.querySelector(s),view=q('#v-chat'),list=q('#chatList'),input=q('#chatIn'),bar=q('#chBar'),head=q('#chHead');if(!view||!list||!input||!bar||!head)return;
const mk=(tag,id,cls,text)=>{const e=document.createElement(tag);if(id)e.id=id;if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const C=()=>window.pqChat&&window.pqChat.ctx(),say=m=>window.pqChat.toast(m),EMO=['👍','✅','❤️','😂'],VOICE='🎤 Message vocal';
const W={fr:{reply:'Répondre',to:'Réponse à {n}',pin:'Épingler',unpin:'Désépingler',del:'Supprimer',sure:'Confirmer la suppression',close:'Fermer',gone:'Message supprimé',voice:'Message vocal',photo:'Photo',send:'Envoyer',cancel:'Annuler',mic:'Enregistrer un vocal',nomic:'Autorise le micro pour envoyer un vocal',err:'Action impossible',me:'toi'},
en:{reply:'Reply',to:'Replying to {n}',pin:'Pin',unpin:'Unpin',del:'Delete',sure:'Confirm deletion',close:'Close',gone:'Message deleted',voice:'Voice message',photo:'Photo',send:'Send',cancel:'Cancel',mic:'Record a voice message',nomic:'Allow the microphone to send a voice message',err:'Action failed',me:'you'},
es:{reply:'Responder',to:'Respondiendo a {n}',pin:'Fijar',unpin:'Desfijar',del:'Eliminar',sure:'Confirmar eliminación',close:'Cerrar',gone:'Mensaje eliminado',voice:'Mensaje de voz',photo:'Foto',send:'Enviar',cancel:'Cancelar',mic:'Grabar un mensaje de voz',nomic:'Permite el micrófono para enviar un audio',err:'No se pudo',me:'tú'},
pt:{reply:'Responder',to:'A responder a {n}',pin:'Afixar',unpin:'Desafixar',del:'Apagar',sure:'Confirmar eliminação',close:'Fechar',gone:'Mensagem apagada',voice:'Mensagem de voz',photo:'Foto',send:'Enviar',cancel:'Cancelar',mic:'Gravar uma mensagem de voz',nomic:'Autorize o microfone para enviar um áudio',err:'Não foi possível',me:'tu'}};
const T=()=>W[(window.pqLang&&window.pqLang())||'fr']||W.fr;
const SVG=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
let on=false,shop='',rx=[],pin=null,pinOld=null,chan=null,reply=null,checked=0;
const msg=id=>{const c=C();return c&&c.msgs.find(m=>String(m.id)===String(id))||(pinOld&&String(pinOld.id)===String(id)?pinOld:null)};
const who=m=>{const c=C();return c&&m.user_id===c.uid?T().me:String(m.email||'').split('@')[0]};
const snippet=m=>{const t=T();if(!m)return'…';if(m.deleted)return t.gone;if(m.audio)return'🎤 '+t.voice;if(m.image&&m.body==='📷 Photo')return'📷 '+t.photo;return String(m.body).split('\n')[0].slice(0,80)};
/* bandeaux : épinglé au-dessus, réponse en dessous */
const pinned=mk('div','chPin'),pinTxt=mk('button',null,'pt'),pinX=mk('button',null,'px','✕');pinTxt.type=pinX.type='button';pinned.append(pinTxt,pinX);pinned.hidden=true;head.after(pinned);
const rbar=mk('div','chReply'),rtxt=mk('span'),rX=mk('button',null,null,'✕');rX.type='button';rbar.append(rtxt,rX);rbar.hidden=true;bar.before(rbar);
const setReply=m=>{reply=m;window.pqChat.reply(m?m.id:null);rbar.hidden=!m;if(!m)return;rtxt.textContent='';rtxt.append(mk('b',null,null,T().to.replace('{n}',who(m))),mk('small',null,null,snippet(m)));input.focus()};
rX.addEventListener('click',()=>setReply(null));document.addEventListener('pq-replied',()=>{reply=null;rbar.hidden=true});
function goTo(id){const e=list.querySelector('.cmsg[data-mid="'+Number(id)+'"]');if(!e)return;e.scrollIntoView({block:'center'});e.classList.add('flash');setTimeout(()=>e.classList.remove('flash'),1400)}
/* lecteur vocal unique : il survit au réaffichage de la liste */
const player=new Audio(),urls={};let playing='';
async function play(path){const c=C();if(!c)return;if(playing===path){if(player.paused)player.play().catch(()=>{});else player.pause();return}
try{let u=urls[path];if(!u||u.t<Date.now()){const r=await c.sb.storage.from('voice').createSignedUrls([path],3600);u=urls[path]={u:r.data[0].signedUrl,t:Date.now()+3000000}}playing=path;player.src=u.u;await player.play()}catch(e){playing='';say(T().err)}}
function progress(){list.querySelectorAll('.cVoice').forEach(v=>{const cur=v.dataset.path===playing,d=isFinite(player.duration)&&player.duration>0?player.duration:+v.dataset.sec||0;
v.firstChild.textContent=cur&&!player.paused?'❚❚':'▶';v.querySelector('i').style.width=cur&&d?Math.min(100,player.currentTime/d*100)+'%':'0'})}
['play','pause','timeupdate','ended'].forEach(ev=>player.addEventListener(ev,()=>{if(ev==='ended')playing='';progress()}));
/* habillage de chaque message */
function decorate(){if(!on)return;const c=C(),t=T();if(!c)return;list.querySelectorAll('.cmsg').forEach(el=>{const m=msg(el.dataset.mid),cb=el.querySelector('.cb'),time=cb&&cb.querySelector('time');if(!m||!time)return;
cb.querySelectorAll('.cQuote,.cRx').forEach(x=>x.remove());
if(m.deleted){cb.querySelectorAll('p,img,.cCard,.cVoice,.cGone').forEach(x=>x.remove());time.before(mk('p',null,'cGone',t.gone));return}
if(m.audio&&!cb.querySelector('.cVoice')){cb.querySelectorAll('p').forEach(x=>x.remove());const v=mk('div',null,'cVoice'),b=mk('button',null,null,'▶'),track=mk('span');b.type='button';b.setAttribute('aria-label',t.voice);v.dataset.path=m.audio;track.append(mk('i'));v.append(b,track);b.addEventListener('click',()=>play(m.audio));time.before(v)}
if(m.reply_to){const o=msg(m.reply_to),k=mk('button',null,'cQuote');k.type='button';k.append(mk('b',null,null,o?who(o):''),mk('small',null,null,snippet(o)));k.addEventListener('click',()=>goTo(m.reply_to));const n=cb.querySelector(':scope>b');n?n.after(k):cb.prepend(k)}
const count={};rx.forEach(r=>{if(String(r.message_id)===String(m.id)&&r.emoji)count[r.emoji]=(count[r.emoji]||0)+1});
if(Object.keys(count).length){const box=mk('div',null,'cRx');Object.entries(count).forEach(([e,n])=>box.append(mk('span',null,null,e+(n>1?' '+n:''))));cb.append(box)}});progress()}
function banner(){const c=C(),m=pin&&msg(pin);pinned.hidden=!on||!m||!!m.deleted;if(pinned.hidden)return;pinTxt.textContent='📌 '+snippet(m);pinX.hidden=!(c&&(c.role==='owner'||c.role==='manager'))}
pinTxt.addEventListener('click',()=>goTo(pin));
async function setPin(id){const c=C();try{const r=await c.sb.rpc('chat_pin',{s:c.shop,m:id});if(r.error||r.data!=='ok')throw 0;pin=id;banner()}catch(e){say(T().err)}}
pinX.addEventListener('click',()=>setPin(null));
/* menu d'un message (on touche la bulle) */
const sheet=mk('div','chAct'),panel=mk('div');sheet.append(panel);document.body.append(sheet);const hide=()=>sheet.classList.remove('on');sheet.addEventListener('click',e=>{if(e.target===sheet)hide()});
function item(label,fn,cls){const b=mk('button',null,'ai'+(cls?' '+cls:''),label);b.type='button';b.addEventListener('click',()=>fn(b));panel.append(b)}
function menu(m){const c=C(),t=T();panel.textContent='';const row=mk('div',null,'emo');panel.append(row);
EMO.forEach(e=>{const b=mk('button',null,null,e),mine=rx.find(r=>String(r.message_id)===String(m.id)&&r.user_id===c.uid);b.type='button';if(mine&&mine.emoji===e)b.className='sel';b.addEventListener('click',()=>{hide();react(m,mine&&mine.emoji===e?'':e)});row.append(b)});
item('↩︎ '+t.reply,()=>{hide();setReply(m)});
if(c.role==='owner'||c.role==='manager')item('📌 '+(String(pin)===String(m.id)?t.unpin:t.pin),()=>{hide();setPin(String(pin)===String(m.id)?null:m.id)});
if(m.user_id===c.uid){let armed=false;item('🗑 '+t.del,b=>{if(!armed){armed=true;b.textContent=t.sure;return}hide();remove(m)},'red')}
item(t.close,hide);sheet.classList.add('on')}
list.addEventListener('click',e=>{if(!on||e.target.closest('.cimg,.cVoice,.cQuote,button,a'))return;const b=e.target.closest('.cb');if(!b)return;const m=msg(b.parentNode.dataset.mid);if(m&&!m.deleted)menu(m)});
async function react(m,emoji){const c=C();try{const r=await c.sb.from('chat_reactions').upsert({message_id:m.id,shop_id:c.shop,user_id:c.uid,emoji},{onConflict:'message_id,user_id'});if(r.error)throw r.error;rx=rx.filter(x=>!(String(x.message_id)===String(m.id)&&x.user_id===c.uid));rx.push({message_id:m.id,user_id:c.uid,emoji});decorate()}catch(e){say(T().err)}}
async function remove(m){const c=C(),image=m.image,audio=m.audio;try{const r=await c.sb.rpc('chat_delete',{m:m.id});if(r.error||r.data!=='ok')throw 0;
if(audio&&playing===audio){player.pause();playing=''}Object.assign(m,{deleted:true,body:T().gone,image:null,audio:null});if(String(pin)===String(m.id))pin=null;window.pqChat.render();
try{if(image)await c.sb.storage.from('chat').remove([image]);if(audio)await c.sb.storage.from('voice').remove([audio])}catch(e){}}catch(e){say(T().err)}}
/* messages vocaux : maintenir le micro, glisser à gauche pour annuler, vers le haut pour verrouiller */
const V={fr:{slide:'‹ Glisser pour annuler',hold:'Maintiens le micro pour enregistrer',pause:'Pause',resume:'Reprendre',del:'Supprimer le vocal'},en:{slide:'‹ Slide to cancel',hold:'Hold the mic to record',pause:'Pause',resume:'Resume',del:'Delete recording'},es:{slide:'‹ Desliza para cancelar',hold:'Mantén pulsado para grabar',pause:'Pausa',resume:'Seguir',del:'Borrar audio'},pt:{slide:'‹ Deslize para cancelar',hold:'Mantenha premido para gravar',pause:'Pausa',resume:'Retomar',del:'Apagar áudio'}};
const L=()=>V[(window.pqLang&&window.pqLang())||'fr']||V.fr,buzz=n=>{try{navigator.vibrate&&navigator.vibrate(n)}catch(e){}};
const mic=mk('button','chMic'),hold=mk('div','chHold'),hTime=mk('b',null,null,'0:00'),hSlide=mk('span'),lock=mk('div','chLock'),rec=mk('div','chRec'),top=mk('div',null,'rt'),clock=mk('b'),wave=mk('div',null,'rw'),row=mk('div',null,'rr'),trash=mk('button',null,'rd'),pause=mk('button',null,'rp'),send=mk('button',null,'rs');
mic.type=trash.type=pause.type=send.type='button';
mic.innerHTML=SVG('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>');
lock.innerHTML=SVG('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0"/>')+'<i>︿</i>';
trash.innerHTML=SVG('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>');send.innerHTML=SVG('<path d="M3 20l18-8L3 4v6l11 2-11 2z"/>');
hold.append(mk('i'),hTime,hSlide);top.append(clock,wave);row.append(trash,pause,send);rec.append(top,row);hold.hidden=lock.hidden=rec.hidden=true;bar.append(hold,mic,lock);bar.after(rec);
const canRecord=!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder);
const swap=()=>bar.classList.toggle('mic',on&&canRecord&&!input.value.trim());input.addEventListener('input',swap);
let mr=null,parts=[],spent=0,since=0,timer=null,actx=null,sending=false,asking=false,down=null,locked=false;
const elapsed=()=>spent+(since?Date.now()-since:0),mmss=ms=>{const n=Math.floor(ms/1000);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
function reset(){clearInterval(timer);if(mr){mr.onstop=null;try{mr.state!=='inactive'&&mr.stop()}catch(e){}mr.stream.getTracks().forEach(x=>x.stop())}if(actx){actx.close().catch(()=>{});actx=null}
mr=null;parts=[];spent=since=0;locked=false;down=null;asking=false;rec.hidden=hold.hidden=lock.hidden=true;bar.hidden=false;bar.classList.remove('hold');mic.style.transform=hSlide.style.transform='';wave.textContent='';hTime.textContent=clock.textContent='0:00'}
function meter(stream){try{actx=new(window.AudioContext||window.webkitAudioContext)();const an=actx.createAnalyser();an.fftSize=256;actx.createMediaStreamSource(stream).connect(an);return()=>{const d=new Uint8Array(an.fftSize);an.getByteTimeDomainData(d);return Math.min(1,Math.max(...d.map(x=>Math.abs(x-128)))/50)}}catch(e){return()=>0}}
function paintPause(){const p=mr&&mr.state==='paused';pause.textContent=p?'● '+L().resume:'❚❚ '+L().pause;rec.classList.toggle('paused',!!p)}
async function start(){const c=C();if(!c||!c.shop||mr||sending||asking)return false;asking=true;const req=down;
try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});
/* le doigt a été levé pendant la demande d'autorisation : on n'enregistre pas */
if(down!==req||!view.classList.contains('on')){stream.getTracks().forEach(x=>x.stop());asking=false;say(L().hold);return false}
const type=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(x=>MediaRecorder.isTypeSupported(x));
mr=new MediaRecorder(stream,type?{mimeType:type,audioBitsPerSecond:24000}:undefined);parts=[];mr.ondataavailable=e=>e.data.size&&parts.push(e.data);mr.start();player.pause();spent=0;since=Date.now();buzz(30);
const level=meter(stream);timer=setInterval(()=>{if(!mr||mr.state!=='recording')return;hTime.textContent=clock.textContent=mmss(elapsed());const b=mk('s');b.style.height=Math.max(3,Math.round(level()*26))+'px';wave.append(b);while(wave.children.length>48)wave.firstChild.remove();
if(elapsed()>=120000){setLock();spent=elapsed();since=0;mr.pause();paintPause()}},120);asking=false;return true}catch(e){reset();say(T().nomic);return false}}
function setLock(){if(locked)return;locked=true;down=null;buzz(30);bar.classList.remove('hold');hold.hidden=lock.hidden=true;mic.style.transform=hSlide.style.transform='';bar.hidden=true;rec.hidden=false;trash.setAttribute('aria-label',L().del);send.setAttribute('aria-label',T().send);paintPause()}
function finish(){const c=C();if(!mr||!c)return;const base=(mr.mimeType||'audio/webm').split(';')[0],target=c.shop,m=mr;
m.onstop=async()=>{const blob=new Blob(parts,{type:base});reset();if(!blob.size)return;sending=true;
try{const path=target+'/'+crypto.randomUUID()+'.'+({'audio/mp4':'m4a','audio/ogg':'ogg'}[base]||'webm'),r=await c.sb.storage.from('voice').upload(path,blob,{contentType:base});if(r.error)throw r.error;if(C().shop===target)await window.pqChat.send(VOICE,{audio:path})}catch(e){say(T().err)}sending=false};
clearInterval(timer);m.stop()}
mic.addEventListener('contextmenu',e=>e.preventDefault());
mic.addEventListener('pointerdown',async e=>{if(mr||sending||asking||e.button>0)return;e.preventDefault();down={x:e.clientX,y:e.clientY,id:e.pointerId};try{mic.setPointerCapture(e.pointerId)}catch(x){}
emoHide();hSlide.textContent=L().slide;bar.classList.add('hold');hold.hidden=lock.hidden=false;if(!await start()){bar.classList.remove('hold');hold.hidden=lock.hidden=true;down=null}});
mic.addEventListener('pointermove',e=>{if(!down||locked||!mr)return;const dx=Math.min(0,e.clientX-down.x),dy=Math.min(0,e.clientY-down.y);
if(dy<-70&&dy<dx){setLock();return}if(dx<-100){buzz(60);reset();return}mic.style.transform='translate('+(dx<dy?dx:0)+'px,'+(dy<=dx?dy:0)+'px) scale(1.35)';hSlide.style.transform='translateX('+dx/2+'px)'});
mic.addEventListener('pointerup',()=>{if(locked)return;if(!mr){down=null;return}if(elapsed()<800){reset();say(L().hold)}else finish()});
/* appel ou notification pendant l'appui : on verrouille au lieu de perdre le vocal */
mic.addEventListener('pointercancel',()=>{if(mr&&!locked)setLock();else down=null});
/* clavier (accessibilité) : un « clic » sans pointeur démarre directement en mode verrouillé */
mic.addEventListener('click',async e=>{if(e.detail!==0||mr)return;down=null;if(await start())setLock()});
trash.addEventListener('click',()=>{buzz(40);reset()});send.addEventListener('click',finish);
pause.addEventListener('click',()=>{if(!mr)return;if(mr.state==='recording'){spent=elapsed();since=0;mr.pause()}else if(elapsed()<120000){mr.resume();since=Date.now()}paintPause()});
function emoHide(){const x=q('#chEmo');if(x)x.hidden=true}
/* chargement et temps réel */
async function load(){const c=C();if(!c||!c.shop)return;const s=c.shop;try{const p=await c.sb.from('chat_pins').select('message_id').eq('shop_id',s);if(p.error){on=false;return}
const r=await c.sb.from('chat_reactions').select('message_id,user_id,emoji').eq('shop_id',s).order('message_id',{ascending:false}).limit(600);if(C().shop!==s)return;
on=true;pin=p.data&&p.data[0]?p.data[0].message_id:null;rx=r.data||[];
if(pin&&!c.msgs.some(m=>String(m.id)===String(pin))){const o=await c.sb.from('messages').select('*').eq('id',pin);pinOld=o.data&&o.data[0]||null}
decorate();banner();swap()}catch(e){}}
function listen(){const c=C();try{chan=c.sb.channel('chat2-'+c.shop)
.on('postgres_changes',{event:'UPDATE',schema:'public',table:'messages',filter:'shop_id=eq.'+c.shop},p=>{const m=C().msgs.find(x=>x.id===p.new.id);if(m){Object.assign(m,p.new);window.pqChat.render()}})
.on('postgres_changes',{event:'*',schema:'public',table:'chat_reactions',filter:'shop_id=eq.'+c.shop},load)
.on('postgres_changes',{event:'*',schema:'public',table:'chat_pins',filter:'shop_id=eq.'+c.shop},load).subscribe()}catch(e){}}
new MutationObserver(r=>{if(r.some(x=>[...x.addedNodes].some(n=>n.classList&&n.classList.contains('cmsg'))))decorate(),banner()}).observe(list,{childList:true});
setInterval(()=>{const c=C();if(!c)return;const open=view.classList.contains('on')&&!c.locked&&!!c.shop;
if(!open){hide();if(mr)reset();if(!player.paused)player.pause()}
if(shop!==c.shop){try{chan&&c.sb.removeChannel(chan)}catch(e){}chan=null;shop=c.shop;on=false;rx=[];pin=null;pinOld=null;checked=0;reset();setReply(null);banner();swap()}
if(!open)return;if(Date.now()-checked>(on?30000:60000)){checked=Date.now();load().then(()=>{if(on&&!chan)listen()})}mic.setAttribute('aria-label',L().hold);swap()},1000);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mr)reset();else checked=0});
})();

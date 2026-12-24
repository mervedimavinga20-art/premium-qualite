/* Couche visuelle uniquement : ne lit ni ne modifie aucune donnée. */
(()=>{const q=s=>document.querySelector(s),el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h)e.innerHTML=h;return e};
const sp=el('div','full','<svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice"><path d="M-40-40H90C150 200 330 300 440 520V640C290 420 70 330-40 150Z"/><path d="M-40 420C90 520 200 700 250 840H60C40 720 0 640-40 600Z"/></svg><div><img src="icon-192.png" alt=""><span>Kin Brute</span></div>');sp.id='splash';document.body.append(sp);
setTimeout(()=>{sp.classList.add('out');setTimeout(()=>sp.remove(),500)},2300);
document.querySelectorAll('#tabs button').forEach(b=>{const s=b.querySelector('svg');if(!s)return;const i=el('img');i.src='icons/'+b.dataset.arg+'.png';i.alt='';s.replaceWith(i)});
const w=(c,f)=>'<svg class="wv '+c+'" viewBox="0 0 800 60" preserveAspectRatio="none"><path fill="'+f+'" d="M0 30Q100 0 200 30T400 30T600 30T800 30V60H0Z"/></svg>';
q('.card.hero').insertAdjacentHTML('beforeend',w('b','#c77bf0')+w('','#f5f5fc'));
const lock=q('#lock'),dots=q('#dots');const li=el('img','li');li.src='icons/lock.png';li.alt='';lock.prepend(li);
let was=lock.classList.contains('on'),n=0;
new MutationObserver(()=>{const f=dots.querySelectorAll('i.f').length;if(n>0&&f===0&&lock.classList.contains('on')){dots.classList.remove('bad');void dots.offsetWidth;dots.classList.add('bad')}if(f&&dots.classList.contains('bad'))dots.classList.remove('bad');n=f}).observe(dots,{subtree:true,attributes:true});
new MutationObserver(()=>{const on=lock.classList.contains('on');if(was&&!on){const o=el('div','full','<div class="petals">'+[0,60,120,180,240,300].map(a=>'<i style="transform:rotate('+a+'deg)"></i>').join('')+'</div>');o.id='okScr';document.body.append(o);
setTimeout(()=>o.innerHTML='<div class="check"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg></div><h2>Code vérifié</h2>',800);setTimeout(()=>{o.classList.add('out');setTimeout(()=>o.remove(),500)},1900)}was=on}).observe(lock,{attributes:true,attributeFilter:['class']});
})();

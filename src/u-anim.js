/* Animations supplémentaires : visuel uniquement, aucune donnée lue ou modifiée. */
(()=>{const q=s=>document.querySelector(s);
const w=document.createElement('div');w.id='wipe';document.body.append(w);setTimeout(()=>w.remove(),2400);
const hero=q('#v-home .card.hero');if(hero){hero.insertAdjacentHTML('afterbegin','<i class="fx orb"></i><i class="fx orb s"></i>'+[[20,70,0],[10,95,1.7],[55,100,3.1]].map(p=>'<i class="fx star" style="top:'+p[0]+'px;left:'+p[1]+'%;animation-delay:'+p[2]+'s"></i>').join(''))}
const acc=q('#accOut');if(acc){const p='<svg viewBox="0 0 800 60" preserveAspectRatio="none"><path d="';const top=p+'M0 0H800V30Q700 60 600 30T400 30T200 30T0 30Z"/></svg>';
acc.insertAdjacentHTML('afterbegin','<div class="hello">'+top+top+p+'M0 30Q100 0 200 30T400 30T600 30T800 30V60H0Z"/></svg><span style="position:relative">Kin Brute</span></div>')}
const pr=q('#v-premium h1');if(pr)pr.insertAdjacentHTML('afterend','<div class="orbit"><img class="c" src="icons/lock.png" alt="">'+['home','pos','sheet','resellers','suivi','stats'].map((n,i)=>'<img src="icons/'+n+'.png" alt="" style="--a:'+i*60+'deg;animation-delay:0s">').join('')+'</div>');
/* rejoue les entrées uniquement quand on ouvre un écran */
document.querySelectorAll('.view').forEach(v=>{let was=false,t;const run=()=>{const on=v.classList.contains('on');if(on&&!was){v.dataset.go='1';clearTimeout(t);t=setTimeout(()=>delete v.dataset.go,2000)}was=on};
new MutationObserver(run).observe(v,{attributes:true,attributeFilter:['class']});run()});
})();

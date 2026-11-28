(()=>{'use strict';
const KEY='xlfr4n-settings',D={theme:'system',accent:'cyan',fx:50,motion:'on',progress:true,size:'md',speed:'normal',scrollfx:true,sticky:true,density:'cozy',contrast:false};
const root=document.documentElement,$=s=>document.querySelector(s);
let S={...D};
try{S={...D,...JSON.parse(localStorage.getItem(KEY)||'{}')};const o=localStorage.getItem('xlfr4n-theme');if(!localStorage.getItem(KEY)&&(o==='light'||o==='dark'))S.theme=o}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));S.theme==='system'?localStorage.removeItem('xlfr4n-theme'):localStorage.setItem('xlfr4n-theme',S.theme)}catch(e){}};
const apply=()=>{const r=root.dataset;r.theme=S.theme;r.accent=S.accent;r.motion=S.motion;r.size=S.size;r.density=S.density;
 r.contrast=S.contrast?'high':'normal';r.progress=S.progress?'on':'off';r.speed=S.speed;r.scrollfx=S.scrollfx?'on':'off';r.sticky=S.sticky?'on':'off';root.style.setProperty('--fx',S.fx/100);
 document.querySelectorAll('[data-k]').forEach(e=>{const v=S[e.dataset.k];e.type==='checkbox'?e.checked=!!v:e.value=v})};
document.querySelectorAll('[data-k]').forEach(e=>e.addEventListener('input',()=>{S[e.dataset.k]=e.type==='checkbox'?e.checked:e.type==='range'?+e.value:e.value;apply();save()}));
$('#reset').addEventListener('click',()=>{S={...D};apply();save()});
apply();
const dlg=$('#settings');$('#open-settings').addEventListener('click',()=>dlg.showModal());
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
const nav=$('#nav'),mb=$('#menu');
mb.addEventListener('click',()=>{const o=nav.classList.toggle('open');mb.setAttribute('aria-expanded',o)});
nav.addEventListener('click',e=>{if(e.target.tagName==='A'){nav.classList.remove('open');mb.setAttribute('aria-expanded',false)}});
const els=document.querySelectorAll('[data-reveal]');
if('IntersectionObserver'in window){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12,rootMargin:'0px 0px -6% 0px'});els.forEach(e=>io.observe(e))}else els.forEach(e=>e.classList.add('in'));
const bar=$('.progress');let t=false;
addEventListener('scroll',()=>{if(t)return;t=true;requestAnimationFrame(()=>{const h=root.scrollHeight-innerHeight;bar.style.transform=`scaleX(${h>0?scrollY/h:0})`;t=false})},{passive:true});
$('#year').textContent=new Date().getFullYear();
// Bildu8: escribe "bildu8" o toca el logo 5 veces
const b=$('#bildu'),show=()=>{b.hidden=false},hide=()=>{b.hidden=true};
let buf='',taps=0,tt;
addEventListener('keydown',e=>{if(e.key==='Escape')hide();if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;buf=(buf+e.key.toLowerCase()).slice(-6);if(buf==='bildu8')show()});
$('[data-logo]').addEventListener('click',()=>{clearTimeout(tt);if(++taps>=5){taps=0;show()}tt=setTimeout(()=>taps=0,1500)});
b.querySelector('.x').addEventListener('click',hide);
// Pulido: escalonado, foco de luz, scrollspy, cabecera y chispa del logo
document.querySelectorAll('.cards .card').forEach((c,i)=>c.style.setProperty('--i',i%3));
const cg=$('.cards');
cg&&cg.addEventListener('pointermove',e=>{const c=e.target.closest('.card');if(!c)return;const r=c.getBoundingClientRect();c.style.setProperty('--mx',e.clientX-r.left+'px');c.style.setProperty('--my',e.clientY-r.top+'px')});
const hb=$('.hero-bolt');
hb.addEventListener('click',()=>{hb.classList.remove('zap');void hb.getBoundingClientRect();hb.classList.add('zap')});
const ls=[...nav.querySelectorAll('a[href^="#"]')],spy=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)ls.forEach(a=>a.getAttribute('href')==='#'+e.target.id?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'))}),{rootMargin:'-45% 0px -50% 0px'});
document.querySelectorAll('main section[id]').forEach(s=>spy.observe(s));
const hd=$('.bar');addEventListener('scroll',()=>hd.classList.toggle('scrolled',scrollY>8),{passive:true});
})();

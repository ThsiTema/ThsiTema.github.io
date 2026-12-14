'use strict';
(()=>{
const bar=document.querySelector('.bar'),nav=bar.querySelector('nav'),layout=document.querySelector('.layout'),hero=document.querySelector('.hero'),shelf=document.querySelector('.shelf');
const icons={profile:'lantern',orders:'coin',studio:'wardrobe-crown',catalog:'wardrobe-moth',saved:'wardrobe-firefly',gacha:'chat-achievement-rolls-5',leaders:'chat-achievement-days-6',live:'chat-achievement-messages-4'};
for(const [k,v] of Object.entries(icons)){
 const img=el('img');img.src='art/'+v+'.webp';img.alt='';$(k).prepend(img)
}
const more=btn('Ещё',()=>{nav.classList.toggle('expanded');more.setAttribute('aria-expanded',nav.classList.contains('expanded'))},'more');
more.setAttribute('aria-expanded','false');nav.append(more);
const wallet=btn('',()=>select('orders'),'railWallet');bar.insertBefore(wallet,$('login'));
const toggle=btn('Мои вещи',()=>{select('studio');chooseMode('mine')},'gold');
const banner=el('div','','vista');$('work').prepend(banner);
banner.append(document.querySelector('#work .intro'));banner.querySelector('.intro').append(toggle);
const stage=el('div','','workStage');layout.prepend(stage);
const lab=$('fitting'),sheet=$('inspect');
$('dismiss').onclick=()=>sheet.close();
sheet.addEventListener('click',e=>{if(e.target!==sheet)return;const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sheet.close()});
const detail=el('div','','labBar');detail.append($('replay'),$('editText'),$('save').parentElement);
lab.append(detail);
const rejoin=btn('К редактированию',()=>{sheet.close();select('studio')},'gold');sheet.append(rejoin);
const badges=$('badgeRoom'),rewards=$('paths'),heading=rewards.previousElementSibling;
function progress(flag){
 const selected=flag||!data?.profile;
 $('profileTabs').hidden=!data?.profile;
 $('showBadges').setAttribute('aria-pressed',!selected);$('showProgress').setAttribute('aria-pressed',selected);
 badges.classList.toggle('inactive',selected);rewards.hidden=heading.hidden=!selected
}
$('showProgress').onclick=()=>progress(true);$('showBadges').onclick=()=>progress(false);
function refresh(){
 progress($('showProgress').getAttribute('aria-pressed')==='true'&&!$('profileTabs').hidden);
 wallet.hidden=!data;
 wallet.textContent=(data?.unlimited?'∞':fmt(data?.balance))+' Е';
}
new MutationObserver(refresh).observe($('account'),{childList:true});

const preview=btn('Примерка ↑',()=>lab.scrollIntoView({behavior:'smooth',block:'start'}),'previewBack');shelf.prepend(preview);
function setPage(k){
 sheet.close();nav.classList.remove('expanded');more.setAttribute('aria-expanded','false');
 if(k==='catalog'||k==='saved'){sheet.insertBefore(lab,rejoin);rejoin.hidden=k==='catalog'}
 else stage.append(lab);
 toggle.textContent=k==='saved'?'Создать сборку':'Мой гардероб';
 if(k==='studio'&&page!=='studio'){tab='all';mode=data?'mine':'sets'}
 if(k==='catalog'){browseMode='sets';browseSlot='all'}
 if(k==='profile')refresh();
 if(k==='saved')toggle.hidden=!looks.length;else toggle.hidden=false;
 if(k!==page&&location.hash!=='#'+k)history.pushState(null,'','#'+k)
}
window.atelier={page:setPage,refresh,progress};
window.addEventListener('popstate',()=>{const k=location.hash.slice(1);select(Object.hasOwn(icons,k)?k:'profile')});
const last=location.hash.slice(1);
if(!last)history.replaceState(null,'','#profile');
setPage(page);refresh();
if(Object.hasOwn(icons,last)&&last!==page)select(last);
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const backgrounds=[hero,banner,$('vault'),lab.querySelector('.scene'),$('hub'),$('panel')];
for(const bg of backgrounds.slice(0,4)){
 const layer=el('span','','foreground');layer.setAttribute('aria-hidden','true');bg.append(layer)
}
let frame=0,x=0,y=0,hover;
function paint(){
 frame=0;
 if(reduce.matches||document.hidden)return;
 for(const bg of backgrounds){
  const r=bg.getBoundingClientRect();
  if(!r.width||r.bottom<0||r.top>innerHeight)continue;
  const t=Math.min(1,Math.max(-1,(r.top+r.height/2-innerHeight*.34)/innerHeight*1.7));
  bg.style.setProperty('--bx',(-x*10).toFixed(2)+'px');
  bg.style.setProperty('--by',(-y*5-t*17).toFixed(2)+'px');
  bg.style.setProperty('--fx',(x*17).toFixed(2)+'px');
  bg.style.setProperty('--fy',(y*9+t*25).toFixed(2)+'px')
 }
 if(hover){
  const r=hover.getBoundingClientRect();
  if(!r.width)return;
  const dx=(px-r.left)/r.width-.5,dy=(py-r.top)/r.height-.5;
  hover.style.setProperty('--rx',(-dy*7)+'deg');hover.style.setProperty('--ry',dx*9+'deg');
  hover.style.setProperty('--hx',(dx+.5)*100+'%');hover.style.setProperty('--hy',(dy+.5)*100+'%')
 }
}
let px=0,py=0;
const queue=()=>{if(!frame&&!reduce.matches)frame=requestAnimationFrame(paint)};
window.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||reduce.matches)return;
 px=e.clientX;py=e.clientY;x=px/innerWidth*2-1;y=py/innerHeight*2-1;
 hover=e.target.closest('.itemCard,.stat,.medallist');queue()
},{passive:true});
window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queue);
document.addEventListener('pointerleave',()=>{x=y=0;hover=null;queue()});
new MutationObserver(queue).observe(document.body,{attributes:true,attributeFilter:['data-page']});queue();
})();

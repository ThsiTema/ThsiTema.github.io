'use strict';
(()=>{
const defs={
 question:[0,'Вопрос Темычу','Что хочешь спросить?'],
 track:[1,'Следующий трек','Выбери трек'],
 challenge:[2,'Челлендж','Что сделать на стриме?'],
 drawing:[4,'Темыч рисует','Что нарисовать?'],
 video:[5,'Видео на стрим','Ссылка на YouTube, Twitch или TikTok'],
 dub:[3,'Сломанный дубляж','Начало фрагмента · 1:25'],
 swap:[6,'Подмена Темыча','Стикер или GIF'],
 scene:[7,'Лесная сценка','Выбери сценку'],
 proposal:[8,'Предложить игру','Название игры']
};
const boards={achievements:'Достижения',collection:'Оформления',messages:'Сообщения',days:'Дни в чате',rolls:'Крутки'};
const status={stored:'Сохранён',waiting:'В очереди',done:'Выполнен',refunded:'Возврат'};
const hubPage=()=>page==='orders'||page==='leaders';
let direct, payload,loginKey,filter='all',board='achievements',pending=false,sequence=0,stamp='',loading=false,failed=false;
const body=$('hubBody'),filters=$('hubFilters');
const art=k=>{const i=defs[k]?.[0]??0,n=el('div','','orderArt');n.style.setProperty('--pos',(i%3)*50+'% '+Math.floor(i/3)*50+'%');return n};
function chip(t,on,f){const b=btn(t,f);b.setAttribute('aria-pressed',on);return b}
function coin(v){const n=el('span','','cost'),img=el('img');img.src='art/coin.webp';img.alt='ешек';n.append(el('b',v===Infinity?'∞':fmt(v)),img);return n}
function jump(k){select(k)}
function quick(){
 const q=$('shortcuts');q.replaceChildren();
 for(const id of ['challenge','drawing','proposal','video']){
  const b=btn('',()=>{direct=id;jump('orders');if(!session)login()},'miniAction');
  b.append(art(id),el('b',defs[id][1]));q.append(b)
 }
 q.append(btn('Все заказы →',()=>jump('orders'),'goAll'))
}
async function loadHub(){
 if(!session||!hubPage()||loading)return;
 const who=session,seq=++sequence;loading=true;failed=false;render();
 try{
 const result=await call('/site/hub',who.key);
 if(who!==session||seq!==sequence)return;
 if(result?.status==='expired'){forget();return}
 if(!Array.isArray(result?.items)||!result.ranks)throw Error();
 payload=result;
 if(direct&&page==='orders'&&data){
  const item=payload.items.find(v=>v.id===direct);direct=null;
  if(item&&!$('modal').open)order(item)
 }
 }catch{if(seq===sequence)failed=true}
 finally{if(seq===sequence){loading=false;render()}}
}
function update(){
 if(loginKey!==session?.key){
  loginKey=session?.key;payload=null;failed=false;sequence++;loading=false;stamp='';
  if($('modal').open&&$('orderForm'))$('modal').close()
 }
 if(!hubPage())return;
 const s=[page,session?.login,!!data,data?.balance,data?.orderingOpen,!!payload].join('|');
 if(stamp===s)return;
 if(!pending&&$('modal').open&&$('orderForm'))$('orderForm').dispatchEvent(new Event('availability'));
 stamp=s;if(!payload&&!loading&&session&&!failed)loadHub();else render()
}
function render(){
 if(!hubPage())return;
 const shop=page==='orders',live=!!data?.orderingOpen;
 $('hubLabel').textContent=shop?(live?'ЭФИР ИДЁТ':'МЕЖДУ ЭФИРАМИ'):'ЗРИТЕЛИ · ЗА ВСЁ ВРЕМЯ';
 $('hubTitle').textContent=shop?'Заказы за ешки':'Рейтинги';
 $('hubMeta').replaceChildren();
 if(shop&&data)$('hubMeta').append(coin(data.unlimited?Infinity:data.balance));
 if(session){const refresh=btn(loading?'Обновляю…':'Обновить',loadHub,'refresh');refresh.disabled=loading;$('hubMeta').append(refresh)}
 filters.replaceChildren();body.replaceChildren();body.className='';
 if(!session){const gate=el('div','','hubGate');gate.append(el('h2',shop?'Выбери, что произойдёт в эфире':'Найди своё место в топе'),btn('Войти по коду',login,'gold'));body.append(gate);return}
 if(!payload){body.append(el('p',failed?'Нет связи с Pulse. Попробуй обновить.':'Загружаю…','emptyHub'));return}
 if(failed||!data)filters.append(el('p','Связь с Pulse прервана'));
 if(!shop){ranking();return}
 const mine=payload.orders||[],stored=mine.filter(x=>x.state==='stored').length;
 for(const [k,t] of [['all','Все'],['reserve','Можно заранее'],['mine','Мои заказы'+(stored?' · '+stored:'')]]){
  filters.append(chip(t,filter===k,()=>{filter=k;render()}))
 }
 if(filter==='mine'){
  if(!mine.length){body.append(el('p','Заказов пока нет','emptyHub'),btn('Выбрать заказ',()=>{filter='all';render()},'gold'));return}
  for(const x of [...mine].sort((a,b)=>Number(b.state==='stored')-Number(a.state==='stored'))){
   const row=el('article','','receipt'),txt=el('div'),state=el('span',status[x.state]||'','orderStatus '+x.state);
   txt.append(el('small',new Date(x.at).toLocaleDateString('ru-RU')),el('h3',defs[x.kind]?.[1]||x.title),el('p',x.details));
   row.append(art(x.kind),txt,coin(x.cost),state);
   if(x.state==='stored'){
    const activate=btn(live?'Отправить в эфир':'Ждёт эфира',()=>confirmUse(x),'gold');activate.disabled=!live||failed||pending;row.append(activate)
   }
   body.append(row)
  }return
 }
 body.className='offerGrid';
 const focus=el('div','','orderFocus'),menu=el('div','','orderMenu');
 body.append(focus,menu);
 let active=null;
 function feature(x,b,note){
  if(active===b)return;
  active?.removeAttribute('data-focus');active=b;b.dataset.focus='true';
  const copy=el('div','','orderCopy'),cta=btn(b.disabled?note:'Выбрать',()=>b.click(),'gold');
  cta.disabled=b.disabled;
  copy.append(el('small',note),el('h2',defs[x.id][1]),coin(x.price),cta);
  focus.replaceChildren(art(x.id),copy)
 }
 for(const id of ['question','challenge','drawing','proposal','video','track','dub','swap','scene']){
  const x=payload.items.find(x=>x.id===id);if(!x||filter==='reserve'&&!x.reserve)continue;
  const wait=!live&&!x.reserve;
  const b=btn('',()=>order(x),'offer'),caption=el('div','','offerCaption');
  caption.append(el('strong',defs[id][1]),coin(x.price));
  const note=wait?'Только в эфире':x.reserve?(live?'Сейчас или позже':'Купить заранее'):'В эфире';
  b.dataset.kind=id;b.append(art(id),el('span',note,'availability'),caption);
  b.disabled=wait||!data||failed||pending;b.style.setProperty('--i',menu.children.length);
  b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')feature(x,b,note)});
  b.onfocus=()=>feature(x,b,note);
  menu.append(b);if(!active)feature(x,b,note)
 }
}
function ranking(){
 for(const [k,t] of Object.entries(boards))filters.append(chip(t,board===k,()=>{board=k;render()}));
 const rows=payload.ranks[board]||[],me=rows.find(r=>r.mine);
 if(!rows.length){body.append(el('p','В этой категории пока нет результатов','emptyHub'));return}
 const podium=el('div','','podium'),list=el('div','','ranking');
 const shown=rows.slice(0,30);
 for(const [i,r] of shown.entries()){
  const row=el('div','','rankRow'+(r.mine?' isMe':''));
  row.style.setProperty('--percent',r.value/rows[0].value*100+'%');
  row.style.setProperty('--i',Math.min(i,8));
  row.append(el('b','#'+r.rank),el('strong','@'+r.login+(r.mine?' · ты':'')),el('span',fmt(r.value)));
  if(i<3){row.classList.add('medallist');row.dataset.rank=Math.min(3,r.rank);row.dataset.place=i+1;podium.append(row)}else list.append(row)
 }
 if(me){const personal=el('div','','personal');personal.append(el('span','Твоё место'),el('strong','#'+me.rank),el('span',fmt(me.value)+' · '+boards[board].toLowerCase()));body.append(personal)}
 body.append(podium,list)
}
function confirmUse(x){
 const b=btn('Отправить в эфир',()=>send(b,{action:'site-use',key:x.key}),'gold');
 const box=el('div');box.id='orderForm';box.append(el('p',x.details),el('p','Уже оплачено'),b);modal(x.title,box)
}
function order(x){
 if(!session||!data||failed||pending)return;
 const k=x.id,def=defs[k];if(!def||(!x.reserve&&!data.orderingOpen))return;
 const box=el('form');box.id='orderForm';
 const options=payload.choices?.[k==='video'?'approved-video':k]||{};
 const field=el('input');field.placeholder=def[2];field.setAttribute('aria-label',def[2]);field.maxLength=k==='video'?480:k==='proposal'?100:200;
 const picked=el('div','','pickList'),timing=el('div','','timing'),notice=el('p','','orderNote'),submit=el('button','','gold');
 submit.type='submit';let choice='',reserve=!data.orderingOpen&&x.reserve;
 box.append(art(k));
 const hasText=['question','drawing','challenge','proposal','video','dub'].includes(k);
 if(hasText)box.append(field);
 function redraw(){
  const enough=budget()>=x.price,valid=k==='video'?!!choice||!!field.value.trim():k==='dub'?!!choice&&(choice==='current'||!!field.value.trim()):hasText?!!field.value.trim():!!choice;
  submit.disabled=!enough||!valid||pending||!data||(!reserve&&!data?.orderingOpen);
  submit.textContent=!enough?'Не хватает '+fmt(x.price-budget())+' Е':(reserve?'Купить на потом':'Отправить в эфир')+' · '+fmt(x.price)+' Е';
  notice.textContent=reserve?'После покупки открой «Мои заказы» и активируй в эфире.':k==='dub'?'Дубляж на 15 секунд':k==='swap'?'Замена модельки на минуту':'';
  if(x.reserve&&data?.orderingOpen)timing.replaceChildren(...['Сейчас','На потом'].map((t,i)=>chip(t,reserve===!!i,()=>{reserve=!!i;redraw()})));
  for(const b of box.querySelectorAll('button:not(.gold)'))b.type='button'
 }
 box.addEventListener('availability',()=>{
  if(!data||(!x.reserve&&!data.orderingOpen)){$('modal').close();toast('Заказ сейчас недоступен');return}
  if(!data.orderingOpen){reserve=true;timing.replaceChildren()}
  redraw()
 });
 field.oninput=()=>{if(k==='video'){choice='';for(const b of picked.children)b.setAttribute('aria-pressed',false)}redraw()};
 if(!hasText||k==='video'||k==='dub'){
  const entries=Object.entries(options);
  if(entries.length){
   if(k==='video')box.append(el('p','Или одобренный ролик'));
   const find=el('input');find.placeholder='Поиск';find.type='search';find.setAttribute('aria-label','Поиск');
   function drawList(){
    picked.replaceChildren();
    for(const [key,title] of entries.filter(([,t])=>t.toLowerCase().includes(find.value.trim().toLowerCase()))){
      const b=chip(title,choice===key,()=>{choice=key;if(k==='video')field.value='';for(const n of picked.children)n.setAttribute('aria-pressed',n===b);redraw()});b.type='button';picked.append(b)
    }
    if(!picked.children.length)picked.append(el('p','Ничего не найдено'))
   }
   if(entries.length>6){box.append(find);find.oninput=drawList}
   drawList();box.append(picked)
  }else if(k!=='video')box.append(el('p','Список пока пуст'))
 }
 box.append(timing,notice,submit);redraw();
 box.onsubmit=e=>{
  e.preventDefault();if(submit.disabled)return;
  const text=field.value.trim();
  const a=k==='scene'?{action:'command',control:k,fields:[choice||text]}:{action:'site-order',kind:k,price:x.price,reserve,key:choice,text};
  send(submit,a)
 };
 modal(def[1],box)
}
async function send(b,a){
 if(pending||!session)return;
 const who=session;pending=true;b.disabled=true;b.textContent='Проверяю…';
 const form=$('orderForm');const requestId=crypto.randomUUID();
 for(const field of form.querySelectorAll('button,input'))field.disabled=true;
 try{
  const out=await call('/action',who.key,{...a,requestId});
  if(who!==session)return;
  if(out.status==='expired'){forget();return}
  const ok=out.status==='purchased';
  if(ok||out.status==='reply'){
   if(form?.isConnected)$('modal').close();
   if(ok&&page==='orders')filter='mine';
   toast(ok?(out.state==='stored'?'Заказ сохранён':'Заказ отправлен в эфир'):out.text);
  }else{
   b.textContent=({offline:'Эфир недоступен',insufficient:'Недостаточно ешек',stale:'Обнови список заказов',slow_down:'Подожди секунду',pending:'Проверь «Мои заказы»',duplicate:'Уже отправлено'})[out.status]||'Проверь данные заказа';
   if(['invalid','slow_down'].includes(out.status)){
     for(const field of form.querySelectorAll('button,input'))field.disabled=false;
     b.disabled=false
   }
  }
 }catch{b.textContent='Нет ответа. Проверь «Мои заказы»'}
 finally{pending=false;if(who===session){await sync(true);await loadHub()}}
}
window.forestHub={update,enter(k){if(k==='orders')filter='all';else direct=null;stamp='';payload=null;failed=false;sequence++;loading=false}};
quick();update();
const lights=el('span','','glints');lights.setAttribute('aria-hidden','true');
for(let i=0;i<13;i++){
 const f=el('i');f.style.cssText='left:'+(34+(i*37)%65)+'%;top:'+(13+(i*13)%78)+'%;animation-delay:-'+(i*2.43)+'s;animation-duration:'+(7+i%5)+'s';
 lights.append(f)
}
document.querySelector('.hero').append(lights);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&hubPage()&&!pending)loadHub()});

document.querySelector('.brand').onclick=e=>{e.preventDefault();select('profile')};
})();

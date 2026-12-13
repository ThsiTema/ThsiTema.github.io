'use strict';
const $=id=>document.getElementById(id),api='https://desktop-lh488fg.tailb4aae4.ts.net:8443',labels={sets:'Коллекции',frame:'Рамка',background:'Фон',name:'Ник',text:'Текст',charm:'Талисман'},items=new Map(catalog.items.map(i=>[i.id,i]));
const el=(tag,t='',cls='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=t;return n};
const btn=(t,f,cls)=>{const n=el('button',t,cls);n.onclick=f;return n};
function read(store,k,d){try{return JSON.parse(store.getItem('forest:'+k))??d}catch{return d}}
function write(store,k,v){try{store.setItem('forest:'+k,JSON.stringify(v));return true}catch{toast('Браузер запретил сохранение');return false}}
let draft=read(localStorage,'draft',{}),looks=read(localStorage,'looks',[]),tab='all',page='studio',session=read(localStorage,'session',null),data=null,pair=null,job=0,toastTimer,applying=false;
let parts=draft.parts||{...catalog.sets[0].parts};
$('nick').value=draft.nick??'forest_ranger';$('message').value=draft.message??'Всем привет! Как ваши дела?';
const persist=()=>{
 draft={parts:{...parts},nick:$('nick').value,message:$('message').value};write(localStorage,'draft',draft)
};
const own=id=>data?.owned?.find(i=>i.id===id);
const match=p=>catalog.sets.find(s=>Object.keys(s.parts).every(k=>s.parts[k]===p[k]));
function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4200)}
function sample(p,mini=false){
 const b=el('div','','bubble');
 for(const [k,c] of Object.entries({background:'slot-background',frame:'slot-frame',name:'name',text:'text',charm:'slot-charm'})){
 const n=el('span',k==='name'?(mini?'Темыч':$('nick').value||'Зритель'):k==='text'?(mini?'Привет, чат!':$('message').value||'Привет!'):'','chat-'+c);
 if(art(p[k])?.slot===k)n.dataset.item=art(p[k]).id;b.append(n)}
 return b
}
const slots=Object.keys(labels).slice(1);
const worn=()=>Object.fromEntries((data?.owned||[]).filter(i=>i.equipped).map(i=>[i.slotKey,i.id]));
const shop=id=>data?.shop?.find(i=>i.id===id);
const art=id=>items.get(id?.replace(/^gold:/,''));
const title=id=>own(id)?.name||shop(id)?.name||art(id)?.name||'Без оформления';
const compare=(p,q)=>slots.every(k=>p[k]===q[k]);
const budget=()=>data?.unlimited?Infinity:(data?.purchaseLimit??data?.balance??0);
let mode='sets',following=true,identity='',draftAvailable=false,onlyAffordable=false;
let browse={...catalog.sets[0].parts},browseMode='sets',browseSlot='all';
const fx=window.createTwitchChatCollections();
let shownKey='',stayInCatalog=false;
function animate(p,replay=false){
 const text=JSON.stringify([p,$('nick').value,$('message').value]);
 if(shownKey===text&&!replay)return;
 shownKey=text;
 const old=$('sample').firstElementChild;if(old)fx.remove(old);
 const b=sample(p),set=match(p);
 $('sample').replaceChildren(b);
 if(set)fx.update(b,set.id,true,true);
 else b.classList.add('arrival')
}
$('replay').onclick=()=>animate(page==='catalog'?browse:parts,true);
function priceButton(i){
 const diff=i.price-budget();
 const b=btn(diff>0?i.price+' Е · не хватает '+diff+' Е':i.price?'Купить · '+i.price+' Е':'Забрать бесплатно',()=>transact(i.id,'buy'),'itemAction cost');
 b.disabled=applying||diff>0;return b
}
function browsePreview(){
 const set=match(browse);
 animate(browse);
 $('setTitle').textContent=set?.name||'Образец сообщения';
 const target=$('offers');target.replaceChildren();
 for(const k of slots){
  const id=browse[k],row=el('div','','slotRow');
  const pick=btn('',()=>chooseMode('all',k),'slotPick');
  pick.append(el('span',labels[k]),el('strong',title(id)));row.append(pick);
  const product=shop(id);
  if(product&&!own(id))row.append(priceButton(product));
  else if(data)row.append(el('span',own(id)?.equipped?'Надето':own(id)?'Есть':'Не продаётся','availability'));
  target.append(row)
 }
 if(!session)target.append(btn('Войти для покупки',()=>{stayInCatalog=true;login()},'gold'));
 $('hint').textContent=set?'Эффект коллекции включается в чате, когда надеты все пять предметов.':'Обычное появление сообщения. Выбери полную коллекцию для её эффекта.';
}
function chooseMode(key,slot='all'){
 if(page==='catalog'){browseMode=key;browseSlot=slot}
 else{mode=key;tab=slot}$('search').value='';onlyAffordable=false;
 if(page==='saved')select('studio');else draw();
 if(slot!=='all'&&matchMedia('(max-width:940px)').matches)document.querySelector('.shelf').scrollIntoView({behavior:'smooth'})
}
function current(){
 following=true;parts=worn();draw()
}
function ownedParts(p){
 return Object.fromEntries(Object.entries(p).filter(([slot,id])=>own(id)?.slotKey===slot))
}
function tryOn(p){
 if(page==='catalog'){
  browse={...p};shownKey='';draw();
  if(matchMedia('(max-width:940px)').matches)$('sample').scrollIntoView({block:'center',behavior:'smooth'});
  return
 }
 if(session){
  if(!data)return;
  const allowed=ownedParts(p);
  if(!Object.keys(allowed).length)return;
  if(Object.keys(allowed).length<Object.keys(p).length)toast('Примерены только собранные вещи');
  p={...worn(),...allowed}
 }
 following=false;parts={...p};draftAvailable=true;persist();draw();
 if(matchMedia('(max-width:940px)').matches)$('sample').scrollIntoView({block:'center',behavior:'smooth'})
}
function available(id){
 if(own(id)?.equipped)return 'Надето';
 if(own(id))return 'В инвентаре';
 if(shop(id))return shop(id).price+' ешек';
 return data?'Только примерка':'Примерка'
}
function preview(){
 if(page==='catalog')return browsePreview();
 const actual=worn(),changed=!!data&&!compare(actual,parts);
 animate(parts);
 $('setTitle').textContent=(data&&!changed?'Сейчас в чате':'Примерка')+(match(parts)?' · '+match(parts).name:'');
 $('equipment').hidden=!data;
 $('equipment').replaceChildren();
 if(data){
 const head=el('div','','row');
 head.append(el('h2','Сейчас надето'),el('span',Object.keys(actual).length+' из 5'));
 $('equipment').append(head);
 for(const k of slots){
 const id=actual[k],previewId=parts[k],row=el('div','','slotRow');
 const pick=btn('',()=>chooseMode('mine',k),'slotPick');
 pick.append(el('span',labels[k]),el('strong',id?title(id):'Пусто'));
 if(previewId&&id!==previewId)pick.append(el('em','→ '+title(previewId)+' · '+available(previewId)));
 row.append(pick);
 if(id){const remove=btn('Снять',()=>transact(id,'remove'),'quiet');remove.disabled=applying;remove.setAttribute('aria-label','Снять «'+title(id)+'»');row.append(remove)}
 else row.append(btn('Выбрать',()=>chooseMode('mine',k),'quiet'));
 $('equipment').append(row)
 }
 }
 const ids=Object.values(parts).filter(Boolean),list=ids.filter(i=>own(i)&&!own(i).equipped);
 $('apply').hidden=!data||!list.length;$('apply').disabled=applying;
 $('apply').textContent='Надеть из инвентаря · '+list.length;
 $('reset').textContent=data?'Вернуть надетое':'Сбросить';
 $('reset').disabled=!!data&&!changed;
 $('draft').hidden=!data||!draftAvailable||!following||!draft.parts||!Object.keys(ownedParts(draft.parts)).length||compare(actual,{...actual,...ownedParts(draft.parts)});
 const missing=ids.some(i=>!art(i));
 $('hint').textContent=(missing?'Для части предметов нет изображения. ':'')+(data?(changed?'Стрелкой отмечена примерка. Изменения появятся в чате после нажатия «Надеть».':'Выбери предмет в гардеробе или нажми на нужное место в списке.'):'Войди по коду, чтобы увидеть свои вещи и цены. Примерять можно без входа.');
}
function draw(){
 const browsing=page==='catalog';
 $('pageTitle').textContent=browsing?'Каталог оформлений':page==='saved'?'Мои сборки':'Оформление чата';
 $('offers').hidden=!browsing;
 $('save').parentElement.hidden=browsing;
 $('replay').hidden=!browsing&&!!session&&!data;
 if(browsing){for(const key of ['equipment','draft','apply'])$(key).hidden=true}
 if(!browsing&&session&&!data){
  $('modes').hidden=$('tabs').hidden=$('ownedLabel').hidden=$('equipment').hidden=$('apply').hidden=$('draft').hidden=true;
  $('cards').replaceChildren(el('p','Жду инвентарь от Pulse…','empty'));
  $('count').textContent='';if($('sample').firstElementChild)fx.remove($('sample').firstElementChild);shownKey='';$('sample').replaceChildren();$('setTitle').textContent='Подключение';$('hint').textContent='';$('save').disabled=$('reset').disabled=true;
  return
 }
 $('save').disabled=false;
 if(!browsing&&data){
  if(!['mine','shop','sets'].includes(mode))mode='mine';
  parts=following?worn():{...worn(),...ownedParts(parts)};
 }
 preview();
 const saved=page==='saved',sets=(browsing?browseMode==='sets':!data?mode!=='all':mode==='sets')||saved,query=$('search').value.trim().toLowerCase();
 const all=new Map(items);
 for(const i of [...(data?.owned||[]),...(data?.shop||[])])all.set(i.id,{...i,slot:i.slotKey});
 const modes=browsing?{sets:'Коллекции',all:'Предметы'}:data?{mine:'Мои вещи',shop:'Магазин',sets:'Коллекции'}:{sets:'Коллекции',all:'Каталог'};
 const collections=data&&!browsing?catalog.sets.filter(i=>Object.keys(ownedParts(i.parts)).length):catalog.sets;
 const group=browsing?browseMode:data?mode:mode==='all'?'all':'sets';
 const selectedSlot=browsing?browseSlot:tab;
 const pool=[...all.values()].filter(i=>group==='mine'?own(i.id):group==='shop'?shop(i.id):true);
 $('modes').hidden=saved;
 $('modes').replaceChildren(...Object.entries(modes).map(([k,v])=>{
 const count=k==='mine'?data.owned?.length:k==='shop'?data.shop?.length:k==='sets'?collections.length:all.size;
 const b=btn(v+' '+(count??0),()=>chooseMode(k));b.setAttribute('aria-pressed',k===group);return b}));
 $('tabs').hidden=sets;
 $('tabs').replaceChildren(...['all',...slots].map(k=>{
 const b=btn((labels[k]||'Все')+' '+(k==='all'?pool.length:pool.filter(i=>i.slot===k).length),()=>{if(browsing)browseSlot=k;else tab=k;draw()});
 b.setAttribute('aria-pressed',k===selectedSlot);return b
 }));
 $('ownedLabel').hidden=saved||group!=='shop'||!data;
 $('owned').checked=onlyAffordable;
 document.querySelector('.shelf h2').textContent=saved?'Мои сборки':browsing?'Все оформления':!data?'Примерочная':group==='shop'?'Магазин':'Гардероб';
 const fits=i=>i.name.toLowerCase().includes(query)||(i.parts&&Object.values(i.parts).some(id=>title(id).toLowerCase().includes(query)));
 const rank=i=>own(i.id)?.equipped?0:own(i.id)?1:shop(i.id)?2:3;
 const score=i=>Object.values(i.parts).filter(own).length;
 let rows=sets?[...(saved?looks:collections)]:pool.filter(i=>(selectedSlot==='all'||selectedSlot===i.slot)&&(group!=='shop'||!onlyAffordable||i.price<=budget()));
 rows=rows.filter(fits);
 if(!sets)rows.sort((a,b)=>rank(a)-rank(b)||slots.indexOf(a.slot)-slots.indexOf(b.slot)||(a.price||0)-(b.price||0));
 else if(data&&!saved)rows.sort((a,b)=>score(b)-score(a));
 $('count').textContent=(saved?'Сохранено здесь':group==='mine'?'В инвентаре':group==='shop'?'В продаже':'Найдено')+' · '+rows.length;
 const cards=$('cards');cards.replaceChildren();
 if(!rows.length){
 const empty=el('div','','empty');empty.append(el('p',saved&&!looks.length?'Сохрани первую сборку в мастерской.':group==='mine'&&!query?'В этой категории пока нет вещей.':'Здесь пока ничего нет.'));
 if(!saved)empty.append(data&&!browsing?(group==='mine'?btn('В магазин',()=>chooseMode('shop',tab)):btn('К моим вещам',()=>chooseMode('mine'))):btn('В каталог',()=>chooseMode('all')));cards.append(empty)
 }

 for(const i of rows){
 const base=browsing?browse:parts,p=i.parts||{...base,[i.slot]:i.id},active=compare(p,base),equipped=data&&(i.parts?compare(p,worn()):own(i.id)?.equipped);
 const wrap=el('article','','itemCard'),n=btn('',()=>tryOn(p),'tile');
 n.setAttribute('aria-pressed',active);const blocked=!browsing&&data&&(!sets?!own(i.id):!score(i));
 if(blocked){n.disabled=true;n.classList.add('readOnly')}
 else n.title='Примерить «'+i.name+'»';
 const m=el('div','','mini');
 if(i.parts)m.append(sample(data&&!browsing?ownedParts(p):p,true));
 else if(art(i.id)){
  m.classList.add('single',i.slot);
  const swatch=sample({[i.slot]:i.id},true);
  if(i.slot==='name')swatch.querySelector('.chat-name').textContent=$('nick').value.slice(0,14)||'Темыч';
  if(i.slot==='text')swatch.querySelector('.chat-text').textContent='Привет, чат!';
  m.append(swatch);
  if(i.id.startsWith('gold:'))m.append(el('small','ЗОЛОТО','foil'));
 }else m.append(el('span','Без предпросмотра'));
 const desc=i.parts?(data?'Собрано '+score(i)+' из '+Object.keys(p).length:'5 предметов'):labels[i.slot]+(i.copies>1?' ×'+i.copies:'')+(i.rarity?' · '+i.rarity:'');
 const line=el('div','','itemLine');line.append(el('strong',i.name));
 if(equipped)line.append(el('b','Надето','worn'));
 else if(!sets&&own(i.id))line.append(el('b','Моё','mine'));
 else if(active)line.append(el('b','Примерка','tested'));
 n.append(m,line,el('span',desc));wrap.append(n);
 if(!browsing&&sets&&data&&score(i)>0&&score(i)<Object.keys(p).length)wrap.append(btn('Примерить собранное',()=>tryOn(p),'itemAction'));
 if(saved)wrap.append(btn('Удалить',()=>{if(confirm('Удалить сборку «'+i.name+'» с этого устройства?')){looks=looks.filter(x=>x!==i);write(localStorage,'looks',looks);draw()}},'quiet'));
 else if(!sets&&data){
 let action;
 if(browsing&&own(i.id))action=el('span',available(i.id),'availability');
 else if(own(i.id))action=btn(equipped?'Снять':'Надеть',()=>transact(i.id,equipped?'remove':'equip'),'itemAction');
 else if(shop(i.id))action=priceButton(shop(i.id));
 else if(browsing)action=el('span','Не продаётся','availability');
 if(action){if(action.tagName==='BUTTON')action.disabled||=applying;wrap.append(action)}
 }
 cards.append(wrap)
 }
}
async function transact(id,kind){
 if(!session||applying||!data)return;
 const user=session,offer=shop(id),entry=own(id);
 if(kind==='buy'&&(!offer||!confirm('Купить «'+offer.name+'» за '+offer.price+' ешек?')))return;
 if(kind!=='buy'&&!entry)return;
 applying=true;draw();
 try{
 const body=kind==='remove'?{action:'command',control:'design-remove',fields:[entry.slotKey]}:{action:kind,design:id,price:offer?.price};
 const r=await call('/action',user.key,{...body,requestId:crypto.randomUUID()});
 if(session!==user)return;
 if(kind!=='buy'&&['equipped','reply'].includes(r.status))following=true;
 await sync(true);
 if(user!==session)return;
 const ok=kind==='buy'?own(id):kind==='remove'?!own(id)?.equipped:own(id)?.equipped;
 toast(ok?(kind==='buy'?'В инвентаре · ':kind==='remove'?'Снято · ':'Надето · ')+title(id):r.text||({slow_down:'Подожди секунду и повтори',insufficient:'Не хватает ешек',priceChanged:'Цена изменилась. Проверь её ещё раз.'})[r.status]||'Обнови инвентарь для проверки')
 }catch{toast('Не удалось подтвердить действие. Проверь инвентарь.')}
 finally{applying=false;draw()}
}

function modal(t,...nodes){$('heading').textContent=t;$('body').replaceChildren(...nodes);$('modal').showModal()}
$('closeModal').onclick=()=>$('modal').close();
$('nick').oninput=$('message').oninput=()=>{persist();preview()};
$('search').oninput=draw;
$('owned').onchange=()=>{onlyAffordable=$('owned').checked;draw()};
$('draft').onclick=()=>tryOn(draft.parts);
$('reset').onclick=()=>{if(data)return current();parts={...catalog.sets[0].parts};$('search').value='';persist();draw()};
$('save').onclick=()=>{
 const input=el('input');input.placeholder='Название сборки';input.maxLength=42;input.value=match(parts)?.name||'Сборка '+(looks.length+1);
 const save=btn('Сохранить',()=>{const name=input.value.trim();if(!name)return input.focus();if(looks.some(i=>i.name===name)&&!confirm('Обновить сборку «'+name+'»?'))return;
 const next=[{name,parts:{...parts}},...looks.filter(i=>i.name!==name)];if(write(localStorage,'looks',next)){looks=next;$('modal').close();draw();toast('Сборка сохранена в этом браузере')}},'gold');
 input.onkeydown=e=>{if(e.key==='Enter')save.click()};modal('Сохранить сборку',el('p','Ник и сообщение останутся в примерочной.'),input,save);input.select()
};
$('info').onclick=()=>modal('Как это работает',el('p','Выбери коллекцию и меняй отдельные элементы. Кнопка «Повторить анимацию» запускает эффект ещё раз. В эфире масштаб, эффекты и шрифты могут отличаться.'),el('p','Текст, ник и подборки остаются в браузере. Вход по коду открывает твой инвентарь и действия виджета, когда Pulse у Темыча запущен.'),el('p','Сессия действует до 30 дней в этом браузере. Нажми на ник, чтобы выйти.'),btn('Очистить локальные данные',()=>{if(confirm('Удалить примерку и все сборки на этом устройстве?')){localStorage.removeItem('forest:looks');localStorage.removeItem('forest:draft');location.reload()}}));
async function call(path,key,body){
 const r=await fetch(api+path,{method:path==='/state'?'GET':'POST',headers:{...(key?{Authorization:'Bearer '+key}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
 if(r.status===401)return {status:'expired'};return r.json()
}
const sleep=t=>new Promise(resolve=>setTimeout(resolve,t));
function account(){
 if(data&&session&&identity!==session.login){
  identity=session.login;following=true;mode='mine';tab='all';draftAvailable=!!draft.parts;onlyAffordable=false;$('search').value='';
 }
 if(!session&&identity){identity='';mode='sets';tab='all';following=true;onlyAffordable=false;parts=draft.parts||{...catalog.sets[0].parts}}

 $('login').textContent=session?'@'+session.login:'Войти по коду';
 $('account').textContent=data?(data.unlimited?'∞ ешек':(data.balance??0)+' ешек'):session?'Нет связи с Pulse':'Локальная примерка';
 draw()
}
let socket,reconnect,backoff=1000,backup,connected=false;
function closeSocket(){
 clearTimeout(reconnect);clearInterval(backup);connected=false;
 if(socket){socket.onclose=null;socket.close();socket=null}
}
function connect(){
 closeSocket();
 if(!session)return;
 const who=session;
 const retry=()=>{
  if(who!==session)return;
  connected=false;
  reconnect=setTimeout(connect,backoff);backoff=Math.min(backoff*2,30000);
  sync();account();
 };
 const watch=()=>{if(!connected&&!document.hidden&&session===who)sync()};
 backup=setInterval(watch,12000);
 try{
 const ws=socket=new WebSocket(api.replace('https:','wss:')+'/site/ws');
 ws.onopen=()=>{if(who===session)ws.send('Bearer '+who.key)};
 ws.onmessage=e=>{
  if(ws!==socket||who!==session)return;
  const d=JSON.parse(e.data);
  connected=true;backoff=1000;
  const next=d.status==='online'&&d.linked?d:null;
  const redraw=JSON.stringify([data?.balance,data?.owned,data?.shop])!==JSON.stringify([next?.balance,next?.owned,next?.shop]) || !data;
  data=next;
  if(redraw)account();
  document.querySelector('#liveBody iframe')?.contentWindow.postMessage({update:d},location.origin)
 };
 ws.onclose=e=>{if(ws!==socket)return;if(e.code===4001){forget();toast('Сессия завершена. Войди снова.')}else retry()};
 }catch{retry()}
}
function forget(){
 closeSocket();session=data=null;localStorage.removeItem('forest:session');sessionStorage.removeItem('forest:session');
 $('owned').checked=false;$('liveBody').replaceChildren();account();if(page==='live')panel()
}
async function exit(all=false){
 const old=session;if(!old)return;
 try{
 const d=await call(all?'/site/revoke':'/site/logout',old.key);
 if(!['ok','expired'].includes(d.status))throw Error();
 if(session===old)forget();
 toast(d.status==='expired'?'Сессия уже истекла':all?'Все устройства отключены':'Ты вышел')
 }catch{
 if(all){toast('Нет ответа Pulse. Выход со всех устройств не подтверждён.');return}
 forget();toast('Выход только в этом браузере. Pulse недоступен.')
 }
}
async function sync(force=false){
 if(!session||(connected&&force!==true))return;
 const who=session;
 let d;try{d=await call('/state',who.key)}catch{}
 if(who!==session||(connected&&force!==true))return;
 if(d?.status==='expired'){forget();toast('Войди снова');return}
 data=d?.status==='online'&&d.linked?d:null;account()
}
$('modal').onclose=()=>{job++;if(pair){call('/site/logout',pair).catch(()=>{});pair=null}};
function enter(d){
 pair=null;
 session={key:d.key,login:d.login,expires:d.expires};write(localStorage,'session',session);
 if($('modal').open)$('modal').close();
 if(!draft.nick){$('nick').value=d.login}
 if(page==='live')panel();else if(page==='catalog'&&!stayInCatalog)select('studio');
 account();connect();toast('Вход выполнен · @'+session.login)
}
async function login(){
 if(session){
 modal('@'+session.login,el('p',connected?'Обновления в реальном времени':'Повторное подключение к Pulse…'),
 el('p','Сборки останутся в этом браузере.'),btn('Выйти',()=>{$('modal').close();exit()}),btn('Выйти на всех устройствах',()=>{$('modal').close();exit(true)}));return
 }
 const id=++job,msg=el('p','Получаю код…');modal('Вход по коду',msg);
 try{
 const d=await call('/site/pair');if(id!==job)return;
 if(d.status!=='waiting')throw Error();
 pair=d.key;
 const end=Date.now()+180000;
 msg.textContent='Отправь свой код одним из способов. Доступ к аккаунту Twitch выдавать не нужно.';
 const box=$('body'),timer=el('p'),warn=el('p','Используй только код из своего браузера. Вход откроет доступ к расходованию ешек на 30 дней.');
 function line(title,value){
 const row=el('div','','copyRow'),copy=btn('Копировать',async()=>{try{await navigator.clipboard.writeText(value);copy.textContent='Готово'}catch{copy.textContent='Выдели код'}});
 row.append(el('code',value,'code'),copy);box.append(el('p',title),row)
 }
 line('В чат Twitch у Темыча','вход '+d.code);
 line('В личку Telegram- или Discord-боту с привязкой к Twitch',d.code);
 const tg=el('a','Telegram ↗'),tw=el('a','Twitch ↗');
 tg.href='https://t.me/ThisTemichBot';tw.href='https://www.twitch.tv/thistemich/chat';
 for(const a of [tw,tg]){a.rel='noopener noreferrer';a.target='_blank';box.append(a)}
 box.append(timer,warn);
 while(id===job&&Date.now()<end){
 const left=Math.ceil((end-Date.now())/1000);
 timer.textContent='Жду подтверждения · '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
 await sleep(2200);if(id!==job)return;
 let r;try{r=await call('/site/claim',pair)}catch{continue}
 if(id!==job)return;
 if(r.status==='ok'){enter(r);return}
 if(r.status==='expired')break;
 }
 if(id===job)box.replaceChildren(el('p','Код истёк. Закрой окно и получи новый.'))
 }catch{if(id===job)$('body').replaceChildren(el('p','Pulse недоступен. Если Chrome запросил доступ к локальной сети, проверь разрешение сайта. Примерка работает без подключения.'))}
}
async function magic(){
 const key=new URLSearchParams(location.hash.slice(1)).get('ticket');
 if(!key)return false;
 history.replaceState(null,'',location.pathname);
 if(!/^[a-zA-Z0-9_-]{43}=$/.test(key))return false;
 try{
 const d=await call('/site/claim',key);
 if(d.status==='ok'){enter(d);return true}
 toast('Ссылка уже использована или истекла. Запроси новую в боте.')
 }catch{toast('Нет связи с Pulse. Попробуй открыть ссылку ещё раз.')}
 return false
}
window.addEventListener('storage',e=>{if(e.key==='forest:session')location.reload()});

$('login').onclick=()=>{stayInCatalog=false;login()};
$('apply').onclick=async()=>{
 const list=Object.values(parts).filter(id=>own(id)&&!own(id).equipped);
 if(applying||!session||!list.length||!confirm('Надеть в чате Twitch без покупки?\n'+list.map(i=>items.get(i).name).join(', ')))return;
 const user=session;applying=true;preview();let count=0;
 try{for(const id of list){if(user!==session)break;const d=await call('/action',user.key,{action:'equip',design:id,requestId:crypto.randomUUID()});if(d.status!=='equipped')break;count++;if(count<list.length)await sleep(800)}}
 catch{}finally{applying=false;await sync(true);draw();toast('Надето '+count+' из '+list.length+(count<list.length?'. Проверь инвентарь.':''))}
};
function panel(){
 const body=$('liveBody');body.replaceChildren();
 if(!session){body.append(el('p','Войди, чтобы открыть баланс, покупки, игры, голосования и чат.'),btn('Войти по коду',login,'gold'));return}
 const f=el('iframe');f.title='Виджет Twitch Pulse';f.src='panel.html?v=3';body.append(f)
}
window.addEventListener('message',e=>{const f=document.querySelector('iframe');if(!f||e.origin!==location.origin||e.source!==f.contentWindow||!session)return;if(['mine','shop','sets'].includes(e.data?.wardrobe)){select('studio');chooseMode(e.data.wardrobe);document.querySelector('.shelf').scrollIntoView({behavior:'smooth'});return}if(e.data?.ready)e.source.postMessage({session:session.key},location.origin);if(e.data?.expired)forget()});
function select(key){
 page=key;$('work').hidden=key==='live';$('panel').hidden=key!=='live';$('search').value='';
 for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',b.id===key);
 if(key==='live')panel();else{$('liveBody').replaceChildren();account();sync()}
}
for(const b of document.querySelectorAll('nav button'))b.onclick=()=>select(b.id);
$('jumpShelf').onclick=()=>document.querySelector('.shelf').scrollIntoView({behavior:'smooth'});
if(session&&session.expires<=Date.now())forget();
select(session?'studio':'catalog');magic().then(done=>{if(!done)connect()});window.addEventListener('online',sync);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&page!=='live')sync()})

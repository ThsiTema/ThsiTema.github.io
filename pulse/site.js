'use strict';
const $=id=>document.getElementById(id),api='https://desktop-lh488fg.tailb4aae4.ts.net:8443',labels={sets:'Коллекции',frame:'Рамка',background:'Фон',name:'Ник',text:'Текст',charm:'Талисман'},items=new Map(catalog.items.map(i=>[i.id,i]));
const el=(tag,t='',cls='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=t;return n};
const btn=(t,f,cls)=>{const n=el('button',t,cls);n.onclick=f;return n};
function read(store,k,d){try{return JSON.parse(store.getItem('forest:'+k))??d}catch{return d}}
function write(store,k,v){try{store.setItem('forest:'+k,JSON.stringify(v));return true}catch{toast('Браузер запретил сохранение');return false}}
let draft=read(localStorage,'draft',{}),looks=read(localStorage,'looks',[]),tab='sets',page='studio',session=read(localStorage,'session',null),data=null,pair=null,job=0,toastTimer,applying=false;
let parts=draft.parts||{...catalog.sets[0].parts};
$('nick').value=draft.nick??'forest_ranger';$('message').value=draft.message??'Всем привет! Как ваши дела?';
const persist=()=>write(localStorage,'draft',{parts,nick:$('nick').value,message:$('message').value});
const own=id=>data?.owned?.find(i=>i.id===id);
const match=p=>catalog.sets.find(s=>Object.keys(s.parts).every(k=>s.parts[k]===p[k]));
function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4200)}
function sample(p,mini=false){
 const b=el('div','','bubble');
 for(const [k,c] of Object.entries({background:'slot-background',frame:'slot-frame',name:'name',text:'text',charm:'slot-charm'})){
 const n=el('span',k==='name'?(mini?'Темыч':$('nick').value||'Зритель'):k==='text'?(mini?'Привет, чат!':$('message').value||'Привет!'):'','chat-'+c);
 if(items.get(p[k])?.slot===k)n.dataset.item=p[k];b.append(n)}
 return b
}
function preview(){
 $('sample').replaceChildren(sample(parts));$('setTitle').textContent=match(parts)?.name||'Своя сборка';
 const ids=Object.values(parts),available=ids.filter(i=>own(i)&&!own(i).equipped);
 $('apply').hidden=!data||!available.length;$('apply').disabled=applying;
 $('apply').textContent='Надеть доступные предметы · '+available.length;
 $('hint').textContent=data?'В инвентаре '+ids.filter(own).length+' из '+ids.length+'. Покупки доступны в панели эфира.':'Примерка видна только тебе. Сборки сохраняются в этом браузере.';
}
function draw(){
 preview();
 $('tabs').hidden=page==='saved';$('ownedLabel').hidden=!data||page==='saved';
 $('tabs').replaceChildren(...Object.entries(labels).map(([key,v])=>{const n=btn(v,()=>{tab=key;$('search').value='';draw()});n.setAttribute('aria-pressed',key===tab);return n}));
 const saved=page==='saved',query=$('search').value.trim().toLowerCase();
 $('cards').replaceChildren();document.querySelector('.shelf h2').textContent=saved?'Мои сборки':'Гардероб';
 const rows=(saved?looks:tab==='sets'?catalog.sets:catalog.items.filter(i=>i.slot===tab)).filter(i=>i.name.toLowerCase().includes(query)&&(saved||!data||!$('owned').checked||(i.parts?Object.values(i.parts).every(own):own(i.id))));
 $('count').textContent=(saved?'Сохранено здесь':'Найдено')+' · '+rows.length;
 if(!rows.length)$('cards').append(el('p',saved&&!looks.length?'Собери оформление в мастерской и нажми «Сохранить сборку».':'Ничего не найдено. Попробуй изменить фильтры.','empty'));
 for(const i of rows){
 const p=i.parts||{...parts,[tab]:i.id},active=JSON.stringify(Object.keys(p).sort().map(k=>p[k]))===JSON.stringify(Object.keys(parts).sort().map(k=>parts[k]));
 const n=btn('',()=>{parts={...p};persist();draw()},'tile');n.setAttribute('aria-pressed',active);
 const m=el('div','','mini');m.append(sample(p,true));
 const price=data?.shop?.find(x=>x.id===i.id)?.price;
 const desc=i.parts?(data?'В наличии '+Object.values(p).filter(own).length+' / '+Object.keys(p).length:Object.keys(p).length+' предметов'):own(i.id)?'В инвентаре':price!=null?price+' ешек':data?'Нет в продаже':labels[tab];
 n.append(m,el('strong',i.name),el('span',(active?'✓ Выбрано · ':'')+desc));
 if(saved){const wrap=el('div','','savedCard');wrap.append(n,btn('Удалить',()=>{if(confirm('Удалить сборку «'+i.name+'» с этого устройства?')){looks=looks.filter(x=>x!==i);write(localStorage,'looks',looks);draw()}}));$('cards').append(wrap)}else $('cards').append(n)
 }
}
function modal(t,...nodes){$('heading').textContent=t;$('body').replaceChildren(...nodes);$('modal').showModal()}
$('closeModal').onclick=()=>$('modal').close();
$('nick').oninput=$('message').oninput=()=>{persist();preview()};
$('search').oninput=$('owned').onchange=draw;
$('reset').onclick=()=>{parts={...catalog.sets[0].parts};$('search').value='';persist();draw()};
$('save').onclick=()=>{
 const input=el('input');input.placeholder='Название сборки';input.maxLength=42;input.value=match(parts)?.name||'Сборка '+(looks.length+1);
 const save=btn('Сохранить',()=>{const name=input.value.trim();if(!name)return input.focus();if(looks.some(i=>i.name===name)&&!confirm('Обновить сборку «'+name+'»?'))return;
 const next=[{name,parts:{...parts}},...looks.filter(i=>i.name!==name)];if(write(localStorage,'looks',next)){looks=next;$('modal').close();draw();toast('Сборка сохранена в этом браузере')}},'gold');
 input.onkeydown=e=>{if(e.key==='Enter')save.click()};modal('Сохранить сборку',el('p','Ник и сообщение останутся в примерочной.'),input,save);input.select()
};
$('info').onclick=()=>modal('Как это работает',el('p','Выбери коллекцию и меняй отдельные элементы. Это статичная примерка. В эфире масштаб, эффекты и шрифты могут отличаться.'),el('p','Текст, ник и подборки остаются в браузере. Вход по коду открывает твой инвентарь и действия виджета, когда Pulse у Темыча запущен.'),el('p','Сессия действует до 30 дней в этом браузере. Нажми на ник, чтобы выйти.'),btn('Очистить локальные данные',()=>{if(confirm('Удалить примерку и все сборки на этом устройстве?')){localStorage.removeItem('forest:looks');localStorage.removeItem('forest:draft');location.reload()}}));
async function call(path,key,body){
 const r=await fetch(api+path,{method:path==='/state'?'GET':'POST',headers:{...(key?{Authorization:'Bearer '+key}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
 if(r.status===401)return {status:'expired'};return r.json()
}
const sleep=t=>new Promise(resolve=>setTimeout(resolve,t));
function account(){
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
async function sync(){
 if(!session||connected)return;
 const who=session;
 let d;try{d=await call('/state',who.key)}catch{}
 if(who!==session||connected)return;
 if(d?.status==='expired'){forget();toast('Войди снова');return}
 data=d?.status==='online'&&d.linked?d:null;account()
}
$('modal').onclose=()=>{job++;if(pair){call('/site/logout',pair).catch(()=>{});pair=null}};
function enter(d){
 pair=null;
 session={key:d.key,login:d.login,expires:d.expires};write(localStorage,'session',session);
 if($('modal').open)$('modal').close();
 if(!draft.nick){$('nick').value=d.login;persist()}
 if(page==='live')panel();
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

$('login').onclick=login;
$('apply').onclick=async()=>{
 const list=Object.values(parts).filter(id=>own(id)&&!own(id).equipped);
 if(applying||!session||!list.length||!confirm('Надеть в чате Twitch без покупки?\n'+list.map(i=>items.get(i).name).join(', ')))return;
 const user=session;applying=true;preview();let count=0;
 try{for(const id of list){if(user!==session)break;const d=await call('/action',user.key,{action:'equip',design:id,requestId:crypto.randomUUID()});if(d.status!=='equipped')break;count++;if(count<list.length)await sleep(800)}}
 catch{}finally{applying=false;await sync();toast('Надето '+count+' из '+list.length+(count<list.length?'. Проверь инвентарь.':''))}
};
function panel(){
 const body=$('liveBody');body.replaceChildren();
 if(!session){body.append(el('p','Войди, чтобы открыть баланс, покупки, игры, голосования и чат.'),btn('Войти по коду',login,'gold'));return}
 const f=el('iframe');f.title='Виджет Twitch Pulse';f.src='panel.html?v=2';body.append(f)
}
window.addEventListener('message',e=>{const f=document.querySelector('iframe');if(!f||e.origin!==location.origin||e.source!==f.contentWindow||!session)return;if(e.data?.ready)e.source.postMessage({session:session.key},location.origin);if(e.data?.expired)forget()});
function select(key){
 page=key;$('work').hidden=key==='live';$('panel').hidden=key!=='live';$('search').value='';
 for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',b.id===key);
 if(key==='live')panel();else{$('liveBody').replaceChildren();account();sync()}
}
for(const b of document.querySelectorAll('nav button'))b.onclick=()=>select(b.id);
if(session&&session.expires<=Date.now())forget();
select('studio');magic().then(done=>{if(!done)connect()});window.addEventListener('online',sync);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&page!=='live')sync()})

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
window.founderURLs=new Map();
const exclusive=()=>editions.sets.filter(s=>Object.values(s.parts).every(id=>own(id)));
const setsForViewer=()=>[...exclusive(),...catalog.sets];
const baseId=id=>id?.replace(/^gold:/,'');
const option=id=>own(id)||own('gold:'+baseId(id))||own(baseId(id));
const found=id=>!!option(id)||!!data?.collectedDesigns?.includes(baseId(id));
const score=i=>Object.values(i.parts).filter(found).length;
const complete=i=>score(i)===Object.keys(i.parts).length;
let artRetry=0;
let progressFilter='all',rarities=ranks,loadingArt=false;
const rarity=id=>own(id)?.rarity||shop(id)?.rarity||rarities[baseId(id)]||(id.startsWith('founder-')?'Ограниченное издание':'');
const tag=label=>rarityIcon(label);
function clearEditions(){
 for(const [file,url] of window.founderURLs){
  document.documentElement.style.removeProperty('--'+file.slice(0,-5));URL.revokeObjectURL(url)
 }
 window.founderURLs.clear();artRetry=0;
 browse={...catalog.sets[0].parts};shownKey='';
}
async function editionArt(){
 if(!session||loadingArt||!data||Date.now()<artRetry)return;
 const user=session;
 const files=[...Object.entries(editions.files).filter(([id])=>own(id)).flatMap(([,a])=>a),...exclusive().map(s=>'collection-'+s.id+'-veo.webp')].filter(f=>!window.founderURLs.has(f));
 if(!files.length)return;
 loadingArt=true;artRetry=Date.now()+60000;
 await Promise.allSettled(files.map(async f=>{
  const r=await fetch(api+'/site/art/'+f,{headers:{Authorization:'Bearer '+user.key},credentials:'omit',redirect:'error',signal:AbortSignal.timeout(25000)});
  if(!r.ok)return;
  const blob=await r.blob();
  if(user!==session)return;
  const u=URL.createObjectURL(blob);window.founderURLs.set(f,u);
  document.documentElement.style.setProperty('--'+f.slice(0,-5),'url("'+u+'")')
 }));
 loadingArt=false;
 if(user===session){shownKey='';profileKey='';account()}
}
function progressRow(i){
 const list=el('div','','collectionParts');
 for(const k of slots){
 const id=i.parts[k];if(!id)continue;
 const have=found(id),inBag=option(id);
 const n=el('span',(have?'✓ ':'○ ')+labels[k]+(have&&!inBag?' · выбыл':''),have?'has':'lacks');
 if(rarity(id))n.prepend(tag(rarity(id)));n.title=title(id)+(rarity(id)?' · '+rarity(id):'');list.append(n)
 }
 return list
}
function progressTabs(collections){
 const n=$('progress');n.hidden=false;
 const full=collections.filter(complete).length;
 n.replaceChildren(el('strong','Собрано полностью · '+full+' из '+collections.length));
 const row=el('div');
 for(const [key,label] of [['all','Все'],['full','Собраны'],['partial','В процессе'],['empty','Не начаты']]){
  const b=btn(label,()=>{progressFilter=key;draw()});b.setAttribute('aria-pressed',key===progressFilter);row.append(b)
 }
 n.append(row)
}

let rolling=false,rollKind='roll';
const count=()=>rollKind==='scam'?1:$('rollCount').valueAsNumber;
function quote(){
 const n=count(),price=data?.rollPrices?.[rollKind],cost=price*n;
 const valid=Number.isInteger(n)&&n>=1&&n<=100;
 $('funds').textContent=data?$('account').textContent:'';
 $('types').replaceChildren(...[['roll','Обычная'],['scam','С повышенным шансом']].map(([key,label])=>{
 const b=btn('',()=>{rollKind=key;quote()});
 b.append(el('strong',label),el('span',Number.isFinite(data?.rollPrices?.[key])?data.rollPrices[key]+' Е за крутку':''));
 b.disabled=rolling;b.setAttribute('aria-pressed',key===rollKind);return b
 }));
 $('qty').hidden=rollKind==='scam';
 $('rollCount').disabled=rolling;
 $('counts').replaceChildren(...[1,5,10,25,50,100].map(q=>{
 const b=btn(String(q),()=>{$('rollCount').value=q;quote()});b.setAttribute('aria-pressed',q===n);b.disabled=rolling;return b
 }));
 const odds=rollKind==='scam'&&data?.scamOdds?['Мифический','Легендарный','Реликтовый'].map((name,i)=>name+' '+data.scamOdds[i+3]).join(' · '):'';
 const warning=!session?'Войди, чтобы увидеть баланс и цену.':!Number.isFinite(price)?'Жду цену от Pulse…':!valid?'Выбери от 1 до 100 круток.':cost>budget()?'Не хватает '+(cost-budget())+' ешек':'';
  $('vault').dataset.kind=rollKind;
 $('vaultCaption').textContent=rollKind==='scam'?'Мифические · Легендарные · Реликтовые':'Обычная крутка';
 $('quote').textContent=[warning,odds].filter(Boolean).join(' · ')||(rollKind==='scam'?'Повышен шанс легендарных и реликтовых вещей.':'Количество · '+n+'  /  Стоимость · '+cost+' Е');
 $('spin').textContent=rolling?'Крутится…':!session?'Войти по коду':valid&&Number.isFinite(price)?'Крутить за '+cost+' Е':'Крутить';
 $('spin').disabled=rolling||!!session&&(!valid||!Number.isFinite(price)||cost>budget())
}
$('rollCount').oninput=quote;
$('toItems').onclick=()=>{select('studio');chooseMode('mine')};
function prizeCard(prize){
 const n=el('div','','prize');n.append(el('strong',prize.name),rarityIcon(prize.rarity,prize.rank,prize.golden));return n
}
$('spin').onclick=async()=>{
 if(!session)return login();
 if(rolling||$('spin').disabled)return;
 const user=session,control=rollKind,n=count(),price=data.rollPrices[control];
 if(!await askAction(control==='scam'?'С повышенным шансом':'Крутки · '+n,'Списать '+fmt(price*n)+' ешек?','Крутить')||rolling)return;
 rolling=true;quote();$('prizes').replaceChildren();$('reel').replaceChildren();$('rollTitle').textContent='Запрашиваю результат…';$('rollPage').classList.add('spinning');
 try{
 const d=await call('/action',user.key,{action:'command',control,fields:control==='roll'?[String(n)]:[],price,requestId:crypto.randomUUID()});
 if(session!==user)return;
 if(d.status!=='reveal'||!d.awards?.length){
 $('rollTitle').textContent='Ответ Pulse';
 $('prizes').textContent=d.text||({slow_down:'Подожди секунду.',priceChanged:'Цена изменилась.',insufficient:'Не хватает ешек.',offline:'Гача сейчас недоступна.'})[d.status]||'Проверь инвентарь перед повтором.';
 return
 }
 const prizes=d.awards,win=prizes.reduce((a,b)=>(a.rank||0)>=(b.rank||0)?a:b);
 const reel=el('div','','strip'),pool=d.reel?.length?d.reel:prizes;
 for(let j=0;j<24;j++)reel.append(prizeCard(j===21?win:pool[j%pool.length]));
 $('rollTitle').textContent='Крутка';$('reel').replaceChildren(reel);
 const end=-21*174-82;
 reel.style.transform='translateX('+end+'px)';
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
 const anim=reel.animate([{transform:'translateX(-450px)'},{transform:reel.style.transform}],{duration:2300,easing:'cubic-bezier(.15,.7,.2,1)'});await anim.finished
 }
 if(session!==user)return;
 $('rollTitle').textContent='Выпало · '+prizes.length;
 const counts=new Map();
 for(const prize of prizes){
 const k=JSON.stringify([prize.name,prize.rarity,prize.golden]);
 const entry=counts.get(k)||{prize,total:0};entry.total++;counts.set(k,entry)
 }
 $('prizes').replaceChildren(...[...counts.values()].map(({prize,total})=>prizeCard({...prize,name:prize.name+(total>1?' ×'+total:'')})));
 }catch{if(session===user)$('rollTitle').textContent='Связь прервалась. Проверь инвентарь перед повтором.'}
 finally{rolling=false;$('rollPage').classList.remove('spinning');if(user===session)await sync(true);quote()}
};


const match=p=>setsForViewer().find(s=>Object.keys(s.parts).every(k=>s.parts[k]===baseId(p[k])));
function askAction(heading,detail,label){
 const who=session;
 return new Promise(resolve=>{
  const d=el('dialog','','verifyAction'),a=el('div','','row');
  const cancel=btn('Отмена',()=>d.close()),yes=btn(label,()=>d.close('ok'),'gold');
  a.append(cancel,yes);d.append(el('h2',heading),el('p',detail),a);
  d.onclose=()=>{d.remove();resolve(d.returnValue==='ok'&&who===session)};
  document.body.append(d);d.showModal();cancel.focus()
 })
}
function toast(t){($('inspect').open?$('inspect'):document.body).append($('toast'));$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4200)}
function sample(p,mini=false){
 const b=el('div','','bubble');
 for(const [k,c] of Object.entries({background:'slot-background',frame:'slot-frame',name:'name',text:'text',charm:'slot-charm'})){
 const n=el('span',k==='name'?(mini?'Темыч':$('nick').value||'Зритель'):k==='text'?(mini?'Привет, чат!':$('message').value||'Привет!'):'','chat-'+c);
 if(art(p[k])?.slot===k)n.dataset.item=art(p[k]).id;else if(own(p[k])&&editions.files[p[k]])n.dataset.item=p[k];b.append(n)}
 return b
}
const families={messages:'Сообщения',days:'Дни в чате',earned:'Заработано ешек',spent:'Потрачено ешек',rolls:'Крутки гачи',collection:'Собрано оформлений'};
let achievements=defaultAchievements,badgeDraft=null,badgeBusy=false,progressView='all',profileKey='';
const fmt=n=>Number(n||0).toLocaleString('ru-RU');
const earned=id=>!!data?.profile?.earned?.includes(id);
const tiers=key=>achievements.filter(a=>a.family===key).sort((a,b)=>a.target-b.target);
const badgeById=id=>achievements.find(a=>a.id===id);
const activeIds=()=>data?.badgeState?.active?.map(i=>i.id)||[];
const nameOf=a=>a?.name?.split(' · ').at(-1)||'Значок';
function medal(a){
 const img=el('img');img.src='art/chat-achievement-'+(a?.art||a?.icon||'star')+'.webp';img.alt=nameOf(a);img.title=a?.name||'';img.width=64;img.height=64;return img
}
function attachBadges(b,ids){
 const line=el('div','','badgeLine');
 for(const id of ids){const a=badgeById(id);if(a)line.append(medal(a))}
 b.append(line)
}
function chooseBadge(a){
 if(badgeBusy||!data?.badgeState?.enabled||!data?.profile?.available?.includes(a.id))return;
 const chosen=[...(badgeDraft??activeIds())],limit=data.badgeState.limit??3;
 const index=chosen.findIndex(id=>badgeById(id)?.family===a.family);
 function apply(next){badgeDraft=next;profile()}
 if(index>=0){
   if(chosen[index]===a.id)chosen.splice(index,1);else chosen[index]=a.id;
   apply(chosen)
 }else if(chosen.length<limit)apply([...chosen,a.id]);
 else{
   const list=el('div','','badgeSwap');
   chosen.forEach((id,i)=>{
     const old=badgeById(id),b=btn('',()=>{$('modal').close();chosen[i]=a.id;apply(chosen)},'badgeChoice');
     b.append(medal(old),el('strong',families[old.family]),el('span','Ур. '+old.tier));list.append(b)
   });
   modal('Какой значок заменить?',el('p','Новый значок — '+families[a.family]+' · Ур. '+a.tier),list)
 }
}
function profile(){
 const stat=data?.profile,enabled=data?.badgeState?.enabled&&stat;
 const metrics=stat?.metrics||{},got=achievements.filter(a=>earned(a.id));
 const key=JSON.stringify([session?.login,stat,data?.badgeState,data?.balance,data?.streamStreak,data?.owned?.map(i=>[i.id,i.equipped,i.copies]),data?.collectedDesigns,badgeDraft,badgeBusy,progressView,achievements.length,window.founderURLs.size]);
 if(key===profileKey)return;profileKey=key;
 const user=$('heroName');user.textContent=session?'@'+session.login:'Твой лесной профиль';
 $('heroSubtitle').textContent=!session?'Войди по коду, чтобы увидеть свои награды и оформить сообщения.':!stat?'Жду данные от Pulse…':(data?.streamStreak?.attended?'Этот эфир засчитан':'Прогресс на канале Темыча');
 $('heroAction').textContent=session?'Мой гардероб':'Войти по коду';
 window.atelier?.refresh();
 $('heroAction').onclick=()=>session?select('studio'):login();
 const best=[...got].sort((a,b)=>b.tier/b.tiers-a.tier/a.tiers)[0];
 $('emblem').replaceChildren();if(best)$('emblem').append(medal(badgeById(activeIds()[0])||best));else{const img=el('img');img.src='art/lantern.webp';img.alt='';$('emblem').append(img)}
 $('profileStats').hidden=!stat;
 const sets=setsForViewer(),done=sets.filter(complete).length;
 const cards=[[data?.unlimited?'∞':fmt(data?.balance),'Ешек на счету','coin'],[got.length+' / '+achievements.length,'Достижения','chat-achievement-crown'],[done+' / '+sets.length,'Коллекции','section-design'],[fmt(data?.streamStreak?.current),'Стрик · рекорд '+fmt(data?.streamStreak?.best),'chat-achievement-days-6']];
 $('profileStats').replaceChildren(...cards.map(([n,v,src],idx)=>{
 const c=btn('',()=>{if(idx===2){browseMode='sets';select('catalog');progressFilter='full';draw();$('progress').scrollIntoView({block:'center'})}else if(idx===0){select('studio');chooseMode('shop')}else{progressView='all';profile();window.atelier?.progress(true);$('paths').scrollIntoView({behavior:'smooth'})}},'stat');
 const image=el('img');image.src='art/'+src+'.webp';image.alt='';c.append(image,el('strong',n),el('span',v));return c}));
 $('badgeRoom').hidden=!stat;
 const active=activeIds(),chosen=badgeDraft??active,limit=data?.badgeState?.limit??3;
 const bubble=sample(worn());bubble.querySelector('.chat-name').textContent=session?.login||'Темыч';attachBadges(bubble,chosen);
 $('profileSample').replaceChildren(bubble);
 $('badgeMode').textContent=badgeDraft?'Примерка':({auto:'Автовыбор',off:'Скрыты',selected:'Ручной выбор',pinned:'Ручной выбор'})[data?.badgeState?.mode]||'';
 const available=Object.keys(families).flatMap(tiers).filter(a=>stat?.available?.includes(a.id));
 $('badgeHelp').textContent='Открыто '+available.length+' · По одному значку из серии. Выбери уровень и нажми «Сохранить».';
 $('badgeCount').textContent=(badgeDraft?'Выбрано ':'Надето ')+chosen.length+' из '+limit;
 $('badgeChoices').replaceChildren(...available.map(a=>{
 const b=btn('',()=>chooseBadge(a),'badgeChoice');
 b.title=a.name;b.disabled=badgeBusy||!enabled;b.setAttribute('aria-pressed',chosen.includes(a.id));b.append(medal(a),el('strong',families[a.family]),el('span','Ур. '+a.tier+' · '+(chosen.includes(a.id)?'Снять':'Выбрать')));return b
 }));
 if(!available.length)$('badgeChoices').append(el('p','Здесь появятся все заработанные значки.'));
 $('badgeSave').disabled=!enabled||badgeBusy||!badgeDraft;$('badgeSave').textContent=badgeDraft&&chosen.length===0?'Снять все':'Сохранить';
 $('badgeAuto').disabled=!enabled||badgeBusy||!available.length;
 $('badgeClear').disabled=badgeBusy||!enabled||!active.length&&!chosen.length;
 $('badgeReset').hidden=!badgeDraft;
 $('trophyCount').textContent=stat?got.length+' из '+achievements.length+' открыто':achievements.length+' достижений';
 $('statsFilter').hidden=!stat;
 $('statsFilter').replaceChildren(...Object.entries({all:'Все',open:'Открытые',next:'Ближайшие'}).map(([id,name])=>{
 const b=btn(name,()=>{progressView=id;profile()});b.setAttribute('aria-pressed',id===progressView);return b
 }));
 const grid=$('paths');grid.replaceChildren();
 for(const [k,label] of Object.entries(families)){
 const group=tiers(k);if(!group.length)continue;
 const next=group.find(a=>!earned(a.id)),value=metrics[k]??0;
 const visible=group.filter(a=>progressView==='all'||(progressView==='open'?earned(a.id):a===next));
 if(!visible.length)continue;
 const c=el('article','','path'),top=el('div','','row');
 top.append(el('h3',label),el('strong',stat?fmt(value):group.length+' ур.'));c.append(top);
 const bar=el('progress');bar.max=next?.target||1;bar.value=next?value:1;
 if(stat)c.append(bar,el('p',next?'До «'+nameOf(next)+'» · '+fmt(Math.max(0,next.target-value)):'Открыты все уровни'));
 const line=el('div','','tierLine');
 for(const a of visible){
 const b=btn('',()=>achievementInfo(a),'tier'+(earned(a.id)?' unlocked':a===next&&stat?' nextTier':''));
 b.append(medal(a),el('span',(earned(a.id)?'✓ ':'')+fmt(a.target)));b.title=a.name;line.append(b)
 }
 c.append(line);grid.append(c)
 }
 if(!grid.childElementCount)grid.append(el('p',progressView==='next'?'Все достижения открыты.':'Здесь появятся открытые достижения.'));
}
function achievementInfo(a){
 const img=medal(a);img.className='awardLarge';
 const copy=el('p',families[a.family]+' · '+fmt(data?.profile?.metrics?.[a.family])+' / '+fmt(a.target));
 const badge=el('p',earned(a.id)?'✓ Достижение открыто':'Уровень '+a.tier+' из '+a.tiers);
 if(a.bonus)badge.textContent+=' · +'+fmt(a.bonus)+' Е';
 const nodes=[img,copy,badge];
 if(data?.profile?.available?.includes(a.id))nodes.push(btn((badgeDraft??activeIds()).includes(a.id)?'Снять значок':'Примерить значок',()=>{$('modal').close();chooseBadge(a);window.atelier?.progress(false);$('badgeRoom').scrollIntoView({behavior:'smooth'})},'gold'));
 modal(nameOf(a),...nodes)
}
async function saveBadges(control,ids=[]){
 if(badgeBusy||!session||!data?.badgeState?.enabled)return;
 badgeBusy=true;const who=session;profile();
 try{
 const r=await call('/action',who.key,{action:'command',control,fields:ids.length?[ids.join(' ')]:[],requestId:crypto.randomUUID()});
 if(who!==session)return;
 await sync(true);
 if(who!==session)return;
 const ok=control==='badge-auto'?data?.badgeState?.mode==='auto':control==='badge-clear'?data?.badgeState?.mode==='off':ids.every(id=>activeIds().includes(id))&&ids.length===activeIds().length;
 if(ok)badgeDraft=null;
 toast(ok?'Значки обновлены':r.text||'Не удалось подтвердить выбор. Попробуй ещё раз.')
 }catch{toast('Pulse не ответил. Проверь выбранные значки.')}
 finally{badgeBusy=false;profile()}
}
$('badgeSave').onclick=()=>saveBadges(badgeDraft?.length?'badge-equip':'badge-clear',badgeDraft||[]);
$('badgeClear').onclick=()=>saveBadges('badge-clear');
$('badgeAuto').onclick=()=>saveBadges('badge-auto');
$('badgeReset').onclick=()=>{badgeDraft=null;profile()};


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
 const text=JSON.stringify([p,$('nick').value,$('message').value,page,activeIds()]);
 if(shownKey===text&&!replay)return;
 shownKey=text;
 const old=$('sample').firstElementChild;if(old)fx.remove(old);
 const b=sample(p),set=match(p);if(page!=='catalog')attachBadges(b,activeIds());
 $('sample').replaceChildren(b);
 if(set&&(!set.id.startsWith('founder-')||window.founderURLs.has('collection-'+set.id+'-veo.webp')))fx.update(b,set.id,true,true);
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
  if(rarity(id))pick.append(tag(rarity(id)));
  const product=shop(id);
  if(product&&!own(id))row.append(priceButton(product));
  else if(data)row.append(el('span',option(id)?.equipped?'Надето':option(id)?'✓ Есть':found(id)?'Собрано ранее':'Не продаётся','availability'));
  target.append(row)
 }
 if(!session)target.append(btn('Войти для покупки',()=>{stayInCatalog=true;login()},'gold'));
 $('hint').textContent=set?'Эффект коллекции включается в чате, когда надеты все пять предметов.':'Обычное появление сообщения. Выбери полную коллекцию для её эффекта.';
}
function chooseMode(key,slot='all'){
 $('inspect').close();
 progressFilter='all';
 if(page==='catalog'){browseMode=key;browseSlot=slot}
 else{mode=key;tab=slot}$('search').value='';onlyAffordable=false;
 if(!['catalog','studio'].includes(page))select('studio');else draw();
 if(slot!=='all'&&matchMedia('(max-width:940px)').matches)document.querySelector('.shelf').scrollIntoView({behavior:'smooth'})
}
function current(){
 following=true;parts=worn();draw()
}
function ownedParts(p){
 return Object.fromEntries(Object.entries(p).filter(([slot,id])=>option(id)?.slotKey===slot).map(([slot,id])=>[slot,option(id).id]))
}
function tryOn(p){
 if(['catalog','saved'].includes(page)&&!$('inspect').open)$('inspect').showModal();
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
 if(id&&rarity(id))pick.append(tag(rarity(id)));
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
 const missing=ids.some(i=>!art(i)&&!editions.files[i]);
 $('hint').textContent=(missing?'Для части предметов нет изображения. ':'')+(data?(changed?'Примерка · изменения ещё не применены':''):'Войди по коду, чтобы увидеть свои вещи и цены. Примерять можно без входа.');
}
function draw(){
 const browsing=page==='catalog';
 $('pageTitle').textContent=browsing?'Каталог':page==='saved'?'Мои сборки':'Гардероб';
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
 const collections=setsForViewer().filter(i=>browsing||!data||score(i)>0);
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

 let rows=sets?[...(saved?looks:collections)]:pool.filter(i=>(selectedSlot==='all'||selectedSlot===i.slot)&&(group!=='shop'||!onlyAffordable||i.price<=budget()));
 $('progress').hidden=true;
 if(sets&&!saved&&data){
  progressTabs(collections);
  rows=rows.filter(i=>progressFilter==='all'||(progressFilter==='full'?complete(i):progressFilter==='empty'?!score(i):score(i)>0&&!complete(i)))
 }
 rows=rows.filter(fits);
 if(!sets)rows.sort((a,b)=>Number(b.id.startsWith('founder-'))-Number(a.id.startsWith('founder-'))||rank(a)-rank(b)||slots.indexOf(a.slot)-slots.indexOf(b.slot)||(a.price||0)-(b.price||0));
 else if(data&&!saved)rows.sort((a,b)=>Number(b.id.startsWith('founder-'))-Number(a.id.startsWith('founder-'))||score(b)-score(a));
 $('count').textContent=(saved?'Сохранено здесь':group==='mine'?'В инвентаре':group==='shop'?'В продаже':'Найдено')+' · '+rows.length;
 const cards=$('cards');cards.replaceChildren();
 window.stageView?.gallery(rows,sets);
 if(!rows.length){
 const empty=el('div','','empty');empty.append(el('p',saved&&!looks.length?'Сохрани первую сборку в мастерской.':group==='mine'&&!query?'В этой категории пока нет вещей.':'Здесь пока ничего нет.'));
 if(saved)empty.append(btn('Создать сборку',()=>select('studio'),'gold'));else empty.append(data&&!browsing?(group==='mine'?btn('В магазин',()=>chooseMode('shop',tab)):btn('К моим вещам',()=>chooseMode('mine'))):btn('В каталог',()=>chooseMode('all')));cards.append(empty)
 }

 for(const i of rows){
 const base=browsing?browse:parts,p=i.parts||{...base,[i.slot]:i.id},active=compare(p,base),equipped=data&&(i.parts?Object.entries(p).every(([k,id])=>baseId(worn()[k])===baseId(id)):own(i.id)?.equipped);
 const wrap=el('article','','itemCard'),n=btn('',()=>tryOn(p),'tile');
 n.setAttribute('aria-pressed',active);const blocked=!browsing&&data&&(!sets?!own(i.id):!Object.keys(ownedParts(i.parts)).length);
 if(blocked){n.disabled=true;n.classList.add('readOnly')}
 else n.title='Примерить «'+i.name+'»';
 const m=el('div','','mini');
 if(i.parts)m.append(sample(data&&!browsing?ownedParts(p):p,true));
 else if(art(i.id)||editions.files[i.id]){
  m.classList.add('single',i.slot);
  const swatch=sample({[i.slot]:i.id},true);
  if(i.slot==='name')swatch.querySelector('.chat-name').textContent=$('nick').value.slice(0,matchMedia('(max-width:650px)').matches?7:14)||'Темыч';
  if(i.slot==='text')swatch.querySelector('.chat-text').textContent='Привет, чат!';
  m.append(swatch);
  
 }else m.append(el('span','Без предпросмотра'));
 const desc=i.parts?(data?'Собрано '+score(i)+' из '+Object.keys(p).length:'5 предметов'):labels[i.slot]+(i.copies>1?' ×'+i.copies:'');
 const line=el('div','','itemLine');line.append(el('strong',i.name));
 if(equipped)line.append(el('b','Надето','worn'));
 else if(!sets&&own(i.id))line.append(el('b','Моё','mine'));
 else if(active&&!browsing)line.append(el('b','Примерка','tested'));
 n.append(m,line,el('span',desc));
 if(!sets&&rarity(i.id))n.append(tag(rarity(i.id)));
 if(sets&&data){
  if(i.id?.startsWith('founder-'))n.append(tag('Ограниченное издание'));
  if(complete(i))n.append(el('span','✓ Собрано полностью','completeSet'));
  n.append(progressRow(i))
 }
 wrap.append(n);
 if(!browsing&&sets&&data&&!blocked&&Object.keys(ownedParts(i.parts)).length<Object.keys(p).length)wrap.append(btn('Примерить собранное',()=>tryOn(p),'itemAction'));
 if(saved)wrap.append(btn('Удалить',async()=>{if(await askAction(i.name,'Удалить сборку с этого устройства?','Удалить')){looks=looks.filter(x=>x!==i);write(localStorage,'looks',looks);draw()}},'quiet'));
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
 if(kind==='buy'&&(!offer||!await askAction(offer.name,'Списать '+fmt(offer.price)+' ешек?','Купить')||applying))return;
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
 const save=btn('Сохранить',async()=>{const name=input.value.trim();if(!name)return input.focus();if(looks.some(i=>i.name===name)&&!await askAction(name,'Заменить сохранённую сборку?','Заменить'))return;
 const next=[{name,parts:{...parts}},...looks.filter(i=>i.name!==name)];if(write(localStorage,'looks',next)){looks=next;$('modal').close();draw();toast('Сборка сохранена в этом браузере')}},'gold');
 input.onkeydown=e=>{if(e.key==='Enter')save.click()};modal('Сохранить сборку',el('p','Ник и сообщение останутся в примерочной.'),input,save);input.select()
};
$('info').onclick=()=>modal('Как это работает',el('p','Выбери коллекцию и меняй отдельные элементы. Кнопка «Повторить анимацию» запускает эффект ещё раз. В эфире масштаб, эффекты и шрифты могут отличаться.'),el('p','Текст, ник и подборки остаются в браузере. Вход по коду открывает твой инвентарь и действия виджета, когда Pulse у Темыча запущен.'),el('p','Сессия действует до 30 дней в этом браузере. Нажми на ник, чтобы выйти.'),btn('Очистить локальные данные',()=>{if(confirm('Удалить примерку и все сборки на этом устройстве?')){localStorage.removeItem('forest:looks');localStorage.removeItem('forest:draft');location.reload()}}));
async function call(path,key,body){
 const r=await fetch(api+path,{method:['/state','/site/rarities','/site/hub'].includes(path)?'GET':'POST',headers:{...(key?{Authorization:'Bearer '+key}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
 if(r.status===401)return {status:'expired'};return r.json()
}
const sleep=t=>new Promise(resolve=>setTimeout(resolve,t));
function account(){
 editionArt();
 if(data&&session&&identity!==session.login){
  identity=session.login;following=true;mode='mine';tab='all';draftAvailable=!!draft.parts;onlyAffordable=false;$('search').value='';
 }
 if(!session&&identity){identity='';mode='sets';tab='all';following=true;onlyAffordable=false;parts=draft.parts||{...catalog.sets[0].parts}}

 $('login').textContent=session?'@'+session.login:'Войти по коду';
 $('account').textContent=data?(data.unlimited?'∞ ешек':(data.balance??0)+' ешек'):session?'Нет связи с Pulse':'Локальная примерка';
 window.forestHub?.update();
 if(page==='orders'||page==='leaders')return;
 if(page==='profile'){profile();return}if(page==='gacha'){quote();return}if(page!=='live')draw()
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
  const redraw=JSON.stringify([data?.balance,data?.owned,data?.shop,data?.collectedDesigns,data?.rollPrices,data?.purchaseLimit,data?.profile,data?.badgeState,data?.streamStreak])!==JSON.stringify([next?.balance,next?.owned,next?.shop,next?.collectedDesigns,next?.rollPrices,next?.purchaseLimit,next?.profile,next?.badgeState,next?.streamStreak]) || !data;
  data=next;
  if(redraw)account();else window.forestHub?.update();
  document.querySelector('#liveBody iframe')?.contentWindow.postMessage({update:d},location.origin)
 };
 ws.onclose=e=>{if(ws!==socket)return;if(e.code===4001){forget();toast('Сессия завершена. Войди снова.')}else retry()};
 }catch{retry()}
}
function forget(){
 closeSocket();clearEditions();badgeDraft=null;profileKey='';session=data=null;$('reel').replaceChildren();$('prizes').replaceChildren();localStorage.removeItem('forest:session');sessionStorage.removeItem('forest:session');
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
 if(page==='live')panel();else if(page==='catalog'&&!stayInCatalog)select('profile');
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
 if(applying||!session||!list.length||!await askAction('Надеть в чате Twitch?',list.map(title).join(', '),'Надеть'))return;
 const user=session;applying=true;preview();let count=0;
 try{for(const id of list){if(user!==session)break;const d=await call('/action',user.key,{action:'equip',design:id,requestId:crypto.randomUUID()});if(d.status!=='equipped')break;count++;if(count<list.length)await sleep(800)}}
 catch{}finally{applying=false;await sync(true);draw();toast('Надето '+count+' из '+list.length+(count<list.length?'. Проверь инвентарь.':''))}
};
function panel(){
 const body=$('liveBody');body.replaceChildren();
 if(!session){body.append(el('p','Войди, чтобы открыть баланс, покупки, игры, голосования и чат.'),btn('Войти по коду',login,'gold'));return}
 const f=el('iframe');f.title='Виджет Twitch Pulse';f.src='panel.html?v=12';body.append(f)
}
window.addEventListener('message',e=>{const f=document.querySelector('iframe');if(!f||e.origin!==location.origin||e.source!==f.contentWindow||!session)return;if(['profile','orders'].includes(e.data?.wardrobe)){select(e.data.wardrobe);return}if(['mine','shop','sets'].includes(e.data?.wardrobe)){select('studio');chooseMode(e.data.wardrobe);document.querySelector('.shelf').scrollIntoView({behavior:'smooth'});return}if(e.data?.ready)e.source.postMessage({session:session.key},location.origin);if(e.data?.expired)forget()});
function select(key){
 window.stageView?.leave(key);window.atelier?.page(key);
 const hub=['orders','leaders'].includes(key);
 $('hub').hidden=!hub;
 document.body.dataset.page=key;
 if(page!==key){window.scrollTo(0,0);window.forestHub?.enter(key)}
 progressFilter='all';page=key;$('person').hidden=key!=='profile';$('rollPage').hidden=key!=='gacha';$('work').hidden=hub||key==='live'||key==='gacha'||key==='profile';$('panel').hidden=key!=='live';$('search').value='';
 for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',b.id===key);
 if((hub||['live','gacha','profile'].includes(key))&&$('sample').firstElementChild){fx.remove($('sample').firstElementChild);shownKey=''}
 if(key==='live')panel();else{$('liveBody').replaceChildren();account();sync()}
}
for(const b of document.querySelectorAll('nav button'))b.onclick=()=>select(b.id);
$('jumpShelf').onclick=()=>document.querySelector('.shelf').scrollIntoView({behavior:'smooth'});
if(session&&session.expires<=Date.now())forget();
select('profile');magic().then(done=>{if(!done)connect()});window.addEventListener('online',sync);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&page!=='live')sync()})

call('/site/rarities').then(d=>{if(d.status==='ok'){rarities=d.items||ranks;achievements=d.achievements||defaultAchievements;profileKey='';account()}}).catch(()=>{});

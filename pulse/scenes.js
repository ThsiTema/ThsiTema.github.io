'use strict';
(()=>{
 const vista=document.querySelector('.vista'),stage=el('div','','showpiece'),reduce=matchMedia('(prefers-reduced-motion:reduce)');
 vista.append(stage);
 let current='',painted=null,token='';
 const clean=()=>{if(painted){fx.remove(painted);painted=null}};
 function gallery(rows,sets){
  const saved=page==='saved',catalog=page==='catalog';
  if(!saved&&!catalog)return;
  const lineup=sets?rows:[],keys=lineup.map(i=>i.id||i.name);
  const drawEntry=(i,delta=0)=>{
   clean();stage.replaceChildren();
   const entry=lineup[i];
   if(entry)current=keys[i];
   const name=el('h2',entry?.name||(saved?'Первая сборка':'Каталог'));
   const info=el('div','','focusText'),picture=el('div','','focusArt');
   const count=lineup.length;
   if(entry){
    info.append(el('small',(saved?'СБОРКА':'КОЛЛЕКЦИЯ')+'   '+String(i+1).padStart(2,'0')+'   /   '+String(count).padStart(2,'0')),name);
    if(data&&!saved)info.append(el('p',score(entry)+' из '+Object.keys(entry.parts).length+' собрано'));
    const open=()=>tryOn(entry.parts);
    info.append(btn(saved?'Примерить':'Состав и примерка',open,'gold'));
    const bubble=sample(entry.parts);painted=bubble;
    picture.append(bubble);
    if(count>1){
     const controls=el('div','','turnPage');
     for(const [label,d] of [['←',-1],['→',1]]){
      const b=btn(label,()=>drawEntry((i+d+count)%count,d));b.setAttribute('aria-label',d<0?'Назад':'Вперёд');controls.append(b)
     }
     info.append(controls)
    }
   }else if(saved){
    info.append(el('small','МОИ СБОРКИ'),name,btn('Создать',()=>select('studio'),'gold'));
    picture.append(sample(worn()))
   }
   if(!entry&&!saved){vista.classList.remove('featured');return}
   vista.classList.add('featured');stage.append(info,picture);
   const set=entry&&match(entry.parts);
   if(set&&!reduce.matches&&!$('inspect').open&&(!set.id.startsWith('founder-')||window.founderURLs.has('collection-'+set.id+'-veo.webp')))fx.update(painted,set.id,true,true);
   if(delta&&!reduce.matches){
    picture.animate([{opacity:0,transform:'perspective(900px) rotateY('+delta*45+'deg) translateX('+delta*35+'px)'},{opacity:1,transform:'none'}],{duration:510,easing:'cubic-bezier(.2,.7,.3,1)'});
    info.querySelector('.turnPage button:'+(delta<0?'first-child':'last-child'))?.focus({preventScroll:true})
   }
  };
  const next=JSON.stringify([page,keys,data?.collectedDesigns,window.founderURLs.size]);
  if(next===token)return;token=next;
  drawEntry(Math.max(0,keys.indexOf(current)))
 }
 const arena=$('vault'),orbit=el('div','','orbit'),sparks=el('div','','sparks');
 for(let i=0;i<36;i++){
  const ray=el('i');ray.style.cssText='--angle:'+(i*137.5)+'deg;--distance:'+(135+i*89%330)+'px;--delay:'+(i*17%29)/28+'s';sparks.append(ray)
 }
 arena.append(sparks);
 for(let i=0;i<3;i++)orbit.append(el('i'));arena.append(orbit);
 for(const node of [arena,vista,$('hub'),document.querySelector('.scene'),$('panel')]){
  const lights=el('div','','motes');lights.setAttribute('aria-hidden','true');
  for(let i=0;i<24;i++){
   const dot=el('i');dot.style.cssText='left:'+((i*37+2)%100)+'%;top:'+((i*19+11)%100)+'%;--time:'+(5+i%7)+'s;--wait:-'+(i*.87)+'s;--drift:'+((i*29)%80-40)+'px';lights.append(dot)
  }
  node.prepend(lights)
 }
 const shortcuts=$('shortcuts');
 shortcuts.querySelector('.goAll').textContent='Все заказы →';
 
 const leave=k=>{
  if(page!==k){
   clean();stage.replaceChildren();vista.classList.remove('featured');token='';current='';
  }
 };
 window.stageView={gallery,leave};
 if(['catalog','saved'].includes(page))draw();
})();

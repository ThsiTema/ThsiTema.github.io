window.createTwitchChatCollections=()=>{
  'use strict';
  const TAU=Math.PI*2, bleed=68, duration=4.1;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const mix=(a,b,x)=>a+(b-a)*x;
  const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
  const over=(t,a,b)=>ease((t-a)/(b-a));
  const pulse=(t,a,b,c,d)=>over(t,a,b)*(1-over(t,c,d));
  const random=n=>{const x=Math.sin((n+2)*127.19)*27187.52;return x-Math.floor(x);};
  const art=new Map();
  function loadArt(id){
    if(art.has(id))return art.get(id);
    const image=new Image();
    const file='collection-'+id+'.webp';
    image.src=id.startsWith('founder-')?window.founderURLs.get(file):'art/'+file;
    const pending=image.decode().then(()=>image).catch(error=>{art.delete(id);throw error;});
    art.set(id,pending);
    return pending;
  }

  function glow(g,x,y,r,rgb,alpha){
    if(alpha<=.002||r<=0)return;
    const light=g.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,`rgba(${rgb},${clamp(alpha)})`);
    light.addColorStop(.34,`rgba(${rgb},${clamp(alpha)*.45})`);
    light.addColorStop(1,`rgba(${rgb},0)`);
    g.fillStyle=light;g.fillRect(x-r,y-r,r*2,r*2);
  }

  function fleck(g,x,y,r,color,alpha){
    if(alpha<=.002)return;
    g.save();g.globalAlpha=clamp(alpha);g.fillStyle=color;
    g.beginPath();g.moveTo(x-r,y);g.lineTo(x,y-r*1.7);g.lineTo(x+r,y);g.lineTo(x,y+r*1.7);g.fill();g.restore();
  }

  function ring(g,x,y,r,color,alpha){
    if(alpha<=.002||r<=0)return;
    g.save();g.globalAlpha=clamp(alpha);g.strokeStyle=color;g.lineWidth=1.25;
    g.beginPath();g.ellipse(x,y,r,r*.75,0,0,TAU);g.stroke();g.restore();
  }

  function fireflies(g,x,y,t,impact,count,color,rgb){
    for(let i=0;i<count;i++){
      const age=t-impact-random(i+52)*.21,life=.42+random(i+18)*.86;
      if(age<=0||age>=life)continue;
      const angle=random(i+69)*TAU,speed=13+random(i+36)*62;
      const distance=speed*(1-Math.exp(-3.2*age));
      const px=x+Math.cos(angle)*distance,py=y+Math.sin(angle)*distance*.55-age*11;
      const a=over(age,0,.06)*(1-over(age,.17,life));
      glow(g,px,py,5+random(i+22)*5,rgb,a*.48);
      fleck(g,px,py,1+random(i+33)*2.7,color,a*.92);
    }
  }

  const tools={TAU,bleed,clamp,mix,ease,over,pulse,random,glow,fleck,ring,fireflies,loadArt};
  const frames=window.createChatCollectionFrames?.(tools), scenes=window.createChatCollectionScenes?.(tools);
  const records=new Map(), running=new Set();
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const masked=['mask-image','mask-position','mask-size','mask-repeat'];
  let request=0;

  function rendererFor(key){
    if(frames?.effects[key])return frames;
    return scenes?.effects[key]?scenes:null;
  }

  function preload(keys){
    if(motion.matches)return;
    for(const key of keys)rendererFor(key)?.load(key).catch(()=>{});
  }

  function keepStyles(element,properties){
    const style=element.style;
    const saved=properties.map(name=>[name,style.getPropertyValue(name),style.getPropertyPriority(name)]);
    return ()=>{for(const [name,value,priority] of saved){
      if(value)style.setProperty(name,value,priority);else style.removeProperty(name);
    }};
  }

  function canvas(row,name,width,height,padding){
    const node=document.createElement('canvas');
    node.className=name;node.setAttribute('aria-hidden','true');
    node.width=width+padding*2;node.height=height+padding*2;
    node.style.setProperty('--collection-bleed',padding+'px');
    row.prepend(node);
    const draw=node.getContext('2d');draw.translate(padding,padding);
    return draw;
  }

  function localRect(node,row){
    const bounds=row.getBoundingClientRect(), rect=node.getBoundingClientRect();
    const x=bounds.width/Math.max(1,row.offsetWidth)||1, y=bounds.height/Math.max(1,row.offsetHeight)||1;
    return {left:(rect.left-bounds.left)/x-row.clientLeft,top:(rect.top-bounds.top)/y-row.clientTop,
      width:rect.width/x,height:rect.height/y,x,y,bounds};
  }

  function bodyLines(body,row){
    const layout=localRect(body,row), {x,y,bounds}=layout;
    const distance=(parseFloat(getComputedStyle(body).lineHeight)||22)*.57;
    const walk=document.createTreeWalker(body,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
    const range=document.createRange(), lines=[];
    for(let part=walk.nextNode();part;part=walk.nextNode()){
      if(part.nodeType===Node.TEXT_NODE)range.selectNodeContents(part);
      else if(part.tagName==='IMG'||part.classList?.contains('chat-action-icon'))range.selectNode(part);
      else continue;
      for(const rect of range.getClientRects()){
        if(!rect.width)continue;
        const top=(rect.top-bounds.top)/y-row.clientTop;
        const left=(rect.left-bounds.left)/x-row.clientLeft,right=left+rect.width/x,bottom=top+rect.height/y;
        const line=lines.find(item=>Math.abs(item.top-top)<distance);
        if(line){line.left=Math.min(line.left,left);line.right=Math.max(line.right,right);line.bottom=Math.max(line.bottom,bottom);}
        else lines.push({top,left,right,bottom});
      }
    }
    return {layout,lines:lines.sort((a,b)=>a.top-b.top)};
  }

  function detachLayers(state){
    running.delete(state);
    const {card,row}=state;
    if(card){card.back.canvas.remove();card.front.canvas.remove();card.restore();}
    state.card=null;
    delete row.dataset.collectionPainted;
    delete row.dataset.collectionAnimating;
  }

  function remove(row){
    const state=records.get(row);
    if(!state)return;
    visibility.unobserve(row); sizes.unobserve(row);
    records.delete(row);detachLayers(state);
    delete row.dataset.collection;
    delete row.dataset.collectionFrame;
    delete row.dataset.collectionEntering;
    finishEntrance(state);
  }

  function finishEntrance(state){
    if(state.finished||!state.key.startsWith('founder-'))return;
    state.finished=true;
    state.row.dispatchEvent(new Event('chat-entrance-finished'));
  }

  function measure(state){
    const {row,key,renderer}=state, width=row.clientWidth,height=row.clientHeight;
    const charm=row.querySelector('.chat-slot-charm'), body=row.querySelector('.chat-text');
    if(width<32||height<20||!body)return;
    if(state.card?.width===width&&state.card?.height===height)return;
    detachLayers(state);
    const anchor=charm?localRect(charm,row):{left:width-25,top:0,width:0,height:0};
    const text=key==='letter'?bodyLines(body,row):null;
    const restorers=[keepStyles(row,[...masked,'--wardrobe-text-note','--film-offset','--frame-lock']),keepStyles(body,masked)];
    if(charm)restorers.push(keepStyles(charm,['opacity','transform','filter']));
    let founderLayers;
    if(key.startsWith('founder-')){
      const frame=row.querySelector(':scope > .chat-slot-frame');
      const background=row.querySelector(':scope > .chat-slot-background');
      for(const layer of [frame,background]){
        if(layer)restorers.push(keepStyles(layer,['opacity','mask-image']));
      }
      restorers.push(keepStyles(row,['--founder-copy-opacity']));
      founderLayers={frame,background};
    }
    const card={row,charm,width,height,lines:text?.lines??[],bodyLayout:text?.layout,
      founderLayers,
      x:anchor.left+anchor.width/2,y:anchor.top+anchor.height/2,
      back:canvas(row,'chat-collection-back',width,height,0),front:canvas(row,'chat-collection-front',width,height,bleed),
      restore:()=>restorers.forEach(restore=>restore())};
    state.card=card;
    renderer.init(key,card);
    row.dataset.collectionPainted=key;
  }

  function draw(state,time){
    const {row,key,renderer,card,end}=state;
    if(!card)return;
    card.back.clearRect(0,0,card.width,card.height);
    card.front.clearRect(-bleed,-bleed,card.width+2*bleed,card.height+2*bleed);
    const elapsed=state.started===null||motion.matches?end:Math.min(end,(time-state.started)/1000);
    renderer.effects[key](card,elapsed);
    if(elapsed>=end){
      running.delete(state);delete row.dataset.collectionAnimating;
      finishEntrance(state);
    }else{
      running.add(state);row.dataset.collectionAnimating='true';
    }
  }

  function tick(time){
    request=0;
    for(const state of running){
      try{draw(state,time);}catch(error){
        remove(state.row);console.warn('Chat collection drawing failed',error);
      }
    }
    if(running.size)request=requestAnimationFrame(tick);
  }

  function paint(state){
    if(!state.visible||!state.ready||!state.row.isConnected)return;
    try{
      measure(state);
      if(!state.card)return;
      const time=performance.now();
      if(!state.presented){
        state.presented=true;
        // A live message can be visible before its animation artwork decodes.
        // Preserve that entrance while the message is still recent.
        const recent=state.firstVisibleAt!==null&&
          state.firstVisibleAt-state.arrived<1250&&time-state.arrived<6000;
        if(state.play&&!motion.matches&&
          (state.preview||time-state.arrived<1250||state.key.startsWith('founder-')&&recent))state.started=time;
      }
      if(state.key==='pixel')delete state.row.dataset.collectionEntering;
      draw(state,time);
      if(running.size&&!request)request=requestAnimationFrame(tick);
    }catch(error){
      remove(state.row);console.warn('Chat collection drawing failed',error);
    }
  }

  const visibility=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const state=records.get(entry.target);
      if(!state)continue;
      state.visible=entry.isIntersecting;
      if(state.visible)state.firstVisibleAt??=performance.now();
      if(state.visible)paint(state);
      else if(state.card)detachLayers(state);
    }
  });
  const sizes=new ResizeObserver(entries=>{
    for(const {target} of entries){
      const state=records.get(target);
      if(state&&state.card&&(state.card.width!==target.clientWidth||state.card.height!==target.clientHeight))paint(state);
    }
  });

  function update(row,key,play=false,preview=false){
    const current=records.get(row);
    if(current?.key===key)return;
    remove(row);
    if(!key)return;
    const renderer=rendererFor(key);
    if(!renderer)return;
    const state={row,key,renderer,play,preview,end:renderer.durations?.[key]??duration,arrived:performance.now(),started:null,
      card:null,ready:false,visible:false,presented:false,firstVisibleAt:null};
    records.set(row,state);
    if(key!=='forge-cold')row.dataset.collection=key;
    if(renderer===frames)row.dataset.collectionFrame='true';
    if(play&&!motion.matches&&(key==='pixel'||key.startsWith('founder-')))row.dataset.collectionEntering=key;
    visibility.observe(row);sizes.observe(row);
    Promise.all([renderer.load(key),key.startsWith('founder-')?document.fonts?.ready:null]).then(()=>{
      if(records.get(row)!==state)return;
      state.ready=true;paint(state);
    }).catch(error=>{
      if(records.get(row)!==state)return;
      remove(row);console.warn('Chat collection art failed to load',error);
    });
  }

  return {update,remove,preload};
};

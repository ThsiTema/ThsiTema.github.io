'use strict';
window.createChatCollectionFrames=({bleed,clamp,mix,over,pulse,random,glow,fleck,fireflies,loadArt})=>{
  const images={};
  const assets={grove:['grove'],moon:['moon'],forge:['iron-cold','iron-hot'],'forge-cold':['iron-cold']};
  async function load(key){
    await Promise.all(assets[key].map(async id=>{images[id]=await loadArt(id);}));
  }

  function sheet(card){
    const canvas=document.createElement('canvas');
    canvas.width=card.width+2*bleed;
    canvas.height=card.height+2*bleed;
    return canvas;
  }

  function drawRail(ctx,image,sx,sy,sw,sh,x,y,w,h,scale){
    const repeats=Math.max(1,2*Math.round((h/(sh*scale)-1)/2)+1);
    for(let index=0;index<repeats;index++){
      const top=y+index*h/repeats, height=h/repeats;
      ctx.save();
      if(index%2){ctx.translate(0,2*top+height);ctx.scale(1,-1);}
      ctx.drawImage(image,sx,sy,sw,sh,x,top,w,height+.2);
      ctx.restore();
    }
  }

  function makeFrame(card,kind){
    const canvas=sheet(card), ctx=canvas.getContext('2d');
    const {w,h,scale}=card.frame;
    const middle=w/2;
    let sx,sy,dx,dy,railScale;
    if(kind==='grove'){
      sx=[45,385,1735,2125];sy=[74,309,385,626];
      const edge=.373;
      dx=[-88*edge,252*edge,w-303*edge,w+87*edge];
      dy=[-157*edge,78*edge,h-172*edge,h+69*edge];
      railScale=edge;
    }else if(kind==='moon'){
      sx=[6,235,1539,1764];sy=[447,632,699,857];
      dx=[-15,63,w-63,w+15];dy=[-23,40,h-28,h+22];railScale=.34;
    }else{
      sx=[47,350,948,1217,1830,2126];
      sy=kind==='iron-cold'?[68,245,475,655]:[60,243,471,647];
      dx=[-19,81,middle-52,middle+52,w-81,w+19];dy=[-24,40,h-39,h+25];railScale=.35;
    }
    ctx.translate(bleed,bleed);ctx.scale(scale,scale);ctx.imageSmoothingQuality='high';
    for(let col=0;col<sx.length-1;col++)for(let row=0;row<3;row++){
      if(row===1&&col>0&&col<sx.length-2)continue;
      const sw=sx[col+1]-sx[col],sh=sy[row+1]-sy[row];
      const width=dx[col+1]-dx[col], height=dy[row+1]-dy[row];
      if(row===1)drawRail(ctx,images[kind],sx[col],sy[row],sw,sh,dx[col],dy[row],width,height,railScale);
      else ctx.drawImage(images[kind],sx[col],sy[row],sw,sh,dx[col],dy[row],width,height);
    }
    return canvas;
  }

  function trail(points){
    const segments=[];
    let length=0;
    for(let index=1;index<points.length;index++){
      const [ax,ay]=points[index-1],[bx,by]=points[index];
      const span=Math.hypot(bx-ax,by-ay);
      segments.push({ax,ay,bx,by,from:length,to:length+span});
      length+=span;
    }
    return progress=>{
      const target=clamp(progress)*length;
      const {ax,ay,bx,by,from,to}=segments.find(segment=>segment.to>=target)??segments.at(-1);
      const part=(target-from)/Math.max(1,to-from);
      return [mix(ax,bx,part),mix(ay,by,part)];
    };
  }

  function init(key,card){
    const scale=Math.min(1,card.width/742);
    const w=card.width/scale, h=card.height/scale;
    const frame={scale,w,h};
    card.frame=frame;
    if(key==='forge'||key==='forge-cold')frame.cold=makeFrame(card,'iron-cold');
    if(key==='forge')frame.art=makeFrame(card,'iron-hot');
    if(key==='moon'||key==='grove')frame.art=makeFrame(card,key);
    if(key==='forge'||key==='grove')frame.work=sheet(card).getContext('2d');
    if(key==='grove'){
      const seed=[25,h-23], fern=[w-32,-13];
      frame.paths=[
        trail([seed,[2,h-36],[0,15],[16,2],[64,-1],[w-48,0],[w-11,7],fern]),
        trail([seed,[52,h-1],[w-31,h+1],[w-5,h-8],[w,26],[w-10,10],fern]),
      ];
      frame.seed=seed;frame.fern=fern;
    }
  }

  function paint(front,bitmap,alpha=1){
    front.save();front.globalAlpha=alpha;front.drawImage(bitmap,-bleed,-bleed);front.restore();
  }

  function grove({front,frame},t){
    const {scale,art,paths,seed,fern,work}=frame;
    const grown=over(t,2.20,3.37);
    paint(front,art,.18+.82*grown);
    if(grown===1)return;
    const progress=[over(t,.65,2.31),over(t,.87,2.35)];
    work.clearRect(0,0,work.canvas.width,work.canvas.height);
    work.globalCompositeOperation='source-over';
    work.save();work.translate(bleed,bleed);work.scale(scale,scale);
    work.lineWidth=35;work.lineJoin='round';work.lineCap='round';work.strokeStyle='#fff';
    for(const [index,point] of paths.entries()){
      if(progress[index]===0)continue;
      work.beginPath();work.moveTo(...point(0));
      for(let step=1;step<=100;step++)work.lineTo(...point(progress[index]*step/100));
      work.stroke();
    }
    work.fillStyle='#fff';
    const fronds=over(t,2.15,2.92);
    for(const [anchor,radius] of [[seed,49*over(t,.30,.96)],[fern,80*fronds]]){
      work.beginPath();work.arc(...anchor,radius,0,Math.PI*2);work.fill();
    }
    work.restore();work.globalCompositeOperation='source-in';work.drawImage(art,0,0);
    paint(front,work.canvas,.93*(1-grown));
    front.save();front.scale(scale,scale);
    glow(front,...seed,69,'255,196,104',pulse(t,.31,.79,1.24,2.44));
    glow(front,...fern,75,'180,234,127',pulse(t,2.14,2.46,2.63,3.29)*.78);
    fireflies(front,...seed,t,.47,20,'#fff1b4','255,186,86');
    fireflies(front,...fern,t,2.32,27,'#f3ffd1','188,230,109');
    for(const [index,point] of paths.entries()){
      const live=pulse(t,.66+.16*index,.96+.16*index,2.22,2.64);
      for(let step=0;step<21;step++){
        const position=progress[index]-step*.006;
        if(position<0)break;
        const [x,y]=point(position), a=live*(1-step/21)**1.9;
        glow(front,x,y,12+11*a,index?'252,198,101':'183,247,108',a*.48);
        if(step%3===0)fleck(front,x,y,1.4+2*a,'#fff7c8',a);
      }
    }
    front.restore();
  }

  function moth(ctx,x,y,spread,angle,alpha){
    if(alpha<=0)return;
    const art=images.moon, size=.21;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=alpha;
    for(const [start,end,side] of [[574,868,-1],[908,1202,1]]){
      const width=(end-start)*size*spread;
      ctx.save();ctx.rotate(side*(1-spread)*.42);
      ctx.drawImage(art,start,0,end-start,470,side<0?-width-4:4,-123*size,width,470*size*(.84+.16*spread));
      ctx.restore();
    }
    ctx.drawImage(art,858,0,60,264,-30*size,-123*size,60*size,264*size);
    ctx.restore();
  }

  function moon({front,frame},t){
    const {w,h,scale,art}=frame;
    const land=over(t,.32,1.67), wings=over(t,1.46,2.15);
    const x=mix(w*.23,w/2,land)+Math.sin(land*Math.PI)*46;
    const y=mix(-35,-29,land)-Math.sin(land*Math.PI)*12;
    paint(front,art,.34*over(t,.31,1.1)+.66*over(t,1.48,2.31));
    front.save();front.scale(scale,scale);
    const arrival=pulse(t,1.5,1.79,1.91,2.69);
    glow(front,x,y+18,63,'144,195,255',arrival*.58);
    moth(front,x,y,mix(.37+.63*(.5+.5*Math.cos((t-.3)*Math.PI*7.5)),1,wings),-.2*Math.sin((1-land)*1.9),over(t,.27,.63));
    fireflies(front,w/2,-6,t,1.52,25,'#dbe8ff','149,177,255');
    for(const [index,[xx,yy]] of [[27,2],[w-27,2],[18,h-4],[w-18,h-4]].entries()){
      const hit=pulse(t,1.68+index*.11,1.9+index*.11,2+index*.11,2.78+index*.11);
      glow(front,xx,yy,39,'167,192,255',.81*hit);fleck(front,xx,yy,8,'#e5f4ff',hit);
    }
    front.restore();
  }

  function coldIron({front,frame}){paint(front,frame.cold);}
  function forge({front,frame},t){
    const {w,h,scale,cold,art,work}=frame;
    const heat=over(t,.42,2.04);
    if(heat===0)paint(front,cold);
    else if(heat===1)paint(front,art);
    else{
      work.clearRect(0,0,work.canvas.width,work.canvas.height);
      work.globalCompositeOperation='source-over';work.globalAlpha=1-heat;work.drawImage(cold,0,0);
      work.globalCompositeOperation='lighter';work.globalAlpha=heat;work.drawImage(art,0,0);
      paint(front,work.canvas);
    }
    front.save();front.scale(scale,scale);
    const anchors=[[8,4],[w-8,4],[8,h-4],[w-8,h-4],[w/2,h-1]];
    for(const [index,[x,y]] of anchors.entries()){
      const strike=1.40+index*.095, hit=pulse(t,strike-.06,strike+.10,strike+.16,strike+.60);
      glow(front,x,y,46,'255,137,57',hit*.83);glow(front,x,y,22,'255,212,136',hit);
      fleck(front,x,y,7,'#fff1bc',hit);
      for(let index=0;index<15;index++){
        const age=t-strike-random(index+14)*.07,life=.42+random(index+78)*.70;
        if(age<=0||age>=life)continue;
        const angle=random(index+33)*Math.PI*2,force=34+random(index+58)*125;
        const xx=x+Math.cos(angle)*force*age, yy=y+Math.sin(angle)*force*age+71*age*age;
        const alpha=pulse(age,0,.05,.12,life);
        fleck(front,xx,yy,1.45,'#ffbd6c',alpha);
      }
    }
    front.restore();
  }

  return {load,init,effects:{grove,moon,forge,'forge-cold':coldIron}};
};

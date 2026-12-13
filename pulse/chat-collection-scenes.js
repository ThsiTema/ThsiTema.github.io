'use strict';
window.createChatCollectionScenes=({TAU,bleed,clamp,mix,ease,over,pulse,random,glow,fleck,ring,fireflies,loadArt})=>{
  const images={};
  const assets={letter:['quill','seal'],story:['tale'],glass:['window'],film:['projector'],pixel:[]};
  const wideFilm={width:320,height:180,frames:64,columns:8};
  const founderFilms={
    'founder-stag':{...wideFilm,asset:'founder-stag-veo',end:2.7,reveal:[.39,1.63],copy:[1.89,2.28]},
    'founder-moth':{...wideFilm,asset:'founder-moth-veo',end:2.8,reveal:[.60,1.72],copy:[1.96,2.36]},
    'founder-shadow':{...wideFilm,asset:'founder-shadow-veo',end:2.7,reveal:[.58,1.63],copy:[1.94,2.28]},
    'founder-teleport':{width:288,height:230,frames:60,columns:8,asset:'founder-teleport-gemini',
      end:2.5,reveal:[1.01,1.54],copy:[1.94,2.22],radial:true,maxWidth:382},
  };
  async function load(key) {
    const film=founderFilms[key];
    await Promise.all((film?[film.asset]:assets[key]).map(async id=>{images[id]=await loadArt(id);}));
  }

  const createMask=(width,height)=>Object.assign(document.createElement('canvas'),{width,height}).getContext('2d');
  const penReturn=68;
  function showMask(target,mask,offset=0) {
    target.style.maskImage=`url(${mask.canvas.toDataURL()})`;
    target.style.maskPosition=`${offset}px ${offset}px`;
    target.style.maskSize=`${mask.canvas.width}px ${mask.canvas.height}px`;
    target.style.maskRepeat='no-repeat';
  }

  function init(key,card){
    const {row,width,height}=card;
    if(key==='story')card.illustration=prepareIllustration(width,height);
    if(founderFilms[key]) card.founderFilm=founderFilms[key];
    if(key==='pixel'){
      card.appearance=createMask(width+bleed*2,height+bleed*2);
      card.tiles=[];
      const size=14, w=card.appearance.canvas.width,h=card.appearance.canvas.height;
      for(let y=0;y<h;y+=size)for(let x=0;x<w;x+=size){
        const order=.035+.46*x/w+.15*Math.abs(y/h-.56)*2+.31*random(67*x+13*y);
        card.tiles.push({x,y,size,time:order,color:['#75eddc','#c593fa','#a1c7ff','#f4b7ff'][Math.floor(random(x+379*y)*4)]});
      }
    }
    if(key==='letter'){
      const text=row.querySelector('.chat-text');
      const body=card.bodyLayout;
      card.letter={text,x:body.left,y:body.top,mask:createMask(Math.ceil(body.width),Math.ceil(body.height))};
      card.letter.distance=card.lines.reduce((sum,line)=>sum+line.right-line.left,0)+penReturn*(card.lines.length-1);
    }
  }

  function letter({front,row,charm,x,y,lines,letter},t){
    const start=.16, done=lines.length===1?1.50:2.43;
    const written=clamp((t-start)/(done-start));
    const {mask,text}=letter;
    row.style.setProperty('--wardrobe-text-note','#5b321e');
    if(written<1){
      mask.clearRect(0,0,mask.canvas.width,mask.canvas.height);
      mask.fillStyle='#fff';
      let available=letter.distance*written;
      let pen=null;
      for(const [index,line] of lines.entries()){
        const width=line.right-line.left;
        const exposed=Math.min(width,available);
        if(exposed>0){
          const baseline=line.bottom-letter.y;
          mask.fillRect(0,line.top-letter.y-1,line.left-letter.x+exposed+1,baseline-(line.top-letter.y)+2);
          pen={x:line.left+exposed-1,y:line.bottom-3};
          if(available>width&&available<width+penReturn&&lines[index+1]){
            const next=lines[index+1],lift=ease((available-width)/penReturn);
            pen={x:mix(pen.x,next.left,lift),y:mix(pen.y,next.bottom-3,lift)-Math.sin(lift*Math.PI)*16};
          }
        }
        available-=width+penReturn;
        if(available<=0)break;
      }
      showMask(text,mask);
      if(pen){
        const nib=images.quill, lift=1-over(t,done-.09,done+.06);
        const w=54,h=w*nib.height/nib.width;
        front.save();front.translate(pen.x,pen.y);front.rotate(.07*Math.sin(t*34));front.globalAlpha=lift;
        front.shadowColor='#632d24af';front.shadowBlur=4;front.drawImage(nib,-2,-h+3,w,h);front.restore();
        glow(front,pen.x,pen.y,9,'249,183,88',lift*.22);
      }
    }else{text.style.maskImage='none';}
    const hitAt=done+.35;
    const drop=over(t,done+.09,hitAt), contact=pulse(t,hitAt-.04,hitAt+.06,hitAt+.09,hitAt+.50);
    const squeeze=pulse(t,hitAt-.055,hitAt+.04,hitAt+.08,hitAt+.23);
    charm.style.opacity=String(over(t,done+.09,done+.22));
    charm.style.transform=`translate(${15*(1-drop)}px,${-30*(1-drop)}px) rotate(${17*(1-drop)}deg) scale(${1+.38*(1-drop)+.14*squeeze},${1+.38*(1-drop)-.12*squeeze})`;
    glow(front,x,y,52,'245,112,53',contact*.53);
    ring(front,x,y,25+27*over(t,hitAt,hitAt+.49),'#bf5934',contact*.89);
    fireflies(front,x,y,t,hitAt,22,'#ffe3a5','244,128,58');
  }

  function prepareIllustration(width,height){
    const ink=createMask(width,height), color=createMask(width,height);
    const reveal={composite:createMask(width,height),mask:createMask(width,height)};
    const asset=images.tale, ratio=Math.max(width/asset.width,height/asset.height);
    const artWidth=asset.width*ratio, artHeight=asset.height*ratio;
    color.drawImage(asset,width-artWidth,(height-artHeight)*.48,artWidth,artHeight);
    const source=color.getImageData(0,0,width,height).data;
    const outline=ink.createImageData(width,height), step=width*4;
    const luminance=i=>source[i]*.21+source[i+1]*.72+source[i+2]*.07;
    for(let j=1;j<height-1;j++)for(let i=1;i<width-1;i++){
      const index=(j*width+i)*4;
      const distance=Math.hypot(luminance(index+4)-luminance(index-4),luminance(index+step)-luminance(index-step));
      const strength=clamp((distance-7)/33)*.86;
      outline.data[index]=252;outline.data[index+1]=194;outline.data[index+2]=104;outline.data[index+3]=strength*255;
    }
    ink.putImageData(outline,0,0);
    for(const layer of [ink,color]){
      const edge=layer.createLinearGradient(0,0,width,0);
      edge.addColorStop(0,'#fff0');edge.addColorStop(.23,'#fff3');edge.addColorStop(.55,'#fffc');edge.addColorStop(.91,'#fff');
      layer.globalCompositeOperation='destination-in';layer.fillStyle=edge;layer.fillRect(0,0,width,height);
    }
    return {ink,color,reveal,litWindow:[width-.19*artWidth,(height-artHeight)*.48+artHeight*.55]};
  }

  function developingInk(back,layer,{composite,mask},width,height,progress,alpha){
    if(progress<=0||alpha<=0)return;
    back.save();back.globalAlpha=alpha;
    if(progress>=1){back.drawImage(layer.canvas,0,0);back.restore();return;}
    mask.clearRect(0,0,width,height);
    const edge=mix(width+100,-120,progress);
    for(let y=0;y<height;y+=3){
      const x=edge+33*Math.sin((y/height)*Math.PI*1.6)+8*Math.sin(y/height*15+progress*8);
      const brush=mask.createLinearGradient(x-20,0,x+56,0);
      brush.addColorStop(0,'#fff0');brush.addColorStop(.42,'#fff7');brush.addColorStop(1,'#fff');
      mask.fillStyle=brush;mask.fillRect(0,y,width,3);
    }
    composite.clearRect(0,0,width,height);
    composite.globalCompositeOperation='source-over';composite.drawImage(layer.canvas,0,0);
    composite.globalCompositeOperation='destination-in';composite.drawImage(mask.canvas,0,0);
    back.drawImage(composite.canvas,0,0);back.restore();
  }

  function story({back,charm,width,height,illustration},t){
    const outline=over(t,.17,1.31), painted=over(t,.70,2.04);
    const lit=over(t,1.70,2.25);
    developingInk(back,illustration.color,illustration.reveal,width,height,painted,.94);
    developingInk(back,illustration.ink,illustration.reveal,width,height,outline,.85-.72*painted);
    const [gladeX,gladeY]=illustration.litWindow;
    const flicker=.82+.18*Math.sin(8*t)**2;
    glow(back,gladeX,gladeY,Math.min(70,height*.42),'250,185,85',lit*.35*flicker);
    for(let i=0;i<33;i++){
      const start=1.28+random(i+24)*1.23,d=t-start;
      if(d<=0||d>1.86)continue;
      const x=gladeX+(random(i+29)-.50)*204+16*Math.sin(i+d*3);
      const y=gladeY+(random(i+7)-.58)*height*.50-d*(8+random(i+52)*22);
      const amount=pulse(d,0,.22,.75,1.86)*(.37+random(i+60)*.63);
      glow(back,x,y,8+random(i+9)*8,'247,182,80',amount*.62);
      fleck(back,x,y,1+random(i+49)*1.8,'#ffe2a1',amount);
    }
    charm.style.filter=`drop-shadow(0 1px 3px #2e1506) drop-shadow(0 0 ${4*lit*flicker}px #ffbf69)`;
  }

  const pieces=[];
  const count=7;
  function point(i,j){
    return [(i+(i>0&&i<count?(random(i*94+j)-.5)*.65:0))/count,(j+(j>0&&j<count?(random(i*67+j+70)-.5)*.65:0))/count];
  }
  for(let j=0;j<count;j++)for(let i=0;i<count;i++){
    const a=point(i,j),b=point(i+1,j),c=point(i,j+1),d=point(i+1,j+1);
    for(const corners of [[a,b,c],[b,d,c]]){
      const x=corners.reduce((sum,p)=>sum+p[0],0)/3,y=corners.reduce((sum,p)=>sum+p[1],0)/3;
      if(Math.hypot(x-.5,y-.5)>.59)continue;
      pieces.push({corners,x,y,sign:random(pieces.length+15)>.45?1:-1});
    }
  }

  function glass({back,front,charm,x,y,width,height},t){
    const glass=images.window, size=Math.min(height-10,169);
    const centerX=width-101,centerY=height*.52;
    const strike=pulse(t,1.48,1.77,2.13,3.31);
    glow(back,centerX,centerY,size*.89,'119,155,255',strike*.43);
    glow(back,centerX+19,centerY,size*.65,'125,245,228',strike*.38);
    if(t>=1.65){
      back.save();back.globalAlpha=.83;
      back.drawImage(glass,centerX-size/2,centerY-size/2,size,size);back.restore();
    }else for(const [index,piece] of pieces.entries()){
      const start=.14+random(index+325)*.66;
      const arrive=over(t,start,start+.78), shown=over(t,start,start+.25);
      if(shown===0)continue;
      const drift=(1-arrive), dx=(piece.x-.5)*110*drift,dy=(piece.y-.5)*75*drift;
      back.save();back.translate(centerX+dx,centerY+dy);back.rotate(drift*.88*piece.sign);
      back.globalAlpha=.83*shown;
      back.beginPath();
      for(const [index,[xx,yy]] of piece.corners.entries()){
        const px=(xx-.5)*size,py=(yy-.5)*size;
        if(index===0)back.moveTo(px,py);else back.lineTo(px,py);
      }
      back.closePath();back.clip();back.drawImage(glass,-size/2,-size/2,size,size);back.restore();
    }
    for(let i=0;i<23;i++){
      const angle=random(i+28)*TAU, radius=11+random(i+82)*size*.56;
      const xx=centerX+Math.cos(angle)*radius,yy=centerY+Math.sin(angle)*radius;
      const power=strike*(.44+.56*Math.sin(i+t*4)**2);
      glow(back,xx,yy,10,'173,236,255',power*.72);fleck(back,xx,yy,2.2,'#c9f8ff',power);
    }
    charm.style.filter=`drop-shadow(0 1px 3px #06181d) drop-shadow(0 0 ${8*strike}px #92ffe5)`;
    glow(front,x,y,39,'127,234,217',strike*.28);
  }

  function film({back,front,row,charm,x,y,width,height},t){
    const load=over(t,.20,1.11), shake=pulse(t,1.08,1.17,1.22,1.39);
    const lit=over(t,1.10,1.46), brightness=lit*(.91+.09*Math.sin(t*18));
    const beamAlpha=brightness*(1-.37*over(t,2.54,3.80));
    row.style.setProperty('--film-offset',(17*9*load)%17+'px');
    row.style.setProperty('--frame-lock',String(shake));
    const asset=images.projector, w=88,h=w*asset.height/asset.width;
    const px=width-116, py=height*.63-h*.48;
    const beamX=px+8, beamY=py+h*.56;
    const shade=back.createLinearGradient(30,0,beamX,0);
    shade.addColorStop(0,`rgba(255,204,121,${beamAlpha*.025})`);
    shade.addColorStop(.65,`rgba(235,167,83,${beamAlpha*.21})`);
    shade.addColorStop(1,`rgba(255,228,173,${beamAlpha*.72})`);
    back.fillStyle=shade;back.beginPath();back.moveTo(beamX,beamY-4);back.lineTo(beamX,beamY+4);
    back.lineTo(15,height*.95);back.lineTo(15,height*.12);back.fill();
    const projector=over(t,.20,.62);
    back.save();back.globalAlpha=projector*.94;back.shadowColor='#24150f';back.shadowBlur=5;
    back.drawImage(asset,px+3*shake,py+3*shake,w,h);back.restore();
    glow(back,beamX+2,beamY,42,'255,185,84',beamAlpha*.75);
    glow(back,beamX+3,beamY,15,'255,243,173',beamAlpha*.84);
    for(let i=0;i<32;i++){
      const d=random(i+42), xx=mix(20,beamX,d)-8*t;
      const yy=mix(height*.54,beamY,d)+(random(i+108)-.5)*height*(1-d)*.71+Math.sin(i+t*3.4)*4;
      const a=beamAlpha*(.35+.65*Math.sin(i*4.1+t*5)**2);
      glow(back,xx,yy,5,'255,221,153',a*.61);fleck(back,xx,yy,1+random(i+19),'#fff1c0',a);
    }
    glow(front,x,y,36,'252,153,52',beamAlpha*.30);
    charm.style.filter=`drop-shadow(0 1px 3px #1a110a) brightness(${1+.34*beamAlpha})`;
  }

  function pixel({row,appearance,tiles,front,charm,x,y},t){
    const flash=pulse(t,.68,.88,.92,1.45);
    if(t<.94){
      appearance.clearRect(0,0,appearance.canvas.width,appearance.canvas.height);
      for(const tile of tiles){
        const age=t-tile.time;
        if(age<0)continue;
        appearance.fillRect(tile.x,tile.y,tile.size,tile.size);
        if(age>.17)continue;
        front.globalAlpha=(1-age/.17)**2*.77;
        front.fillStyle=tile.color;
        front.fillRect(tile.x-bleed,tile.y-bleed,tile.size-1,tile.size-1);
      }
      front.globalAlpha=1;
      showMask(row,appearance,-bleed);
    }else{row.style.maskImage='none';}
    charm.style.transform=`scale(${1+.078*flash})`;
    charm.style.filter=`drop-shadow(0 1px 3px #172839) drop-shadow(0 0 ${10*flash}px #a1f9ef)`;
    glow(front,x,y,40,'160,238,231',flash*.62);
  }

  const bastionDock = 1.16;
  function drawFounderFilm(card,t) {
    const {row,width,height,front,charm,founderFilm:film,founderLayers:{background,frame}}=card;
    if(t>=film.end){
      delete row.dataset.collectionEntering;
      card.restore();
      return;
    }

    const reveal=over(t,...film.reveal);
    const edge=mix(-20,100,reveal);
    const mask=reveal>0&&reveal<1
      ? film.radial
        ? 'radial-gradient(ellipse farthest-corner at 53% 49%,#000 '+edge+'%,transparent '+(edge+20)+'%)'
        : 'linear-gradient('+(height>width?'154deg':'104deg')+',#000 '+edge+'%,transparent '+(edge+20)+'%)'
      : '';
    for(const layer of [background,frame]){
      if(!layer)continue;
      layer.style.opacity=reveal>0?'1':'0';
      layer.style.maskImage=mask;
    }
    if(reveal>0)delete row.dataset.collectionEntering;
    if(charm)charm.style.opacity=String(over(t,film.reveal[1]-.17,film.copy[0]));
    row.style.setProperty('--founder-copy-opacity',String(over(t,...film.copy)));

    // Keep the movie's aspect ratio. On a tall card move the entire shot down
    // through the extra space, so wings, flame and sparks keep their shape.
    const size=Math.min(width+46,film.maxWidth??470);
    const effectHeight=size*film.height/film.width;
    const travel=Math.max(0,height-effectHeight);
    const centerY=height/2+(over(t,.08,film.copy[0])-.5)*travel;
    const index=Math.min(film.frames-1,Math.floor(t*film.frames/film.end));
    front.save();
    front.globalAlpha=pulse(t,0,.10,film.copy[0]-.21,film.end-.13);
    front.imageSmoothingQuality='high';
    front.drawImage(images[film.asset],
      film.width*(index%film.columns),film.height*Math.floor(index/film.columns),
      film.width,film.height,(width-size)/2,centerY-effectHeight/2,size,effectHeight);
    front.restore();
  }

  const durations=Object.fromEntries(Object.entries(founderFilms).map(([key,film])=>[key,film.end]));
  const founderEffects=Object.fromEntries(Object.keys(founderFilms).map(key=>[key,drawFounderFilm]));
  return {load,init,durations,effects:{letter,story,glass,film,pixel,...founderEffects}};
};

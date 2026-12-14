'use strict';
function rarityIcon(label='',rank=-1,golden=false){
 const names=['Обычный','Редкий','Эпический','Мифический','Легендарный','Реликтовый','Ограниченное издание','Золото'];
 const words=['обыч','редк','эпич','мифич','легенд','реликт','огранич','золот'];
 const word=String(label).toLowerCase();
 let index=words.findIndex(w=>word.startsWith(w));
 if(index<0)index=Number.isInteger(rank)&&rank>=0&&rank<=5?rank:0;
 const gold=golden||word.includes('золот');
 const icon=document.createElement('span');
 icon.className='gem';icon.setAttribute('role','img');
 icon.title=names[index]+(gold&&index!==7?' · Золото':'');
 icon.setAttribute('aria-label',icon.title);
 for(const id of gold&&index!==7?[index,7]:[index]){
  const sprite=document.createElement('i');sprite.className='gem'+id;icon.append(sprite)
 }
 return icon
}

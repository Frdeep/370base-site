import {catalog} from './catalog.js';
import {looks,media} from './looks.js';
import {painted} from './fitting.js';
const $=s=>document.querySelector(s), $$=s=>document.querySelectorAll(s);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const money=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(Number(n));
const prices=p=>[...new Set(p.variants.map(v=>Number(v.price)))].sort((a,b)=>a-b);
const label=p=>{const a=prices(p);return a.length>1?`Dès ${money(a[0])}`:money(a[0])};
const image=(url,w=450)=>url+(url.includes('?')?'&':'?')+'width='+w;
const fallback='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="300" height="300"%3E%3Crect width="100%25" height="100%25" fill="white"/%3E%3Cpath d="M92 106l34-14q24 22 48 0l34 14 17 42-32 15v55h-86v-55l-32-15z" fill="none" stroke="black" stroke-width="2"/%3E%3C/svg%3E';
const colors=p=>[...new Set(p.variants.map(v=>v.color).filter(Boolean))];
const variants=(p,c)=>p.variants.filter(v=>v.color===c);
const photo=(p,c)=>variants(p,c).find(v=>v.image)?.image || (c ? null : p.image);
function setImage(el,url,w){el.onerror=()=>{el.onerror=null;el.src=fallback};el.src=url?image(url,w):fallback}
const byId=new Map(catalog.map(p=>[p.id,p]));
const selections=new Map();
let active='Tous', selected, opener, currentColor, activeModel, fitOpener, outfit=0;
let saved=new Set();try{saved=new Set(JSON.parse(localStorage.getItem('370base-catalog-favorites')||'[]').filter(id=>byId.has(id)))}catch{}
const detail=$('#detail'), fitting=$('#fitting'), video=$('#runway-video'), pause=$('#video-toggle');
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
function make(tag,cls,content){const e=document.createElement(tag);if(cls)e.className=cls;if(content!==undefined)e.textContent=content;return e}
function btn(cls,content){const b=make('button',cls,content);b.type='button';return b}
function swatch(p,c,on,handler){
 const b=btn('swatch');b.title=c;b.setAttribute('aria-label',c);b.setAttribute('aria-pressed',String(on));
 const pic=make('img');pic.alt='';pic.loading='lazy';pic.decoding='async';setImage(pic,photo(p,c),96);b.append(pic);b.addEventListener('click',handler);return b
}
function draw(){
 $('#favorite-count').textContent=saved.size;
 const query=norm($('#find').value);
 const listing=catalog.filter(p=>(active==='Tous'||(active==='Favoris'?saved.has(p.id):p.group===active||(p.group==='Unisexe'&&active!=='Enfant')))&&(!query||norm(p.title+' '+colors(p).join(' ')).includes(query)));
 const featured=looks[active]?.flatMap(k=>k.items.map(([id])=>id))||[];
 const priority=p=>{const i=featured.indexOf(p.id);return i<0?100:i};
 listing.sort((a,b)=>priority(a)-priority(b));
 $('#collection-title').textContent=active==='Favoris'?'Favoris':'Collection';
 $('#result-count').textContent=listing.length+' '+(listing.length===1?'pièce':'pièces');
 $$('.filters button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===active)));
 const frag=document.createDocumentFragment();
 for(const [i,p] of listing.entries()){
  const tile=make('article','product-tile');const b=btn('product');
  const img=make('img');img.alt='';img.width=450;img.height=450;img.loading=i<4?'eager':'lazy';img.decoding='async';
  const displayPrice=make('span','price',label(p));
  const options=make('div','swatches card-swatches');options.setAttribute('role','group');options.setAttribute('aria-label','Couleurs : '+p.title);
  const cs=colors(p);let c=selections.get(p.id)||cs[0];
  const apply=()=>{setImage(img,c?photo(p,c):p.image,450);const vars=variants(p,c);displayPrice.textContent=vars.length?label({variants:vars}):label(p);options.querySelectorAll('[aria-pressed]').forEach(x=>x.setAttribute('aria-pressed',String(x.title===c)));b.setAttribute('aria-label',p.title+(c?' · '+c:'')+' · '+displayPrice.textContent)};
  for(const color of cs.slice(0,5))options.append(swatch(p,color,color===c,()=>{c=color;selections.set(p.id,c);apply()}));
  if(cs.length>5){const more=btn('swatch more','+'+(cs.length-5));more.setAttribute('aria-label','Voir les '+cs.length+' couleurs de '+p.title);more.addEventListener('click',()=>open(p,more,c));options.append(more);}
  apply();b.append(img,make('span','product-name',p.title),displayPrice);
  b.addEventListener('click',()=>open(p,b,c));tile.append(b,options);frag.append(tile);
 }
 if(!listing.length)frag.append(make('p','',active==='Favoris'&&!query?'Aucun favori pour le moment.':'Aucune pièce trouvée.'));
 $('#products').replaceChildren(frag);
}
function options(el,values){el.replaceChildren(...values.map(v=>{const e=make('option','',v);e.value=v;return e}))}
function updateColors(c){
 currentColor=c;const old=$('#size').value;const vars=variants(selected,c);
 $('#color-name').textContent=c||'Unique';
 $$('#color-options button').forEach(x=>x.setAttribute('aria-pressed',String(x.title===c)));
 options($('#size'),[...new Set(vars.map(v=>v.size).filter(Boolean))]);
 if([...$('#size').options].some(o=>o.value===old))$('#size').value=old;
 else{const first=vars.find(v=>v.available);if(first?.size)$('#size').value=first.size}
 $('#size').hidden=!$('#size').options.length;$('label[for=size]').hidden=$('#size').hidden;updateVariant()
}
function updateVariant(){const vars=variants(selected,currentColor);const v=vars.find(v=>v.size===$('#size').value)||vars[0]||selected.variants[0];$('#detail-price').textContent=money(v.price);const im=$('#detail-image');setImage(im,v.image||photo(selected,v.color),750);im.alt=selected.title+(v.color?' · '+v.color:'');$('#availability').textContent=v.available?'Disponible lors du relevé':'Indisponible lors du relevé'}
function saveText(){const on=saved.has(selected.id);$('#save').textContent=on?'Retirer des favoris':'Ajouter aux favoris';$('#save').setAttribute('aria-pressed',String(on))}
function open(p,b,c){selected=p;opener=b;$('#detail-title').textContent=p.title;const cs=colors(p);$('#color-options').replaceChildren(...cs.map(x=>swatch(p,x,false,()=>updateColors(x))));$('#size').replaceChildren();updateColors(cs.includes(c)?c:cs[0]??null);saveText();detail.showModal()}
function choose(s,scroll){active=s;$('#find').value='';draw();if(scroll)$('#collection').scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'})}
let worn=[], paintCount=0;
function outfitView(focus){
 const group=looks[activeModel];const look=group[outfit];const ticket=++paintCount;
 const model=$('#fitting-model');model.classList.remove('is-painted');model.style.backgroundImage=`url("./assets/${look.asset}")`;model.style.backgroundPosition=`${look.position}% center`;model.setAttribute('aria-label',`Mannequin ${activeModel.toLowerCase()} : ${worn.join(', ')}`);
 painted($('#fitting-render'),activeModel,outfit,look,worn.slice(),()=>ticket===paintCount).then(()=>{if(ticket===paintCount)model.classList.add('is-painted')}).catch(()=>{});
 $('#outfit-picks').replaceChildren(...group.map((_,i)=>{const b=btn('',String(i+1).padStart(2,'0'));b.setAttribute('aria-label','Tenue '+(i+1));b.setAttribute('aria-pressed',String(i===outfit));b.addEventListener('click',()=>pickLook(i,'#outfit-picks button[aria-pressed=true]',true));return b}));
 $('#fitting-controls').replaceChildren(...look.items.map(([id],i)=>{
  const p=byId.get(id), section=make('section'), tag=make('label','',i?'Bas':'Haut'), select=make('select'), groupName='fitting-piece-'+i;
  tag.htmlFor=select.id=groupName;
  for(const pid of new Set(group.map(l=>l.items[i][0]))){const o=make('option','',byId.get(pid).title);o.value=pid;select.append(o)}
  select.value=id;select.addEventListener('change',()=>pickLook(group.findIndex(l=>l.items[i][0]===select.value),'#'+groupName,false));
  const color=make('p','','Couleur : '+worn[i]);color.id='worn-color-'+i;
  const chips=make('div','swatches');chips.id='worn-swatches-'+i;chips.setAttribute('role','group');chips.setAttribute('aria-labelledby',color.id);
  for(const c of colors(p))chips.append(swatch(p,c,worn[i]===c,()=>{worn[i]=c;outfitView('#'+chips.id+' [aria-pressed=true]')}));
  if(select.options.length>1){section.append(tag,select)}else{section.append(make('p','fitting-piece-name',tag.textContent+' : '+p.title))}
  section.append(color,chips);return section
 }));
 $('#look-products').replaceChildren(...look.items.map(([id],i)=>{
  const c=worn[i],p=byId.get(id);const b=btn('look-product');const im=make('img');im.alt='';setImage(im,photo(p,c),160);const copy=make('div');copy.append(make('strong','',p.title),make('small','',c));b.append(im,copy,make('span','',label({variants:variants(p,c)})));b.addEventListener('click',()=>open(p,b,c));return b
 }));
 if(focus)$(focus)?.focus({preventScroll:true})
}
function pickLook(i,focus,reset){
 if(i<0)return;
 const old=looks[activeModel][outfit];outfit=i;worn=looks[activeModel][i].items.map(([id,c],n)=>!reset&&id===old.items[n][0]?worn[n]:c);outfitView(focus)
}
let preview, timer, touch, skipClick, skipTimer;
const stopTimer=()=>{clearTimeout(timer);timer=undefined};
function clearPreview(){stopTimer();preview?.classList.remove('is-preview');preview=null}
function showPreview(b){clearPreview();preview=b;b.classList.add('is-preview')}
for(const b of $$('.look')){
 const lens=make('span','preview-lens');lens.setAttribute('aria-hidden','true');lens.append(b.querySelector('.portrait').cloneNode());b.append(lens);
 b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){clearPreview();timer=setTimeout(()=>showPreview(b),550)}});
 b.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')clearPreview()});
 b.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;clearTimeout(skipTimer);skipClick=null;
  if(preview===b){stopTimer();return}
  clearPreview();touch={x:e.clientX,y:e.clientY,id:e.pointerId};
  timer=setTimeout(()=>{showPreview(b);skipClick=b},500)
 });
 b.addEventListener('pointermove',e=>{if(touch?.id===e.pointerId&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>12){stopTimer();touch=null}});
 b.addEventListener('pointerup',()=>{stopTimer();touch=null;if(skipClick)skipTimer=setTimeout(()=>{skipClick=null},350)});
 b.addEventListener('pointercancel',()=>{clearPreview();touch=null;skipClick=null});
 b.addEventListener('contextmenu',e=>{if(touch||preview===b)e.preventDefault()});
 b.addEventListener('click',()=>{if(skipClick===b){skipClick=null;return}clearPreview();openFitting(b)});
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.look'))clearPreview()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')clearPreview()});
let manuallyPaused=false;
function showPlay(playing){pause.dataset.state=playing?'pause':'play';pause.setAttribute('aria-label',playing?'Mettre le défilé en pause':'Lire le défilé')}
function playScene(byRequest=false){if(!media.video||(!byRequest&&reduced.matches)||manuallyPaused||fitting.open)return;video.play().catch(()=>{video.hidden=true;pause.hidden=true})}
if(media.video){video.src='./assets/'+media.video;video.hidden=false;pause.hidden=false;video.addEventListener('playing',()=>{$('.lineup').classList.add('is-playing');showPlay(true)});video.addEventListener('pause',()=>{$('.lineup').classList.remove('is-playing');showPlay(false)});video.addEventListener('error',()=>{video.hidden=true;pause.hidden=true;$('.lineup').classList.remove('is-playing')});pause.addEventListener('click',()=>{manuallyPaused=!video.paused;if(manuallyPaused)video.pause();else playScene(true)});reduced.addEventListener('change',()=>reduced.matches?video.pause():playScene());if(reduced.matches)showPlay(false);else playScene()}
function openFitting(b){activeModel=b.dataset.look;fitOpener=b;outfit=0;worn=looks[activeModel][0].items.map(([,c])=>c);video.pause();$('#fitting-title').textContent=activeModel;outfitView();fitting.showModal()}
$$('.filters button').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.filter,false)));

$('#fitting-catalog').addEventListener('click',()=>{fitting.close();choose(activeModel,true);$('#find').focus({preventScroll:true})});
fitting.addEventListener('close',()=>{playScene();if(document.activeElement!==$('#find'))fitOpener?.focus({preventScroll:true})});
$('#find').addEventListener('input',draw);
$('#discover').addEventListener('click',()=>choose('Tous',false));
$('#favorites').addEventListener('click',()=>choose(active==='Favoris'?'Tous':'Favoris',true));
$('#size').addEventListener('change',updateVariant);
$('#save').addEventListener('click',()=>{if(saved.has(selected.id))saved.delete(selected.id);else saved.add(selected.id);try{localStorage.setItem('370base-catalog-favorites',JSON.stringify([...saved]))}catch{}saveText();$('#favorite-count').textContent=saved.size});
detail.addEventListener('close',()=>{if(active==='Favoris'&&!saved.has(selected.id)&&!fitting.open){draw();$('#favorites').focus()}else opener?.focus({preventScroll:true})});
$('#hero-count').textContent=catalog.length;draw();

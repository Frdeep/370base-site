import {catalog} from './catalog.js';
import {looks,media} from './looks.js';
import {clips} from './clips.js';
import {mountTryOn} from './tryon.js';
import {isolatePackshot} from './packshots.js';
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
let active='Tous', selected, opener, currentColor, activeClip, changedAt=0;
let saved=new Set();try{saved=new Set(JSON.parse(localStorage.getItem('370base-catalog-favorites')||'[]').filter(id=>byId.has(id)))}catch{}
const detail=$('#detail'), video=$('#runway-video'), pause=$('#video-toggle'), film=$('#detail-film'), filmToggle=$('#detail-play');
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
const themes = [
 [/noir|anthracite|carbone|ardoise|gris foncé/i,'#b9bec5','#eef0f2'],[/bleu/i,'#9bb2cb','#e7eff8'],
 [/vert|kaki/i,'#a5b4a1','#e8f0e5'],[/rouge|bordeaux|framboise/i,'#dca2a5','#f6e5e5'],
 [/mauve|aubergine|violet|prune/i,'#bdacd0','#f0e8f7'],[/rose/i,'#ddaeba','#f8e9ed'],
 [/marron|café|camel|moka/i,'#c7ab98','#f5eae2'],[/pêche|abricot|jaune/i,'#e4be9e','#faf0e3']
];
function applyTheme(c){const [,a,b]=themes.find(([r])=>r.test(c||''))??[null,'#d3cbc0','#f6f3ef'];detail.style.setProperty('--sw-bg',a);detail.style.setProperty('--sw-light',b)}
let packshotKey;
const clipFile=clip=>typeof clip==='string'?clip:clip?.file;
const clipLabel=clip=>typeof clip==='string'?'Défilé 360°':clip?.label??'Présentation vidéo';
function syncMedia(v){
 const img=$('#detail-image'), key=selected.id+'|'+(v.color||''), clip=clips[key], exactPhoto=v.image||photo(selected,v.color)||(!v.color&&selected.image);
 const source=exactPhoto?image(exactPhoto,720):null;
 img.alt=selected.title+(v.color?' · '+v.color:'');
 if(activeClip!==clip||!clip)$('#media-note').textContent=clip?clipLabel(clip):source?'Photo produit':'Photo non disponible';
 if(packshotKey!==source){
  packshotKey=source;img.hidden=true;img.removeAttribute('src');img.onerror=null;
  if(source)isolatePackshot(source).then(cutout=>{if(packshotKey!==source||!detail.open)return;img.src=cutout;img.hidden=false}).catch(()=>{
   if(packshotKey!==source||!detail.open)return;
   img.hidden=true;if(!clip||film.hidden)$('#media-note').textContent='Détourage non disponible';
  });
 }
 if(activeClip!==clip){film.pause();film.hidden=true;detail.classList.remove('has-film');filmToggle.hidden=true;$('#still-toggle').hidden=!clip;$('#still-toggle').textContent='Voir la photo';film.removeAttribute('src');film.load();activeClip=clip;
  if(clip){film.src='./assets/'+clipFile(clip);film.preload='metadata';filmToggle.hidden=false;filmToggle.dataset.state='play';filmToggle.setAttribute('aria-label','Lire le défilé du produit');if(!reduced.matches)film.play().catch(()=>{})}
 }
}
film.addEventListener('playing',()=>{if(!detail.open||!activeClip)return;film.hidden=false;$('#still-toggle').textContent='Voir la photo';detail.classList.add('has-film');$('#media-note').textContent=clipLabel(activeClip);filmToggle.dataset.state='pause';filmToggle.setAttribute('aria-label','Mettre le défilé du produit en pause')});
film.addEventListener('pause',()=>{filmToggle.dataset.state='play';filmToggle.setAttribute('aria-label','Lire le défilé du produit')});
film.addEventListener('error',()=>{film.hidden=true;detail.classList.remove('has-film');filmToggle.hidden=true;$('#still-toggle').hidden=true;$('#media-note').textContent=$('#detail-image').hidden?'Photo non disponible':'Photo produit'});
filmToggle.addEventListener('click',()=>film.paused?film.play().catch(()=>{}):film.pause());
$('#still-toggle').addEventListener('click',()=>{if(!activeClip)return;const b=$('#still-toggle');
 if(!film.hidden){film.pause();film.hidden=true;filmToggle.hidden=true;detail.classList.remove('has-film');$('#media-note').textContent=$('#detail-image').hidden?'Photo non disponible':'Photo produit';b.textContent=typeof activeClip==='string'?'Voir le 360°':'Voir la vidéo'}
 else{filmToggle.hidden=false;film.play().then(()=>{b.textContent='Voir la photo'}).catch(()=>{})}
});
function updateColors(c,dir=0){
 currentColor=c;const old=$('#size').value;const vars=variants(selected,c);
 $('#color-name').textContent=c||'Unique';applyTheme(c);
 const activeSwatch=[...$$('#color-options button')];
 activeSwatch.forEach(x=>x.setAttribute('aria-pressed',String(x.title===c)));
 const active=activeSwatch.find(x=>x.title===c);const ci=activeSwatch.indexOf(active);$('#color-prev').disabled=ci<=0;$('#color-next').disabled=ci>=activeSwatch.length-1;
 if(active&&detail.open){const r=$('#color-options'); r.scrollTo({left:active.offsetLeft+(active.offsetWidth-r.clientWidth)/2,behavior:reduced.matches?'auto':'smooth'})}
 options($('#size'),[...new Set(vars.map(v=>v.size).filter(Boolean))]);
 if([...$('#size').options].some(o=>o.value===old))$('#size').value=old;
 else{const first=vars.find(v=>v.available);if(first?.size)$('#size').value=first.size}
 $('#size-label').hidden=!$('#size').options.length;updateVariant(dir);
}
function variant(){const list=variants(selected,currentColor);return list.find(v=>v.size===$('#size').value)||list[0]||selected.variants[0]}
let changeAnimation;
function updateVariant(dir=0){const v=variant();$('#detail-price').textContent=money(v.price);syncMedia(v);$('#availability').textContent=v.available?'Disponible lors du relevé':'Indisponible lors du relevé';$('#add-bag').disabled=!v.available;
 if(dir&&!reduced.matches){changeAnimation?.cancel();changeAnimation=$('.shop-image-window').animate([{transform:`translateX(${dir*15}%) rotate(${dir*3}deg)`,opacity:.18},{transform:'translateX(0) rotate(0)',opacity:1}],{duration:540,easing:'cubic-bezier(.22,1,.36,1)'});$('#color-name').animate([{transform:'translateY(40%)',opacity:0},{transform:'none',opacity:1}],{duration:340})}
}
function saveText(){const on=saved.has(selected.id);$('#save').textContent=on?'Retirer des favoris':'Ajouter aux favoris';$('#save').setAttribute('aria-pressed',String(on))}
function stageTitle(name){
 const target=$('#shop-type');target.replaceChildren(...name.split(/\s+/).map((word,i)=>{
 const wrap=make('span','shop-word');const ink=make('span','shop-word-ink',word);wrap.append(ink);
 if(!reduced.matches)ink.animate([{transform:'translateY(112%)'},{transform:'translateY(0)'}],{duration:570,delay:35*i,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'});return wrap
 }));
}
function showProduct(p,c,dir=0){selected=p;$('#detail-title').textContent=p.title;stageTitle(p.title);const cs=colors(p);$('#color-options').replaceChildren(...cs.map((x,i)=>swatch(p,x,false,()=>shiftColor(x,Math.sign(i-cs.indexOf(currentColor))))));$('#size').replaceChildren();updateColors(cs.includes(c)?c:cs[0]??null,dir);saveText();$('#bag-status').textContent='';$('#color-prev').hidden=$('#color-next').hidden=cs.length<2}
function open(p,b,c,{express=false,model}={}){opener=b;detail.toggleAttribute('data-express',express);$('#shop-mode').textContent=express?'Achat express':model?'Défilé · '+model:'La collection';$('#piece-label').hidden=!model;
 if(model){const list=catalog.filter(x=>x.group===model||(x.group==='Unisexe'&&model!=='Enfant'));$('#piece').replaceChildren(...list.map(x=>{const e=make('option','',x.title);e.value=x.id;return e}));$('#piece').value=p.id}
 detail.showModal();showProduct(p,c);$('#detail-title').focus({preventScroll:true});
}
$('#piece').addEventListener('change',()=>{const p=byId.get($('#piece').value); if(p)showProduct(p,null,1)});
let leaveAnimation, pendingColor;
function shiftColor(c,dir){
 if(!dir||reduced.matches){updateColors(c,dir);return}
 pendingColor={c,dir,sku:selected.id};
 if(leaveAnimation)return;
 changeAnimation?.cancel();
 leaveAnimation=$('.shop-image-window').animate([{transform:'none',opacity:1},{transform:`translateX(${-dir*17}%) rotate(${-dir*4}deg)`,opacity:0}],{duration:230,easing:'cubic-bezier(.45,0,.55,1)'});
 leaveAnimation.finished.then(()=>{const pick=pendingColor;leaveAnimation=null;pendingColor=null;if(detail.open&&pick?.sku===selected.id)updateColors(pick.c,pick.dir)}).catch(()=>{leaveAnimation=null;pendingColor=null});
}
function stepColor(dir){const cs=colors(selected),i=cs.indexOf(pendingColor?.c??currentColor),n=i+dir;if(n>=0&&n<cs.length)shiftColor(cs[n],dir)}
$('#color-prev').addEventListener('click',()=>stepColor(-1));$('#color-next').addEventListener('click',()=>stepColor(1));
$('#shop-visual').addEventListener('wheel',e=>{if(!matchMedia('(pointer:fine)').matches||detail.hasAttribute('data-express')||Math.abs(e.deltaY)<6)return;e.preventDefault();if(performance.now()-changedAt<620)return;changedAt=performance.now();stepColor(Math.sign(e.deltaY))},{passive:false});
detail.addEventListener('keydown',e=>{if(!e.target.matches('select,input')&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){e.preventDefault();stepColor(e.key==='ArrowRight'?1:-1)}});
let swipeStart;$('#shop-visual').addEventListener('pointerdown',e=>{if(e.pointerType==='touch')swipeStart=[e.clientX,e.clientY]});
$('#shop-visual').addEventListener('pointerup',e=>{if(!swipeStart)return;const x=e.clientX-swipeStart[0],y=e.clientY-swipeStart[1];swipeStart=null;if(Math.abs(x)>45&&Math.abs(x)>Math.abs(y)*1.5)stepColor(x<0?1:-1)});
$('#shop-visual').addEventListener('pointercancel',()=>{swipeStart=null});
function choose(s,scroll){active=s;$('#find').value='';draw();if(scroll)$('#collection').scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'})}
let timer,touch,skipClick,skipTimer,closedAt=-1000;
const stopTimer=()=>{clearTimeout(timer);timer=undefined};
function fromRunway(b,express){if(detail.open)return;const model=b.dataset.look;const [id,c]=looks[model][0].items[0];open(byId.get(id),b,c,{express,model})}
for(const b of $$('.look')){
 b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!detail.open&&performance.now()-closedAt>450){stopTimer();timer=setTimeout(()=>fromRunway(b,true),550)}});
 b.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')stopTimer()});
 b.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;clearTimeout(skipTimer);skipClick=null;stopTimer();touch={x:e.clientX,y:e.clientY,id:e.pointerId};
  timer=setTimeout(()=>{skipClick=b;skipTimer=setTimeout(()=>{skipClick=null},1200);fromRunway(b,true)},500)
 });
 b.addEventListener('pointermove',e=>{if(touch?.id===e.pointerId&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>12){stopTimer();touch=null}});
 b.addEventListener('pointerup',()=>{stopTimer();touch=null});
 b.addEventListener('pointercancel',()=>{stopTimer();touch=null});
 b.addEventListener('contextmenu',e=>{if(touch||detail.open)e.preventDefault()});
 b.addEventListener('click',()=>{stopTimer();if(skipClick===b){skipClick=null;return}fromRunway(b,false)});
}
let basket=[];try{const read=JSON.parse(localStorage.getItem('370base-preview-cart'));if(Array.isArray(read))basket=read.filter(row=>byId.get(row.id)?.variants.some(v=>v.color===row.color&&v.size===row.size)&&Number.isSafeInteger(row.quantity)&&row.quantity>0&&row.quantity<=99)}catch{}
const bagDialog=$('#bag-dialog');let bagOpener;
function drawBag(){
 const count=basket.reduce((a,b)=>a+b.quantity,0);$('#bag-count').textContent=count;$('#shop-bag-count').textContent=count;let total=0;
 const els=basket.map((r,i)=>{const p=byId.get(r.id),v=p.variants.find(x=>x.color===r.color&&x.size===r.size);total+=r.quantity*Number(v.price);const row=make('div','bag-row'); const remove=btn('','Retirer');remove.setAttribute('aria-label','Retirer '+p.title);remove.onclick=()=>{basket.splice(i,1);persistBag();$('#bag-dialog .close').focus()};row.append(make('p','',`${r.quantity} × ${p.title} · ${r.color||'Unique'}${r.size?' · '+r.size:''}`),make('strong','',money(r.quantity*Number(v.price))),remove);return row});
 $('#bag-lines').replaceChildren(...(els.length?els:[make('p','','Ton panier est vide.')]));$('#bag-total').textContent=basket.length?'Total : '+money(total):'';
}
function persistBag(){try{localStorage.setItem('370base-preview-cart',JSON.stringify(basket))}catch{}drawBag()}
for(const b of [$('#bag'),$('#footer-bag'),$('#shop-bag')])b.addEventListener('click',()=>{bagOpener=b;drawBag();bagDialog.showModal()});
bagDialog.addEventListener('close',()=>bagOpener?.focus());
$('#add-bag').addEventListener('click',()=>{if(!selected||!variant().available)return;const v=variant(),row=basket.find(r=>r.id===selected.id&&r.color===v.color&&r.size===v.size);
 if(row&&row.quantity<99){row.quantity++}else if(!row){basket.push({id:selected.id,color:v.color,size:v.size,quantity:1})}else{return}
 persistBag();$('#bag-status').textContent='Ajouté au panier.';if(!reduced.matches){const icon=$('#shop-bag'); icon.animate([{transform:'scale(1)'},{transform:'scale(1.19)'},{transform:'scale(1)'}],{duration:440,easing:'ease-out'});$('#add-bag').animate([{transform:'scale(.98)'},{transform:'none'}],{duration:260})}
});
drawBag();
let manuallyPaused=false;
function showPlay(playing){pause.dataset.state=playing?'pause':'play';pause.setAttribute('aria-label',playing?'Mettre le défilé en pause':'Lire le défilé')}
function playScene(byRequest=false){if(!media.video||(!byRequest&&reduced.matches)||manuallyPaused)return;video.play().catch(()=>{video.hidden=true;pause.hidden=true})}
if(media.video){video.src='./assets/'+media.video;video.hidden=false;pause.hidden=false;video.addEventListener('playing',()=>{$('.lineup').classList.add('is-playing');showPlay(true)});video.addEventListener('pause',()=>{$('.lineup').classList.remove('is-playing');showPlay(false)});video.addEventListener('error',()=>{video.hidden=true;pause.hidden=true;$('.lineup').classList.remove('is-playing')});pause.addEventListener('click',()=>{manuallyPaused=!video.paused;if(manuallyPaused)video.pause();else playScene(true)});reduced.addEventListener('change',()=>reduced.matches?video.pause():playScene());if(reduced.matches)showPlay(false);else playScene()}
$$('.filters button').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.filter,false)));
$$('[data-footer]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();choose(a.dataset.footer,true);$('#find').focus({preventScroll:true})}));
$('#find').addEventListener('input',draw);
$('#discover').addEventListener('click',()=>choose('Tous',false));
$('#favorites').addEventListener('click',()=>choose(active==='Favoris'?'Tous':'Favoris',true));
$('#size').addEventListener('change',()=>updateVariant());
$('#save').addEventListener('click',()=>{if(saved.has(selected.id))saved.delete(selected.id);else saved.add(selected.id);try{localStorage.setItem('370base-catalog-favorites',JSON.stringify([...saved]))}catch{}saveText();$('#favorite-count').textContent=saved.size});
detail.addEventListener('close',()=>{closedAt=performance.now();film.pause();film.hidden=true;detail.classList.remove('has-film');film.removeAttribute('src');film.load();activeClip=undefined;packshotKey=undefined;stopTimer();if(active==='Favoris'&&!saved.has(selected.id)){draw();$('#favorites').focus()}else opener?.focus({preventScroll:true})});
$('#hero-count').textContent=catalog.length;draw();

mountTryOn({
 products:catalog,
 getSelection:()=>selected?{id:selected.id,color:currentColor}:null
}).catch(()=>{});

import {catalog} from './catalog.js';
const $=s=>document.querySelector(s), $$=s=>document.querySelectorAll(s);
const money=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(Number(n));
const prices=p=>[...new Set(p.variants.map(v=>Number(v.price)))].sort((a,b)=>a-b);
const label=p=>{const a=prices(p);return a.length>1?`Dès ${money(a[0])}`:money(a[0])};
const image=(url,w=450)=>url+(url.includes('?')?'&':'?')+'width='+w;
const fallback='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="300" height="300"%3E%3Crect width="100%25" height="100%25" fill="white"/%3E%3Cpath d="M92 106l34-14q24 22 48 0l34 14 17 42-32 15v55h-86v-55l-32-15z" fill="none" stroke="black" stroke-width="2"/%3E%3C/svg%3E';
let active='Tous', selected, opener;
let saved=new Set();try{saved=new Set(JSON.parse(localStorage.getItem('370base-catalog-favorites')||'[]').filter(id=>catalog.some(p=>p.id===id)))}catch{}
const featured={Femme:['hoodie-zipp-femme','jogging-coupe-droite-femme'],Homme:['t-shirt-pais','jogging-uni-coupe-droite'],Enfant:['hoodie-enfant','jogging-enfant']};
const detail=$('#detail');
function make(tag,cls,content){const e=document.createElement(tag);if(cls)e.className=cls;if(content!==undefined)e.textContent=content;return e}

function draw(){
 $('#favorite-count').textContent=saved.size;
 const listing=catalog.filter(p=>active==='Tous'||(active==='Favoris'?saved.has(p.id):p.group===active||(p.group==='Unisexe'&&active!=='Enfant')));
 const priority=p=>{const v=featured[active]?.indexOf(p.id)??-1;return v<0?100:v};
 listing.sort((a,b)=>priority(a)-priority(b));
 $('#collection-title').textContent=active==='Favoris'?'Favoris':'Collection';
 $('#result-count').textContent=listing.length+' '+(listing.length===1?'pièce':'pièces');
 $$('.filters button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===active)));
 const frag=document.createDocumentFragment();
 for(const [i,p] of listing.entries()){
  const b=make('button','product');b.type='button';
  const img=make('img');img.src=image(p.image);img.alt='';img.width=450;img.height=450;img.loading=i<4?'eager':'lazy';img.decoding='async';img.addEventListener('error',()=>img.src=fallback,{once:true});
  b.append(img,make('span','product-name',p.title),make('span','price',label(p)));
  b.addEventListener('click',()=>open(p,b));frag.append(b);
 }
 if(!listing.length)frag.append(make('p','','Aucun favori pour le moment.'));
 $('#products').replaceChildren(frag);
}
function options(el,values){el.replaceChildren(...values.map(v=>{const e=make('option','',v);e.value=v;return e}))}
function updateColors(){const old=$('#size').value;const vars=selected.variants.filter(v=>v.color===$('#color').value);options($('#size'),[...new Set(vars.map(v=>v.size).filter(Boolean))]);if([...$('#size').options].some(o=>o.value===old))$('#size').value=old;else{const first=vars.find(v=>v.available);if(first?.size)$('#size').value=first.size}$('#size').hidden=!$('#size').options.length;$('label[for=size]').hidden=$('#size').hidden;updateVariant()}
function updateVariant(){const vars=selected.variants.filter(v=>v.color===$('#color').value);const v=vars.find(v=>v.size===$('#size').value)||vars[0]||selected.variants[0];$('#detail-price').textContent=money(v.price);const im=$('#detail-image');im.onerror=()=>{im.onerror=null;im.src=fallback};im.src=image(v.image||vars.find(x=>x.image)?.image||selected.image,750);im.alt=selected.title+(v.color?' · '+v.color:'');$('#availability').textContent=v.available?'Disponible lors du relevé':'Indisponible lors du relevé'}
function saveText(){const on=saved.has(selected.id);$('#save').textContent=on?'Retirer des favoris':'Ajouter aux favoris';$('#save').setAttribute('aria-pressed',String(on))}
function open(p,b){selected=p;opener=b;$('#detail-title').textContent=p.title;options($('#color'),[...new Set(p.variants.map(v=>v.color).filter(Boolean))]);$('#color').hidden=!$('#color').options.length;$('label[for=color]').hidden=$('#color').hidden;$('#size').replaceChildren();updateColors();saveText();detail.showModal()}
function choose(s,scroll){active=s;draw();if(scroll)$('#collection').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
$$('.filters button').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.filter,false)));
$$('.look').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.look,true)));
$('#discover').addEventListener('click',()=>choose('Tous',false));
$('#favorites').addEventListener('click',()=>choose(active==='Favoris'?'Tous':'Favoris',true));
$('#color').addEventListener('change',updateColors);$('#size').addEventListener('change',updateVariant);
$('#save').addEventListener('click',()=>{if(saved.has(selected.id))saved.delete(selected.id);else saved.add(selected.id);try{localStorage.setItem('370base-catalog-favorites',JSON.stringify([...saved]))}catch{}saveText();$('#favorite-count').textContent=saved.size});
detail.addEventListener('close',()=>{if(active==='Favoris'&&!saved.has(selected.id)){draw();$('#favorites').focus()}else opener?.focus()});
$('#hero-count').textContent=catalog.length;draw();

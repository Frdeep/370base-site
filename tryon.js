import {makePortrait} from './tryon-pose.js';
import {isolatePackshot} from './packshots.js';
import {tryOnPieces} from './tryon-skus.js';

const route='/api/tryon';
export async function mountTryOn({products,getSelection}){
 const $=s=>document.querySelector(s), btnRun=$('#tryon-runway'),btnPiece=$('#tryon-piece');
 const dlg=$('#tryon'),form=$('#tryon-form'),p=$('#tryon-product'),c=$('#tryon-color'),file=$('#tryon-file'),confirm=$('#tryon-consent');
 const stageTitle=$('#tryon-type'),tag=$('#tryon-stage-tag'),pack=$('#tryon-packshot'),still=$('#tryon-result'),film=$('#tryon-film'),movie=$('#tryon-animate'),photo=$('#tryon-still'),status=$('#tryon-status');
 const skus=products.filter(row=>Object.hasOwn(tryOnPieces,row.id)),items=new Map(skus.map(row=>[row.id,row]));
 if(!skus.length)return;
 let flow, uploaded=false, active, raw, preview, redo, videoBlob, imageURL, videoURL, pending=false, backdropVersion=0, caps;
 const pendingErasure=new Set(),toast=$('#tryon-toast');
 let toastTimer;
 function message(value){status.textContent=value}
 function notify(value){
  clearTimeout(toastTimer);toast.textContent=value;toast.hidden=false;
  toastTimer=setTimeout(()=>{toast.hidden=true;toast.textContent=''},4400)
 }
 async function eraseMedia(id,{silent=false}={}){
  if(!id)return;
  pendingErasure.add(id);
  try{
   const r=await fetch(route+'?action=close',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({flow:id}),credentials:'same-origin',cache:'no-store',keepalive:true});
   const result=await r.json();
   if(!r.ok||result.erased!==true)throw Error();
   pendingErasure.delete(id);
   if(!silent&&!dlg.open)notify('Essai fermé. Vos images ont été supprimées.');
  }catch{if(!silent&&!dlg.open)notify('Essai fermé. Suppression serveur non confirmée ; nettoyage automatique prévu.')}
 }
 window.addEventListener('online',()=>{for(const id of pendingErasure)void eraseMedia(id,{silent:true})});
 function opts(select,options){select.replaceChildren(...options.map(([id,text])=>new Option(text,id)))}
 opts(p,skus.map(x=>[x.id,x.title]));
 function busy(on,label){
  pending=on;form.setAttribute('aria-busy',String(on));
  for(const field of [p,c,file,confirm,$('#tryon-generate'),movie,photo])field.disabled=on||(field===movie&&(!caps?.video||!preview))||(!caps?.photo&&[file,confirm,$('#tryon-generate')].includes(field));
  if(label)message(label)
 }
 function resetMedia(){
  if(imageURL)URL.revokeObjectURL(imageURL);if(videoURL)URL.revokeObjectURL(videoURL);
  imageURL=videoURL=undefined;raw=preview=redo=videoBlob=undefined;
  still.hidden=film.hidden=photo.hidden=true;movie.hidden=false;movie.disabled=true;film.pause();film.removeAttribute('src');film.load();still.removeAttribute('src');
  tag.textContent='Vestiaire · 01';movie.textContent=caps?.video?'Générer ma vidéo':'Générer ma vidéo (bientôt disponible)';message(caps?.photo?'':'Essayage photo temporairement indisponible. Réessayez plus tard.');
 }
 function packshot(){
  const row=items.get(p.value),variant=row?.variants.find(x=>x.color===c.value&&x.image);
  stageTitle.textContent=row?.title||'';pack.hidden=!variant;
  if(!variant)return;
  const url=variant.image+(variant.image.includes('?')?'&':'?')+'width=780',gen=++backdropVersion;
  pack.alt=row.title+' · '+variant.color;pack.src=url;
  isolatePackshot(url).then(src=>{if(gen===backdropVersion)pack.src=src}).catch(()=>{});
 }
 function showOptions(requestedColor){
  const row=items.get(p.value),available=[...new Set(row.variants.filter(x=>x.image&&x.color).map(x=>x.color))];
  opts(c,available.map(x=>[x,x]));if(available.includes(requestedColor))c.value=requestedColor;packshot()
 }
 function open(selection){
  if(pending||dlg.open)return;
  resetMedia();form.reset();flow=crypto.randomUUID();uploaded=false;
  if(items.has(selection?.id))p.value=selection.id;
  showOptions(selection?.color);
  dlg.showModal();document.body.classList.add('tryon-open');$('#tryon-heading').focus({preventScroll:true});
  movie.hidden=false;movie.disabled=true;movie.textContent='Générer ma vidéo (bientôt disponible)';
  if(!caps?.photo){file.disabled=true;confirm.disabled=true;$('#tryon-generate').disabled=true;message('Essayage photo temporairement indisponible. Réessayez plus tard.');}
 }
 function syncButton(){btnPiece.hidden=!items.has(getSelection()?.id)}
 btnRun.onclick=()=>open();btnPiece.onclick=()=>open(getSelection());
 new MutationObserver(syncButton).observe($('#detail-title'),{childList:true});
 p.onchange=()=>{resetMedia();showOptions()};
 c.onchange=()=>{resetMedia();packshot()};
 file.onchange=confirm.onchange=()=>{resetMedia();packshot()};
 dlg.addEventListener('close',()=>{
  const id=uploaded?flow:null;
  active?.abort();active=null;flow=null;uploaded=false;resetMedia();backdropVersion++;form.reset();busy(false);
  document.body.classList.remove('tryon-open');syncButton();
  if(id)void eraseMedia(id)
 });
 function presentPhoto(){
  film.pause();film.hidden=true;still.hidden=false;pack.hidden=true;photo.hidden=true;movie.hidden=false;movie.disabled=!caps.video;tag.textContent='Votre essayage';movie.textContent=caps.video?(videoBlob?'Revoir mon défilé':'Générer ma vidéo'):'Générer ma vidéo (bientôt disponible)';
 }
 function presentFilm(){
  pack.hidden=still.hidden=true;film.hidden=false;photo.hidden=false;movie.hidden=true;tag.textContent='Votre défilé';
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)film.play().catch(()=>{});
 }
 async function generate(kind,blob,ticket){
  const usedFlow=flow;uploaded=true;const data=new FormData();data.append('flow',usedFlow);data.append('photo',blob,'portrait.jpg');data.append('mode',kind);data.append('piece',p.value);data.append('coloris',c.value);data.append('accord','1');if(ticket)data.append('ticket',ticket);
  const started=await fetch(route,{method:'POST',body:data,credentials:'same-origin',cache:'no-store',signal:active.signal});
  if(!started.ok){const e=await started.json().catch(()=>({}));throw Error(e.message||'La génération est indisponible pour le moment.')}
  const {job}=await started.json();
  if(!job)throw Error('La génération n’a pas démarré.');
  const result=await fetch(route+'?job='+encodeURIComponent(job),{credentials:'same-origin',cache:'no-store',signal:active.signal});
  if(!result.ok){const e=await result.json().catch(()=>({}));throw Error(e.message||'Le moteur n’a pas renvoyé de résultat. Réessayez plus tard.')}
  const media=await result.blob();
  if(!(kind==='video'?media.type.startsWith('video/mp4'):media.type.startsWith('image/'))||media.size<500)throw Error('Le moteur n’a pas renvoyé un média lisible.');
  return {media,ticket:result.headers.get('x-tryon-preview')};
 }
 form.onsubmit=async e=>{
  e.preventDefault();if(!caps?.photo||pending||!form.reportValidity())return;
  resetMedia();packshot();const task=active=new AbortController();busy(true,'Vérification et détourage de la photo…');
  try{
   raw=await makePortrait(file.files[0],task.signal);task.signal.throwIfAborted();busy(true,'Création de votre essayage…');
   const {media,ticket}=await generate('photo',raw);task.signal.throwIfAborted();
   preview=media;redo=ticket;raw=undefined;imageURL=URL.createObjectURL(preview);still.src=imageURL;presentPhoto();
   message(caps.video?'La pièce vous convient ? Vous pouvez lancer le défilé.':'Votre aperçu est prêt. Le défilé vidéo n’est pas disponible pour l’instant.');
  }catch(e){if(!task.signal.aborted)message(e.message||'Impossible de créer cet essayage.')}
  finally{raw=undefined;if(active===task){active=null;busy(false)}}
 };
 photo.onclick=()=>{presentPhoto();message('')};
 movie.onclick=async()=>{
  if(!caps?.video||pending||!preview||!redo)return;
  if(videoBlob){presentFilm();message('');return}
  const task=active=new AbortController();busy(true,'Création de votre défilé…');
  try{
   const {media}=await generate('video',preview,redo);task.signal.throwIfAborted();
   videoBlob=media;videoURL=URL.createObjectURL(media);film.src=videoURL;presentFilm();message('');
  }catch(e){if(!task.signal.aborted){presentPhoto();message(e.message||'Le défilé est indisponible. Votre photo reste visible.')}}
  finally{if(active===task){active=null;busy(false)}}
 };
 window.addEventListener('pagehide',()=>{
  if(uploaded&&flow)void eraseMedia(flow,{silent:true});
  for(const id of pendingErasure)void eraseMedia(id,{silent:true});
  active?.abort();resetMedia();form.reset()
 });
 caps=await fetch(route,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(6000)}).then(r=>r.ok?r.json():null).catch(()=>null);
 btnRun.hidden=false;syncButton();
}

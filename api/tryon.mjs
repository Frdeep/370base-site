import {createCipheriv,createDecipheriv,createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {catalog} from '../catalog.js';
import {tryOnPieces} from '../tryon-skus.js';

const PRIVATE_HOST=/^https:\/\/[a-z\d][a-z\d-]{2,100}\.hf\.space$/;
const demoHosts=new Set(['https://fashn-ai-fashn-vton-1-5.hf.space','https://lightricks-ltx-2-3.hf.space']);
const maxPhoto=1_900_000, maxMedia=14_000_000, lifetime=7*60_000;
const originHost=(process.env.TRYON_ORIGIN||'').replace(/\/$/,'');
const vendors={photo:process.env.TRYON_FASHN_SPACE,video:process.env.TRYON_LTX_SPACE};
const vendorOk=value=>PRIVATE_HOST.test(value||'')&&!demoHosts.has(value);
const token=process.env.TRYON_HF_TOKEN;
const secret=process.env.TRYON_SESSION_SECRET;
const infrastructure=process.env.TRYON_ZERO_GPU_ONLY==='1'&&Boolean(token&&secret?.length>=40&&originHost);
const enabled=infrastructure&&process.env.TRYON_PRIVACY_VERIFIED==='1';
const fixtureHash=process.env.TRYON_SYNTHETIC_SHA;
const testOnly=infrastructure&&!enabled&&/^[a-f0-9]{64}$/.test(fixtureHash||'');
// A disabled video backend must neither receive data nor take part in photo-only erasure.
const videoConfigured=process.env.TRYON_VIDEO_APPROVED==='1'&&vendorOk(vendors.video);
const allowed=Object.freeze({photo:enabled&&vendorOk(vendors.photo),video:enabled&&videoConfigured});
const permitted=(mode,tested)=>allowed[mode]||(tested&&testOnly&&(mode==='photo'?vendorOk(vendors.photo):mode==='video'&&videoConfigured));
const key=secret?createHash('sha256').update(secret).digest():null;
const sku=new Map(catalog.filter(x=>Object.hasOwn(tryOnPieces,x.id)).map(x=>[x.id,x]));
const cookieName='__Host-370-tryon';
const privacyCache=new Map();
const erasureCache=new Map();
const flowPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function sessionId(sid,flow){
 if(typeof flow!=='string'||!flowPattern.test(flow))throw problem(400,'Session d’essayage invalide.');
 return createHmac('sha256',key).update(sid).update(':').update(flow).digest('hex').slice(0,48);
}
function assertOrigin(req){
 if(req.headers.origin!==originHost||req.headers['sec-fetch-site']==='cross-site')throw problem(403,'Origine de la demande invalide.');
}
const framingErrors=new Set(['Choisissez une photo où vous êtes seul, debout et bien éclairé.','La tête et les deux pieds doivent être entièrement visibles.','Prenez une photo debout, bien de face et suffisamment proche.','Choisissez une photo nette, cadrée en plein pied.','Détourage indisponible. Essayez avec un fond plus simple.','Reculez légèrement pour que toute la silhouette entre dans le cadre.']);
const headers={Authorization:'Bearer '+token};
const windowMs=15*60_000,buckets=new Map();
const prompt='Photorealistic retail fitting film. Same fully dressed adult, same outfit, face, size, stitching, cuffs, hem and exact fabric color throughout. Locked portrait camera, full figure with space above the head and below both shoes. Small natural step toward camera, then one continuous natural clockwise full 360 degree turn, showing the right profile, full square back, left profile, then stops at front and holds still until the end. Exactly one turn; never start a second turn. No jump cuts, no mirrored or reversed movement, no camera move, no cropping, no text. Soft neutral white studio light. Silent.';
class Failure extends Error{constructor(status,message){super(message);this.status=status}}
const problem=(status,message)=>new Failure(status,message);
const privateHeaders={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'};
function json(res,code,body){if(res.headersSent){res.destroy();return}res.writeHead(code,{'Content-Type':'application/json; charset=utf-8',...privateHeaders});res.end(JSON.stringify(body))}
function readCookie(req){return req.headers.cookie?.match(/(?:^|;\s*)__Host-370-tryon=([a-f0-9]{48})(?:;|$)/)?.[1]}
function checksum(bytes){return createHash('sha256').update(bytes).digest('hex')}
function same(a,b){return typeof a==='string'&&typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b))}
function signed(payload){
 const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);
 const out=Buffer.concat([c.update(JSON.stringify({...payload,expires:Date.now()+lifetime})),c.final()]);
 return Buffer.concat([iv,c.getAuthTag(),out]).toString('base64url');
}
function open(ticket,sid,scope){
 if(typeof ticket!=='string'||ticket.length>1800||!/^[a-zA-Z0-9_-]+$/.test(ticket))throw problem(400,'Essai invalide.');
 try{
  const b=Buffer.from(ticket,'base64url'),c=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));
  c.setAuthTag(b.subarray(12,28));const d=JSON.parse(Buffer.concat([c.update(b.subarray(28)),c.final()]));
  if(!same(d.sid,sid)||d.scope!==scope||d.expires<Date.now())throw Error();
  return d
 }catch{throw problem(403,'Cet essai a expiré. Recréez votre aperçu.')}
}
function gate(ip){
 const now=Date.now(); for(const [k,v] of buckets){if(v.until<=now)buckets.delete(k)}
 if(!buckets.has(ip)&&buckets.size>=300)throw problem(429,'Les créneaux gratuits sont occupés. Réessayez plus tard.');
 const v=buckets.get(ip)||{until:now+windowMs,num:0};
 if(v.num>=4)throw problem(429,'La limite d’essais est atteinte. Réessayez plus tard.');
 v.num++;buckets.set(ip,v);
}
async function sizeLimited(res,limit){
 const list=[];let len=0;
 for await(const part of res.body){len+=part.byteLength;if(len>limit)throw problem(502,'Le résultat reçu est trop volumineux.');list.push(part)}
 return Buffer.concat(list,len);
}
async function inbound(req){
 const parts=[];let n=0;for await(const chunk of req){n+=chunk.byteLength;if(n>maxPhoto+18_000)throw problem(413,'La photo est trop volumineuse.');parts.push(chunk)}
 try{return await new Response(Buffer.concat(parts,n),{headers:{'Content-Type':req.headers['content-type']||''}}).formData()}catch{throw problem(400,'Impossible de lire la photo.')}
}
function magic(data){if(data[0]===255&&data[1]===216&&data[2]===255)return 'image/jpeg';if(data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png';if(data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP')return 'image/webp';return null}
async function http(url,options={}){
 let response;
 try{response=await fetch(url,{...options,redirect:'error',signal:options.signal||AbortSignal.timeout(105_000)})}
 catch{throw problem(503,'Le moteur gratuit ne répond pas. Réessayez plus tard.')}
 if(response.status===429)throw problem(429,'Le moteur limite les demandes. Réessayez plus tard.');
 if(response.status===503)throw problem(503,'Le moteur ne répond pas pour le moment. Réessayez plus tard.');
 if(!response.ok)throw problem(502,'Le moteur n’a pas pu terminer cet essai.');
 return response
}
async function verifyPrivate(base){
 const cached=privacyCache.get(base);if(cached&&cached>Date.now())return;
 let r;
 try{r=await fetch(base+'/gradio_api/info',{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(6000)})}catch{}
 if(!r||![401,403,404].includes(r.status))throw problem(503,'Le traitement privé n’est pas disponible.');
 await r.body?.cancel().catch(()=>{});
 privacyCache.set(base,Date.now()+60_000);
}
function jsonCall(url,obj,auth=headers){return http(url,{method:'POST',headers:{...auth,'content-type':'application/json'},body:JSON.stringify(obj)})}
async function erasureCapable(base){
 await verifyPrivate(base);
 const cached=erasureCache.get(base);if(cached&&cached>Date.now())return;
 const r=await http(base+'/370-private-session',{headers,signal:AbortSignal.timeout(6000)});
 if((await r.json()).erasure!=='session-v1')throw problem(503,'Le traitement privé n’est pas disponible.');
 erasureCache.set(base,Date.now()+60_000)
}
async function providerSession(base,method,session){
 const r=await http(base+'/370-private-session/'+method,{method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({session}),signal:AbortSignal.timeout(7500)});
 return r.json()
}
async function assertOpen(base,session){
 if((await providerSession(base,'status',session)).closed!==false)throw problem(410,'Cet essayage a été fermé.');
}
async function erase(req,res,sid){
 assertOrigin(req);
 const chunks=[];let total=0;for await(const chunk of req){total+=chunk.byteLength;if(total>1000)throw problem(400,'Session invalide.');chunks.push(chunk)}
 let flow;try{flow=JSON.parse(Buffer.concat(chunks).toString('utf8')).flow}catch{}
 const session=sessionId(sid,flow);
 const targets=[...new Set([vendors.photo,...(videoConfigured?[vendors.video]:[])].filter(vendorOk))];
 if(!targets.length)throw problem(503,'La suppression n’a pas pu être confirmée.');
 const results=await Promise.allSettled(targets.map(async base=>{
  await erasureCapable(base);
  const result=await providerSession(base,'erase',session);
  if(result.closed!==true||!Number.isSafeInteger(result.removed)||result.removed<0)throw problem(503,'Effacement non confirmé.');
  return result.removed;
 }));
 if(results.some(x=>x.status!=='fulfilled'))throw problem(503,'La suppression n’a pas pu être confirmée.');
 return json(res,200,{erased:true,...(testOnly?{filesRemoved:results.reduce((n,r)=>n+r.value,0)}:{})})
}
async function upload(base,bytes,kind,session,role){
 const body=new FormData(),ext=kind==='image/jpeg'?'jpg':kind.split('/')[1];
 const filename='370-'+session+'-'+role+'-'+randomBytes(6).toString('hex')+'.'+ext;
 body.append('files',new Blob([bytes],{type:kind}),filename);
 const result=await (await http(base+'/gradio_api/upload',{method:'POST',headers,body,signal:AbortSignal.timeout(23_000)})).json();
 if(!Array.isArray(result)||!/^\/[^\r\n]{2,700}$/.test(result[0]||'')||!result[0].endsWith('/'+filename))throw problem(502,'Le traitement de la photo n’a pas démarré.');
 return {path:result[0],meta:{_type:'gradio.FileData'}};
}
function providerFile(base,descriptor){
 let url;try{url=new URL(descriptor?.url||'',base)}catch{throw problem(502,'Lien média invalide.')}
 if(url.origin!==base||!url.pathname.startsWith('/gradio_api/file=')||url.username||url.password)throw problem(502,'Lien média inattendu.');
 return url
}
async function start(req,res,sid){
 assertOrigin(req);
 if(!permitted('photo',true))throw problem(503,'L’essayage n’est pas encore ouvert.');
 if(!req.headers['content-type']?.startsWith('multipart/form-data;'))throw problem(415,'Sélectionnez une photo.');
 if(Number(req.headers['content-length'])>maxPhoto+18_000)throw problem(413,'La photo est trop volumineuse.');
 const fd=await inbound(req),mode=fd.get('mode'),piece=fd.get('piece'),color=fd.get('coloris');
 const session=sessionId(sid,fd.get('flow'));
 if(!['photo','video'].includes(mode)||!permitted(mode,true))throw problem(503,'La vidéo gratuite n’est pas disponible. Votre aperçu reste visible.');
 const fixed=sku.get(piece)?.variants.find(v=>v.color===color&&v.image);
 if(!fixed||fd.get('accord')!=='1')throw problem(400,'Choisissez une pièce de la bêta et confirmez votre accord.');
 const file=fd.get('photo');
 if(!file?.arrayBuffer||file.size<500||file.size>maxPhoto)throw problem(413,'La photo n’a pas la bonne taille.');
 const data=Buffer.from(await file.arrayBuffer());const type=magic(data);
 if(!enabled&&mode==='photo'&&!same(fixtureHash,checksum(data)))throw problem(403,'Les essais réels ne sont pas encore ouverts.');
 if(!type)throw problem(415,'Choisissez une photo JPEG, PNG ou WebP.');
 if(mode==='video'){
  const approved=open(fd.get('ticket'),sid,'preview');
  if(approved.session!==session||approved.piece!==piece||approved.color!==color||!same(approved.sha,checksum(data)))throw problem(400,'Validez d’abord l’aperçu de cette pièce.');
 }
 const ip=String(req.headers['x-real-ip']||req.socket?.remoteAddress||sid).split(',')[0];gate(ip);
 const base=vendors[mode];await erasureCapable(base);await assertOpen(base,session);const person=await upload(base,data,type,session,'person');let expected;
 if(mode==='photo'){
  const url=new URL(fixed.image);if(url.protocol!=='https:'||url.hostname!=='cdn.shopify.com')throw problem(502,'Photo catalogue non disponible.');
  url.searchParams.set('width','780');
  const garment=await sizeLimited(await http(url,{signal:AbortSignal.timeout(12_000)}),maxPhoto),garmentType=magic(garment);
  if(!garmentType)throw problem(502,'Photo catalogue non disponible.');
  const product=await upload(base,garment,garmentType,session,'product');
  await assertOpen(base,session);
  expected=await jsonCall(base+'/gradio_api/call/try_on',{data:[person,product,tryOnPieces[piece],'flat-lay',30,1.5,42,true,session]});
 }else{
  await assertOpen(base,session);
  expected=await jsonCall(base+'/gradio_api/call/generate_video',{data:[person,prompt,8,false,42,true,896,512,session]});
 }
 const {event_id}=await expected.json();
 if(!/^[a-zA-Z\d_-]{12,90}$/.test(event_id||''))throw problem(502,'La génération n’a pas démarré.');
 json(res,202,{job:signed({scope:'job',sid,session,mode,event_id,piece,color})});
}
function providerFailure(payload){
 let data;try{data=typeof payload==='string'?JSON.parse(payload):payload}catch{}
 const reason=typeof data==='string'?data:(typeof data?.error==='string'?data.error:null);
 if(reason&&/(?:zerogpu|gpu).{0,80}(?:quota|limit)|(?:quota|limit).{0,80}(?:zerogpu|gpu)/i.test(reason))return problem(429,'Le quota GPU gratuit est épuisé. Réessayez plus tard.');
 return problem(502,'Le moteur a interrompu la génération sans préciser la cause.');
}
async function providerEvent(url){
 const r=await http(url,{headers,signal:AbortSignal.timeout(105_000)}),reader=r.body.pipeThrough(new TextDecoderStream()).getReader();
 let buf='',kind='';
 try{
  while(true){const {value,done}=await reader.read();if(done)break;buf+=value;if(buf.length>60_000)throw problem(502,'La génération est indisponible.');
   let i;while((i=buf.indexOf('\n'))!==-1){
    const line=buf.slice(0,i).trim();buf=buf.slice(i+1);
    if(line.startsWith('event:'))kind=line.slice(6).trim();
    if(line.startsWith('data:')&&kind==='error')throw providerFailure(line.slice(5));
    if(line.startsWith('data:')&&kind==='complete'){let value;try{value=JSON.parse(line.slice(5))}catch{};return value}
   }
  }
 }finally{await reader.cancel().catch(()=>{})}
 throw problem(502,'Le moteur n’a pas renvoyé de résultat.');
}
async function finish(res,job,sid){
 const {mode,event_id,piece,color,session}=open(job,sid,'job');const base=vendors[mode];
 if(!permitted(mode,true))throw problem(503,'Le moteur n’est pas disponible.');
 await erasureCapable(base);await assertOpen(base,session);
 const result=await providerEvent(base+'/gradio_api/call/'+(mode==='photo'?'try_on':'generate_video')+'/'+event_id);
 await assertOpen(base,session);
 const file=result?.[0];
 if(!file&&mode==='photo'){
  if(framingErrors.has(result?.[1]))throw problem(422,result[1]);
  if(typeof result?.[1]==='string'&&result[1])throw providerFailure({error:result[1]});
 }
 const download=providerFile(base,mode==='video'?file?.video??file:file);
 if(!decodeURIComponent(download.pathname).split('/').at(-1).startsWith('370-'+session+'-result-'))throw problem(502,'Média hors session.');
 const media=await http(download,{headers,signal:AbortSignal.timeout(18_000)});
 if(mode==='photo'){
  const bytes=await sizeLimited(media,maxPhoto),type=magic(bytes);
  if(!type)throw problem(502,'Le moteur n’a pas renvoyé une image.');
  res.writeHead(200,{...privateHeaders,'Content-Type':type,'X-Tryon-Preview':signed({scope:'preview',sid,session,sha:checksum(bytes),piece,color})});res.end(bytes);return
 }
 const length=Number(media.headers.get('content-length'));
 if(!media.headers.get('content-type')?.toLowerCase().startsWith('video/mp4')||!Number.isFinite(length)||length<=500||length>maxMedia)throw problem(502,'Le moteur n’a pas renvoyé une vidéo lisible.');
 res.writeHead(200,{...privateHeaders,'Content-Type':'video/mp4','Content-Length':length});
 await pipeline(Readable.fromWeb(media.body),res);
}
export default async function handler(req,res){
 const u=new URL(req.url,'http://localhost'),job=u.searchParams.get('job');
 let sid=readCookie(req);
 try{
  if(req.method==='GET'&&!job){
   if((allowed.photo||(testOnly&&u.searchParams.get('verify')==='synthetic'))&&!sid)res.setHeader('Set-Cookie',cookieName+'='+randomBytes(24).toString('hex')+'; Path=/; Max-Age=3600; Secure; HttpOnly; SameSite=Strict');
   return json(res,200,allowed)
  }
  if(!enabled&&!testOnly)return json(res,503,{message:'L’essayage n’est pas encore ouvert.'});
  if(!sid)return json(res,403,{message:'Actualisez la page pour ouvrir votre session.'});
  if(req.method==='POST'&&u.searchParams.get('action')==='close')return await erase(req,res,sid);
  if(req.method==='POST')return await start(req,res,sid);
  if(req.method==='GET'&&job)return await finish(res,job,sid);
  return json(res,405,{message:'Action non disponible.'})
 }catch(e){return json(res,e instanceof Failure?e.status:503,{message:e instanceof Failure?e.message:'La génération a été interrompue. Réessayez plus tard.'})}
}

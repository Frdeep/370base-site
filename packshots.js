const cache = new Map();
// Neutral studio backgrounds are removed from the connected perimeter only.
// Interior whites, labels, light clothing and seams are kept.
export function isolatePackshot(url) {
 if(cache.has(url))return cache.get(url);
 const task=(async()=>{
  const im=await new Promise((resolve,reject)=>{const a=new Image();a.crossOrigin='anonymous';a.onload=()=>resolve(a);a.onerror=reject;a.src=url});
  const max=720, scale=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)), w=Math.round(im.naturalWidth*scale), h=Math.round(im.naturalHeight*scale);
  if(w<2||h<2)throw Error('Missing product image');
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,w,h);
  const px=ctx.getImageData(0,0,w,h), d=px.data, n=w*h;
  let transparent=0;for(let i=3;i<d.length;i+=4)if(d[i]<32)transparent++;
  if(transparent>n/40)return url;
  const edge=[];for(let x=0;x<w;x+=Math.max(1,w>>5)){edge.push((x<<2),(n-w+x)<<2)}for(let y=0;y<h;y+=Math.max(1,h>>5)){edge.push((y*w)<<2,(y*w+w-1)<<2)}
  const sample=edge.map(j=>Math.min(d[j],d[j+1],d[j+2])).sort((a,b)=>a-b);
  const bright=sample[Math.min(sample.length-1,Math.floor(sample.length*.73))];
  if(bright<240)throw Error('Non-neutral background');
  const cutoff=Math.max(240,Math.min(250,bright-5));
  const mask=new Uint8Array(n), q=new Uint32Array(n);let start=0,end=0;
  function seed(i){if(mask[i])return;const j=i*4,min=Math.min(d[j],d[j+1],d[j+2]),max=Math.max(d[j],d[j+1],d[j+2]);if(d[j+3]<32||(min>=cutoff&&max-min<=15)){mask[i]=1;q[end++]=i}}
  for(let x=0;x<w;x++){seed(x);seed(n-w+x)}for(let y=0;y<h;y++){seed(y*w);seed(y*w+w-1)}
  while(start<end){const i=q[start++],x=i%w;if(x>0)seed(i-1);if(x<w-1)seed(i+1);if(i>=w)seed(i-w);if(i+w<n)seed(i+w)}
  if(end/n<.15||end/n>.96)throw Error('Unsafe product mask');
  for(let i=0;i<n;i++){const j=i*4;if(mask[i]){d[j+3]=0;continue}const x=i%w;const near=(x>0&&mask[i-1])||(x<w-1&&mask[i+1])||(i>=w&&mask[i-w])||(i+w<n&&mask[i+w]);if(near){const white=Math.min(d[j],d[j+1],d[j+2]);if(white>cutoff-12)d[j+3]=Math.min(d[j+3],Math.round(255*Math.max(.2,(cutoff-white+2)/14)))}}
  ctx.putImageData(px,0,0);
  const blob=await new Promise(resolve=>cv.toBlob(resolve,'image/webp',.94));if(!blob)throw Error('No cutout');
  return URL.createObjectURL(blob);
 })();
 cache.set(url,task);task.catch(()=>cache.delete(url));
 return task;
}

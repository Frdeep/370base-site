// Decode locally and remove EXIF. Full-body detection and matting run on the private CPU worker.
export async function makePortrait(file,signal){
 if(!file?.size||file.size>12_000_000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choisissez une image JPG, PNG ou WebP de moins de 12 Mo.');
 const url=URL.createObjectURL(file),img=new Image();
 try{
  img.src=url;try{await img.decode()}catch{throw Error('Cette photo n’est pas lisible.')}
  signal?.throwIfAborted();
  const {naturalWidth:w,naturalHeight:h}=img;
  if(w<330||h<450||w*h>32_000_000)throw Error('Choisissez une photo nette, de taille raisonnable et cadrée en plein pied.');
  const scale=Math.min(1,1100/Math.max(w,h)),src=document.createElement('canvas');
  src.width=Math.round(w*scale);src.height=Math.round(h*scale);
  const ctx=src.getContext('2d',{alpha:false});ctx.fillStyle='#faf9f7';ctx.fillRect(0,0,src.width,src.height);ctx.drawImage(img,0,0,src.width,src.height);
  return await new Promise((resolve,reject)=>src.toBlob(blob=>blob?resolve(blob):reject(Error('Impossible de préparer cette image.')),'image/jpeg',.89));
 }finally{URL.revokeObjectURL(url)}
}

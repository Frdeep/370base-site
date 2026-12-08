const palette={'Noir':'#212122','Vert foncé':'#253c32','Gris chiné':'#a1a1a0','Gris anthracite':'#444447','Café':'#624438','Bleu marine':'#23304a','Marron':'#583e32','Rouge pastèque':'#e46070','Gris avoine':'#bcb6a8','Vert sapin':'#34493b','Blanc':'#ececeb','Jaune':'#e7c44d','Sable':'#cfbd9d','Thé au lait':'#c6a889','Camel grisé':'#aa927a','Bleu vif':'#2958a6','Gris carbone':'#57575a','Bleu ciel':'#9ec3da','Mauve':'#a69ab8','Vert de gris':'#7b9b8e','Abricot doux':'#eac1a7','Gris clair':'#c3c4c6','Vert clair':'#a7c398','Gris ardoise':'#5f6b77','Rose':'#d99cae','Rouge brique':'#9e4034','Bleu':'#456d9c','Abricot':'#deaa8d','Rouge':'#b6282b','Kaki':'#666b4b','Beige':'#cbbda6','Aubergine':'#644750'};
const paths={
 Femme:[
 ['M99 77 L111 73 Q135 77 149 83 L159 79 L166 87 L163 95 Q183 103 184 142 L190 171 L185 181 Q199 188 203 216 L195 218 L183 208 L178 195 L119 196 L100 203 L105 217 L92 225 Q73 222 62 192 L59 173 L70 137 L80 108 Z','M115 197 L178 193 Q201 203 200 222 L194 273 L184 380 L176 443 L159 459 L133 455 L143 303 L135 309 L116 385 L94 459 L55 454 L64 406 L91 303 L101 239 L117 222 L117 214 L104 217 Z'],
 ['M97 76 L113 72 L140 79 L152 80 L162 79 L166 91 L161 98 Q183 110 188 144 L192 176 L188 185 L202 207 L201 216 L189 220 L178 196 L116 197 L102 203 L105 215 L94 225 Q74 224 66 202 L57 176 L67 143 L78 113 Z','M116 197 L181 195 Q200 206 201 219 L191 300 L185 368 L174 449 L163 456 L133 454 L142 305 L132 320 L117 382 L96 458 L54 455 L58 423 L85 319 L100 242 L118 222 L117 215 L104 217 Z']],
 Homme:[
 ['M38 165 L55 125 Q65 101 82 92 L106 77 Q126 97 146 77 Q185 86 198 126 L215 165 L192 176 L181 173 L179 225 L172 239 Q128 251 78 240 L74 216 L73 173 L54 175 Z','M76 226 L87 239 Q127 249 173 234 L181 227 L185 265 L185 348 L189 413 L181 451 L148 457 L140 439 L132 307 L125 269 L121 305 L109 438 L100 455 L68 455 L59 441 L64 378 L63 277 Z'],
 ['M40 167 Q39 100 81 87 L91 80 L86 72 L94 65 L107 69 L116 84 L135 85 L144 69 L157 63 L165 72 L160 85 L176 92 Q202 104 207 156 L206 191 L199 219 L185 237 L174 229 Q130 247 80 231 L66 238 Q50 226 44 207 Z','M68 236 L77 230 Q128 247 176 233 L186 240 L182 276 L187 406 L186 440 L175 460 L145 458 L139 440 L133 316 L125 263 L115 325 L110 438 L103 457 L68 455 L59 440 L63 404 L62 294 Z']],
 Enfant:[
 ['M83 146 L83 139 L98 141 L108 152 L126 151 L134 139 L144 139 L149 150 L163 160 Q176 168 183 198 L181 220 L171 240 L158 249 L159 278 Q118 287 72 280 L74 251 Q49 244 49 218 L53 194 Q57 171 72 157 Z','M72 282 L154 280 L160 312 L165 418 L159 438 L148 448 L128 448 L120 430 L113 342 L107 327 L99 424 L89 445 L65 447 L59 431 L62 328 Z'],
 ['M92 152 Q116 162 140 151 L158 159 L165 174 Q176 194 176 220 L171 248 L159 273 L151 276 L146 267 Q116 280 83 272 L78 269 L76 278 L66 275 Q53 264 51 225 L54 204 L65 172 L76 160 Z','M78 277 L146 275 L156 279 L159 313 L162 420 L157 437 L148 447 L128 447 L121 429 L113 340 L108 328 L98 424 L90 441 L69 447 L62 439 L62 420 L67 324 Z']]
};
const images=new Map();
function source(file){if(!images.has(file))images.set(file,new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src='./assets/'+file}));return images.get(file)}
export async function painted(canvas,group,index,look,choices,stillCurrent){
 const im=await source(look.asset);if(!stillCurrent())return;
 const w=250,h=500,ctx=canvas.getContext('2d',{willReadFrequently:true});canvas.width=w;canvas.height=h;
 ctx.drawImage(im,im.width*(look.position/150),0,im.width/3,im.height,0,0,w,h);
 if(choices.every((c,i)=>c===look.items[i][1]))return;
 const data=ctx.getImageData(0,0,w,h), p=data.data,tgt=document.createElement('canvas');tgt.width=w;tgt.height=h;
 const mc=tgt.getContext('2d',{willReadFrequently:true});
 choices.forEach((value,i)=>{
  const base=look.items[i][1];if(value===base||!palette[value])return;
  mc.clearRect(0,0,w,h);mc.fill(new Path2D(paths[group][index][i]));const mask=mc.getImageData(0,0,w,h).data;
  const target=palette[value].slice(1).match(/../g).map(x=>parseInt(x,16));
  const baseline={'Noir':33,'Aubergine':65,'Bleu ciel':165,'Gris chiné':150,'Rouge':96}[base]??95;
  for(let n=0;n<p.length;n+=4){if(!mask[n+3])continue;const lum=p[n]*.213+p[n+1]*.715+p[n+2]*.072;if(lum>233)continue;const delta=lum-baseline;const m=mask[n+3]/255;for(let j=0;j<3;j++)p[n+j]=p[n+j]*(1-m)+Math.max(0,Math.min(255,target[j]+delta*.83))*m;}
 });
 ctx.putImageData(data,0,0);
}

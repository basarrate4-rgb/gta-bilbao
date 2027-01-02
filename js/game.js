/* barrio: ?zona=indautxu carga Indautxu; por defecto Ametzola */
const ZONE=((new URLSearchParams(location.search).get('zona'))||'bilbao').toLowerCase().replace(/[^a-z]/g,''),AMZ=ZONE==='ametzola'||ZONE==='bilbao',BARRIO=ZONE==='ametzola'?'Ametzola':ZONE.charAt(0).toUpperCase()+ZONE.slice(1),ZF=ZONE==='ametzola'?{map:'data/ametzola.json',cat:'data/catastro.json',lid:'data/lidar',arb:'data/arboles.json',orto:'textures/orto.jpg'}:{map:'data/'+ZONE+'.json',cat:'data/'+ZONE+'_catastro.json',lid:'data/'+ZONE+'_lidar',arb:'data/'+ZONE+'_arboles.json',orto:'textures/'+ZONE+'_orto.jpg'};
{
const cv=document.getElementById('cv');
const starsEl=document.getElementById('stars'),toastEl=document.getElementById('toast'),hintEl=document.getElementById('hint'),streetEl=document.getElementById('street'),actBtn=document.getElementById('act'),jbEl=document.getElementById('jb'),jkEl=document.getElementById('jk');
const routeEl=document.getElementById('route'),routeTxt=document.getElementById('routeTxt'),arrEl=document.getElementById('arr');
let seed=12345;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const ad=(a,b)=>{let d=a-b;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d};
let D,WX,WY,NX,NY,mask,MW,MH,X0=0,Y0=0;const MC=4;
const cellAt=(x,y)=>{x-=X0;y-=Y0;if(x<0||y<0||x>=WX||y>=WY)return 0;return mask[(y/MC|0)*MW+(x/MC|0)]};
const walkable=v=>v===2||v===3||v===4;
function poly(c,p){c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath()}
function line(c,p){c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1])}
const rpts=r=>r.i.flatMap(i=>[NX(i),NY(i)]);
function inPoly(x,y,p){let c=false;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){const xi=p[i],yi=p[i+1],xj=p[j],yj=p[j+1];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}

if(!window.THREE){hintEl.textContent='No se ha podido cargar el motor 3D. Vuelve a abrir la página.'}
else{
/* ---------- escena 3D ---------- */
const R3=new THREE.WebGLRenderer({canvas:cv,antialias:true});R3.setPixelRatio(Math.min(2,devicePixelRatio||1));R3.outputColorSpace=THREE.LinearSRGBColorSpace;R3.shadowMap.enabled=true;R3.shadowMap.type=THREE.PCFSoftShadowMap;
/* amanecer en Bilbao: cielo azul oscuro que se aclara hacia el horizonte */
const scene=new THREE.Scene();
{const c=document.createElement('canvas');c.width=2;c.height=256;const q=c.getContext('2d'),gr=q.createLinearGradient(0,0,0,256);gr.addColorStop(0,'#1c2f5e');gr.addColorStop(.55,'#4f6ba3');gr.addColorStop(.85,'#8c97b8');gr.addColorStop(1,'#c7a487');q.fillStyle=gr;q.fillRect(0,0,2,256);scene.background=new THREE.CanvasTexture(c)}
scene.fog=new THREE.Fog('#6b7fa8',260,1100);
const cam=new THREE.PerspectiveCamera(62,1,.5,2500);
scene.add(new THREE.HemisphereLight('#a9bde0','#4d4a52',.68*Math.PI));
const sun=new THREE.DirectionalLight('#ffd2a6',.62*Math.PI);sun.position.set(900,260,-400);scene.add(sun);
/* sombras del sol de amanecer: un recuadro de sombra que acompaña al jugador */
const SUNDIR=new THREE.Vector3(900,260,-400).normalize();const PF={n:-120,t:0};sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);{const c=sun.shadow.camera;c.left=c.bottom=-170;c.right=c.top=170;c.near=10;c.far=900}sun.shadow.bias=-.0006;sun.shadow.normalBias=.6;scene.add(sun.target);
const shadowize=()=>scene.traverse(o=>{if(!o.isMesh)return;const big=o.geometry&&o.geometry.boundingSphere===null&&o.geometry.computeBoundingSphere();const r=o.geometry&&o.geometry.boundingSphere?o.geometry.boundingSphere.radius:0;
 if(o.isInstancedMesh){o.receiveShadow=true;o.castShadow=o.count<400&&r<12;return}o.receiveShadow=true;o.castShadow=r<1200&&!(o.material&&o.material.transparent)});
function resize(){const mmEl=document.getElementById('mm');if(mmEl){mmEl.width=mmEl.height=Math.round(132*Math.min(2,devicePixelRatio||1))}const W=innerWidth,H=innerHeight;R3.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix()}
resize();addEventListener('resize',resize);
const L=c=>new THREE.MeshLambertMaterial({color:c});

/* relieve real (Terrarium, AWS Open Data): altura del terreno en unidades del juego */
let EL=null;
function HT(x,y){if(!EL)return 0;const GX=EL.GX,GY=EL.GY,v=EL.v;let gx=(x-X0)/WX*(GX-1),gy=(y-Y0)/WY*(GY-1);gx=Math.max(0,Math.min(GX-1.001,gx));gy=Math.max(0,Math.min(GY-1.001,gy));
 const i=gx|0,j=gy|0,fx=gx-i,fy=gy-j,g=(a,c)=>v[c*GX+a];return(((g(i,j)*(1-fx)+g(i+1,j)*fx)*(1-fy)+(g(i,j+1)*(1-fx)+g(i+1,j+1)*fx)*fy)-EL.b)*EL.s}
/* suelo: calles pintadas en una textura */
const gc=document.createElement('canvas'),g2=gc.getContext('2d');let gTex=null;
function buildGround(){const GS=Math.min(1,Math.sqrt(10e6/(WX*WY)));gc.width=Math.ceil(WX*GS);gc.height=Math.ceil(WY*GS);const w=g2;w.setTransform(GS,0,0,GS,-X0*GS,-Y0*GS);w.lineJoin=w.lineCap='round';
 const bc=document.createElement('canvas');bc.width=bc.height=12;const q=bc.getContext('2d');q.fillStyle='#7d3d29';q.fillRect(0,0,12,12);
 const sh=['#c8693f','#d0754a','#bb5f3b','#d47d52'];let si=0;
 /* baldosa gris de las aceras de Bilbao */
 const tc=document.createElement('canvas');tc.width=tc.height=16;const tq=tc.getContext('2d');tq.fillStyle='#9a978f';tq.fillRect(0,0,16,16);tq.fillStyle='#b2afa7';
 for(const [x,y] of [[4,4],[12,12],[12,4],[4,12]]){tq.beginPath();tq.arc(x,y,x===y?2.6:1.4,0,7);tq.fill()}tq.fillStyle='rgba(0,0,0,.2)';tq.fillRect(0,0,16,.8);tq.fillRect(0,0,.8,16);
 const tile=w.createPattern(tc,'repeat');
 for(let by=0;by<2;by++)for(let bx=0;bx<2;bx++){const x=bx*6,y=by*6;for(let k=0;k<2;k++){q.fillStyle=sh[si++%4];if((bx+by)%2)q.fillRect(x+.5,y+.5+k*3,5,2.2);else q.fillRect(x+.5+k*3,y+.5,2.2,5)}}
 const brick=w.createPattern(bc,'repeat');
 w.fillStyle=brick;w.fillRect(X0,Y0,WX,WY);
 const kcol={g:'#5c9a45',pitch:'#3f8f4a',ped:brick,w:'#7fae93'};
 for(const p of D.polys){if(p.k==='b'||p.k==='st')continue;w.fillStyle=kcol[p.k];poly(w,p.p);w.fill()}
 /* plaza de Calixto Díez (Street View 2024-2026): losas grandes de granito gris en hiladas */
 {const pc=document.createElement('canvas');pc.width=40;pc.height=20;const pq=pc.getContext('2d');pq.fillStyle='#8d8c88';pq.fillRect(0,0,40,20);
  const tn=['#a9a8a3','#b2b1ac','#a2a19c','#aeada8'];pq.fillStyle=tn[0];pq.fillRect(.6,.6,19,9);pq.fillStyle=tn[1];pq.fillRect(20.6,.6,18.8,9);pq.fillStyle=tn[2];pq.fillRect(-9.4,10.6,19,8.8);pq.fillRect(30.6,10.6,9,8.8);pq.fillStyle=tn[3];pq.fillRect(10.6,10.6,19,8.8);
  for(let i=0;i<90;i++){pq.fillStyle=Math.random()<.5?'rgba(0,0,0,.05)':'rgba(255,255,255,.07)';pq.fillRect(Math.random()*40,Math.random()*20,1,1)}
  if(AMZ){w.save();w.fillStyle=w.createPattern(pc,'repeat');poly(w,PLZ);w.fill();w.restore()}
  w.fillStyle='#4e7a35';for(const c of PLANT)if(c.k!=='lamp'){poly(w,capsule(c));w.fill()}}
 for(const p of D.paths){if(p.t==='cy'){w.strokeStyle='#b8434f';w.lineWidth=p.w+3;line(w,p.p);w.stroke();w.setLineDash([6,8]);w.strokeStyle='#fff';w.lineWidth=1;line(w,p.p);w.stroke();w.setLineDash([])}
  else if(p.t==='pe'){w.strokeStyle='#b5b0a6';w.lineWidth=p.w+5;line(w,p.p);w.stroke();w.strokeStyle=brick;w.lineWidth=p.w-3;line(w,p.p);w.stroke()}
  else{w.strokeStyle=p.s?'#8f8a80':brick;w.lineWidth=p.w;line(w,p.p);w.stroke()}}
 for(const r of D.roads){w.strokeStyle=tile;w.lineWidth=r.w+12;line(w,rpts(r));w.stroke()}
 for(const r of D.roads){w.strokeStyle='#c9c5bc';w.lineWidth=r.w+2;line(w,rpts(r));w.stroke()}
 for(const r of D.roads){w.strokeStyle='#3a3e44';w.lineWidth=r.w;line(w,rpts(r));w.stroke()}
 w.setLineDash([14,16]);w.strokeStyle='#e8d96a';w.lineWidth=2.5;for(const r of D.roads)if(!r.o&&r.w>=34){line(w,rpts(r));w.stroke()}w.setLineDash([]);
 /* Labayru: calzada de adoquín de granito oscuro; Calixto Díez: plazas de aparcamiento OTA con líneas verdes */
 {const sc=document.createElement('canvas');sc.width=sc.height=8;const sq=sc.getContext('2d');sq.fillStyle='#24272b';sq.fillRect(0,0,8,8);const tn=['#3a3e43','#33373c','#41454a','#2e3236'];
  for(let y=0;y<8;y+=2)for(let x=-(y%4?1:0);x<8;x+=2){sq.fillStyle=tn[(x*3+y)&3];sq.fillRect(x+.15,y+.15,1.7,1.7)}const sett=w.createPattern(sc,'repeat');
  for(const r of D.roads)if(/Labayru/.test(r.n)){w.strokeStyle=sett;w.lineWidth=r.w;line(w,rpts(r));w.stroke()}
  const offP=(P,o)=>{const out=[];for(let j=0;j<P.length;j+=2){const a=Math.max(0,j-2),b=Math.min(P.length-2,j+2),dx=P[b]-P[a],dy=P[b+1]-P[a+1],l=Math.hypot(dx,dy)||1;out.push(P[j]-dy/l*o,P[j+1]+dx/l*o)}return out};
  for(const r of D.roads)if(/Calixto/.test(r.n)){const P=rpts(r);w.save();w.lineCap='butt';w.strokeStyle='#4fb0a8';for(const o of [-r.w/2+8,r.w/2-8]){w.lineWidth=1.2;w.setLineDash([]);line(w,offP(P,o));w.stroke();w.setLineDash([1.2,16]);w.lineWidth=8;line(w,offP(P,o<0?o-4:o+4));w.stroke()}w.restore()}}
/* Autonomía: aceras anchas de losa gris, carriles con líneas blancas y pasos de cebra en los cruces */
 {const AR=D.roads.filter(r=>/utonom|Gordoniz/.test(r.n));const sc=document.createElement('canvas');sc.width=sc.height=24;const sq=sc.getContext('2d');sq.fillStyle='#b9b6ae';sq.fillRect(0,0,24,24);sq.fillStyle='#c6c3bb';sq.fillRect(1,1,10,10);sq.fillRect(13,13,10,10);sq.fillStyle='rgba(0,0,0,.18)';sq.fillRect(0,0,24,.8);sq.fillRect(0,0,.8,24);sq.fillRect(0,12,24,.6);sq.fillRect(12,0,.6,24);const slab=w.createPattern(sc,'repeat');
  for(const r of AR){w.strokeStyle=slab;w.lineWidth=r.w+26;line(w,rpts(r));w.stroke();w.strokeStyle='#d8d5ce';w.lineWidth=r.w+3;line(w,rpts(r));w.stroke();w.strokeStyle='#34383d';w.lineWidth=r.w;line(w,rpts(r));w.stroke()}
  const offL=(L,o)=>{const out=[];for(let j=0;j<L.length;j+=2){const a=Math.max(0,j-2),b=Math.min(L.length-2,j+2),dx=L[b]-L[a],dy=L[b+1]-L[a+1],l=Math.hypot(dx,dy)||1;out.push(L[j]-dy/l*o,L[j+1]+dx/l*o)}return out};
  w.strokeStyle='rgba(240,240,236,.9)';for(const r of AR){const P=rpts(r);w.lineWidth=2;w.setLineDash([]);for(const o of [-r.w/2+3,r.w/2-3]){line(w,offL(P,o));w.stroke()}
   w.setLineDash([16,14]);for(const o of (r.w>=60?[-r.w/6,r.w/6]:[0])){line(w,offL(P,o));w.stroke()}w.setLineDash([])}
  const AP=AR.map(rpts);const nearA=(x,y)=>{for(const L of AP)for(let j=0;j<L.length-2;j+=2){const ax=L[j],ay=L[j+1],dx=L[j+2]-ax,dy=L[j+3]-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));if(Math.hypot(x-ax-dx*t,y-ay-dy*t)<20)return true}return false};
  w.fillStyle='rgba(245,245,240,.92)';for(const r of D.roads){if(/utonom/.test(r.n))continue;const P=rpts(r);for(const end of [0,1]){const i0=end?P.length-2:0,i1=end?P.length-4:2;if(i1<0||!nearA(P[i0],P[i0+1]))continue;
   const dx=P[i1]-P[i0],dy=P[i1+1]-P[i0+1],l=Math.hypot(dx,dy);if(l<50)continue;const ux=dx/l,uy=dy/l,cx=P[i0]+ux*48,cy=P[i0+1]+uy*48;w.save();w.translate(cx,cy);w.rotate(Math.atan2(uy,ux));for(let s=-r.w/2+2;s<r.w/2-2;s+=6)w.fillRect(-7,s,14,3.2);w.restore()}}}
 w.strokeStyle='#6f6f6f';w.lineWidth=1.5;for(const t of D.tram)for(const o of [-3,3]){w.save();w.translate(o,o);line(w,t);w.stroke();w.restore()}
 w.strokeStyle='rgba(0,0,0,.28)';w.lineWidth=12;for(const p of D.polys)if(p.k==='b'||p.k==='st'){poly(w,p.p);w.stroke()}
 w.textAlign='center';w.textBaseline='middle';w.font='700 12px Inter,system-ui,sans-serif';
 for(const r of D.roads){if(!r.n)continue;let best=null,bl=0;for(let j=0;j<r.i.length-1;j++){const a=r.i[j],b=r.i[j+1],l=Math.hypot(NX(b)-NX(a),NY(b)-NY(a));if(l>bl){bl=l;best=[a,b]}}
  if(!best||bl<w.measureText(r.n).width+30)continue;let an=Math.atan2(NY(best[1])-NY(best[0]),NX(best[1])-NX(best[0]));if(an>Math.PI/2)an-=Math.PI;if(an<-Math.PI/2)an+=Math.PI;
  w.save();w.translate((NX(best[0])+NX(best[1]))/2,(NY(best[0])+NY(best[1]))/2);w.rotate(an);w.fillStyle='rgba(255,255,255,.8)';w.fillText(r.n,0,0);w.restore()}
 if(gTex)gTex.needsUpdate=true}
function buildMask(){MW=Math.ceil(WX/MC);MH=Math.ceil(WY/MC);const m=document.createElement('canvas');m.width=MW;m.height=MH;const c=m.getContext('2d');
 c.scale(1/MC,1/MC);c.translate(-X0,-Y0);c.lineJoin=c.lineCap='round';c.fillStyle='#000';c.fillRect(X0,Y0,WX,WY);
 const col={g:'#ff0',pitch:'#ff0',ped:'#0ff',w:'#00f',b:'#f00',st:'#f00'};
 for(const p of D.polys)if(p.k!=='b'&&p.k!=='w'&&p.k!=='st'){c.fillStyle=col[p.k];poly(c,p.p);c.fill()}
 /* el agua va antes que calles y caminos: así puentes y muelles quedan transitables */
 for(const p of D.polys)if(p.k==='w'){c.fillStyle=col.w;poly(c,p.p);c.fill()}
 c.strokeStyle='#0ff';for(const p of D.paths)if(!p.s){c.lineWidth=p.w;line(c,p.p);c.stroke()}
 c.strokeStyle='#0f0';for(const r of D.roads){c.lineWidth=r.w;line(c,rpts(r));c.stroke()}
 for(const p of D.paths)if(p.s){c.lineWidth=p.w;line(c,p.p);c.stroke()}
 for(const p of D.polys)if(p.k==='b'||p.k==='st'){c.fillStyle=col[p.k];poly(c,p.p);c.fill()}
 /* calles y pasos que cruzan edificios (galerías, pasadizos, calles cubiertas): se vuelven a abrir */
 c.strokeStyle='#0f0';for(const r of D.roads){c.lineWidth=r.w*.8;line(c,rpts(r));c.stroke()}
 c.strokeStyle='#0ff';for(const p of D.paths)if(p.t!=='se'){c.lineWidth=Math.min(p.w,12)*.7;line(c,p.p);c.stroke()}
 const px=c.getImageData(0,0,MW,MH).data;mask=new Uint8Array(MW*MH);
 for(let i=0;i<MW*MH;i++){const r=px[4*i],g=px[4*i+1],b=px[4*i+2];
  mask[i]=(r>128&&g<110)||(b>128&&r<110&&g<110)?0:(g>128&&r<110&&b<110)?1:(r>128&&g>128&&b<110)?3:(g>128&&b>128&&r<110)?4:2}}

/* edificios con ventanas, árboles */
let CULL=[],TREES=null,ALB=null,NB=null,ORTOTEX=null,ORTOCL=[];
/* texturas fotográficas CC0 (Poly Haven), en textures/ */
const TEXIMG={};
const loadTextures=()=>Promise.all(Object.entries({asph:'asphalt_02',leaf:'leafy_grass',pav:'brick_pavement_02',cob:'cobblestone_floor_01',brick:'red_brick_03',plas:'plaster_grey_04',bR:'fachadas/Bricks101',bO:'fachadas/Bricks105',bD:'fachadas/Bricks097',bW:'fachadas/Bricks060',pC:'fachadas/Plaster001',pW:'fachadas/Plaster003',pG:'fachadas/Plaster005'}).map(([k,f])=>new Promise(r=>{const i=new Image();i.onload=()=>{TEXIMG[k]=i;r()};i.onerror=()=>r();i.src='textures/'+f+'.jpg'})));
const photoPat=(q,k,sc)=>{const i=TEXIMG[k];if(!i)return null;const p=q.createPattern(i,'repeat');if(p.setTransform&&window.DOMMatrix)p.setTransform(new DOMMatrix().scale(sc));return p};
const GZ=[1220,410],inGZ=(x,y)=>AMZ&&Math.hypot(x-GZ[0],y-GZ[1])<420;
/* plaza de Calixto Díez: triángulo entre Gordóniz, Labayru y el tramo peatonal de Calixto Díez, con jardineras curvas elevadas */
const PLZ=[1188,388,1322,388,1322,222];
/* Calixto Díez al sur de Labayru y acera sur de Labayru (Street View 2024-2026) */
/* Andrés Isasi (Street View 2025): bloques blancos nuevos, nave antigua naranja con portones, ladrillo con ventanas corridas y una obra con grúa */
const inAI=(x,y)=>AMZ&&x>1390&&x<2260&&y>1600&&y<1900;
const inCD=(x,y)=>AMZ&&y>398&&y<760&&x>1205&&x<1465;
const PLANT=!AMZ?[]:[{a:[1214,372],b:[1300,250],r:5.5},{a:[1222,377],b:[1296,377],r:4.5},{a:[1262,318],b:[1290,300],r:7}];
const capsule=c=>{const [ax,ay]=c.a,[bx,by]=c.b,dx=bx-ax,dy=by-ay,l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l,nx=-uy,ny=ux,out=[];
 for(let i=0;i<=12;i++){const t=Math.PI/2+i*Math.PI/12,cx=Math.cos(t),sy=Math.sin(t);out.push(bx+ux*(-sy)*0+(nx*cx*0),0)}out.length=0;
 for(let i=0;i<=12;i++){const t=-Math.PI/2+i*Math.PI/12;out.push(bx+(ux*Math.cos(t)+nx*Math.sin(t))*c.r,by+(uy*Math.cos(t)+ny*Math.sin(t))*c.r)}
 for(let i=0;i<=12;i++){const t=Math.PI/2+i*Math.PI/12;out.push(ax+(ux*Math.cos(t)+nx*Math.sin(t))*c.r,ay+(uy*Math.cos(t)+ny*Math.sin(t))*c.r)}return out};
function buildCity(){
 const AN=R3.capabilities.getMaxAnisotropy();
 const mkTex=(w,h,draw,ru,rv)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(ru,rv);t.anisotropy=AN;return new THREE.MeshLambertMaterial({map:t})};
 const pane=c=>Math.random()<.2?'#f6c76a':c;
 const brickBay=(q,x,col)=>{q.fillStyle=col;q.fillRect(x,0,64,64);q.fillStyle='rgba(0,0,0,.16)';for(let y=2;y<64;y+=4)q.fillRect(x,y,64,1);
  q.fillStyle='#f3f1ec';q.fillRect(x+16,10,32,38);q.fillStyle='#2f3a44';q.fillRect(x+19,13,26,32);q.fillStyle='#f3f1ec';q.fillRect(x+31,13,2,32);q.fillStyle=pane('#5d6f7f');q.fillRect(x+20,22,10,22);q.fillRect(x+34,22,10,22);
  q.fillStyle='#9a9da2';q.fillRect(x+19,13,26,8);q.fillStyle='#f3f1ec';q.fillRect(x+14,48,36,3)};
 const whiteBay=(q,x)=>{q.fillStyle='#f2f0eb';q.fillRect(x,0,64,64);q.fillStyle='#2b3640';q.fillRect(x+6,6,52,40);q.fillStyle=pane('#55697a');q.fillRect(x+8,8,22,36);q.fillRect(x+34,8,22,36);
  q.fillStyle='#d8d4cc';q.fillRect(x+6,6,52,4);q.fillStyle='rgba(170,195,210,.85)';q.fillRect(x,38,64,12);q.fillStyle='#fff';q.fillRect(x,50,64,7);q.fillStyle='#c4c0b7';q.fillRect(x,57,64,2)};
 const oldBay=(q,x,col)=>{q.fillStyle=col;q.fillRect(x,0,64,64);q.fillStyle='#fbfaf6';q.fillRect(x+20,10,24,38);q.fillStyle=pane('#38434d');q.fillRect(x+22,12,20,34);
  q.fillStyle='#7c8a6e';q.fillRect(x+12,10,8,38);q.fillRect(x+44,10,8,38);q.fillStyle='rgba(0,0,0,.25)';for(let y=12;y<48;y+=3){q.fillRect(x+12,y,8,1);q.fillRect(x+44,y,8,1)}
  q.fillStyle='#d9d3c5';q.fillRect(x+16,48,32,3);q.fillStyle='#2a2a2a';q.fillRect(x+16,40,32,1.5);for(let i=x+17;i<x+48;i+=3)q.fillRect(i,40,1,8)};
 /* fachadas de 4x4 vanos, con algunas ventanas ya encendidas al amanecer */
 const big=f=>mkTex(256,256,q=>{for(let r=0;r<4;r++){q.save();q.translate(0,r*64);for(let c=0;c<4;c++)f(q,c*64,c);q.restore()}},1/48,1/42);
 const facades={white:big((q,x)=>whiteBay(q,x)),brick:big((q,x)=>brickBay(q,x,'#6b3a2f')),mix:big((q,x,c)=>c%2?whiteBay(q,x):brickBay(q,x,'#723d31')),brick2:big((q,x)=>brickBay(q,x,'#8a4a3a')),
  old1:big((q,x)=>oldBay(q,x,'#e3d6bb')),old2:big((q,x)=>oldBay(q,x,'#d4b07c')),old3:big((q,x)=>oldBay(q,x,'#c98f6e'))};
 const facadesLate=()=>{facades.o1=facades.alh;facades.o2=town('yyyy');facades.o3=town('ygyg')};
 const alhBay=(q,x)=>{q.fillStyle='#c4694a';q.fillRect(x,0,64,64);q.fillStyle='rgba(255,215,190,.22)';for(let y=3;y<64;y+=4)q.fillRect(x,y,64,1);q.fillStyle='rgba(90,35,20,.18)';for(let y=0;y<64;y+=4)for(let i=((y/4)%2)*6;i<64;i+=12)q.fillRect(x+i,y,1,3);
  q.fillStyle='#f4f2ee';q.fillRect(x+14,12,36,36);q.fillStyle=pane('#43515c');q.fillRect(x+17,15,30,30);q.fillStyle='#f4f2ee';q.fillRect(x+31,15,2,30);
  q.fillStyle='#ddd5c7';q.fillRect(x+17,15,30,14+Math.floor(Math.random()*6));q.fillStyle='rgba(0,0,0,.14)';for(let y=16;y<30;y+=2)q.fillRect(x+17,y,30,1);q.fillStyle='#ece7df';q.fillRect(x+12,48,40,3)};
 /* fachadas en alta resolución: torres del parque (franjas de ladrillo granate y revoco blanco) y laterales de La Alhóndiga */
 const hiTex=(draw,ru,rv,W,H)=>{const c=document.createElement('canvas');c.width=W||512;c.height=H||256;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(ru,rv);t.anisotropy=AN;return new THREE.MeshLambertMaterial({map:t})};
 GHI.hiTex=hiTex;GHI.facades=facades;
 const bricks=(q,x,y,w,h,tones,mortar)=>{const bp=photoPat(q,'brick',.1);if(bp){q.save();q.beginPath();q.rect(x,y,w,h);q.clip();q.fillStyle=bp;q.fillRect(x,y,w,h);q.globalCompositeOperation='color';q.fillStyle=tones[0];q.fillRect(x,y,w,h);q.globalCompositeOperation='multiply';q.globalAlpha=.35;q.fillStyle=tones[(tones.length/2)|0];q.fillRect(x,y,w,h);q.restore();return}q.fillStyle=mortar;q.fillRect(x,y,w,h);let r=0;for(let yy=y;yy<y+h;yy+=6){const off=(r++%2)*12;for(let xx=x-off;xx<x+w;xx+=24){const x1=Math.max(x,xx+1),x2=Math.min(x+w,xx+23);if(x2>x1){q.fillStyle=tones[(Math.random()*tones.length)|0];q.fillRect(x1,yy+1,x2-x1,Math.min(5,y+h-yy-1))}}}};
 const winAt=(q,x,y,frame,shut)=>{q.fillStyle='rgba(0,0,0,.25)';q.fillRect(x+27,y+21,74,76);q.fillStyle=frame;q.fillRect(x+29,y+23,70,72);
  const lit=Math.random()<.13,g=q.createLinearGradient(x+34,y+28,x+94,y+90);g.addColorStop(0,lit?'#ffe1a0':'#7d93a5');g.addColorStop(.42,lit?'#f4bb68':'#2a353f');g.addColorStop(.6,lit?'#e9a956':'#1f2830');g.addColorStop(1,lit?'#ffd38a':'#556b7e');q.fillStyle=g;q.fillRect(x+34,y+28,60,62);
  q.fillStyle='rgba(0,0,0,.35)';q.fillRect(x+34,y+28,60,3);q.fillRect(x+34,y+28,3,62);q.fillStyle='rgba(255,255,255,.12)';q.beginPath();q.moveTo(x+40,y+88);q.lineTo(x+56,y+30);q.lineTo(x+62,y+30);q.lineTo(x+46,y+88);q.fill();
  q.fillStyle=frame;q.fillRect(x+62.5,y+28,3,62);q.fillRect(x+34,y+58,60,1.5);const sh=6+Math.random()*44;q.fillStyle=shut;q.fillRect(x+34,y+28,60,sh);q.fillStyle='rgba(0,0,0,.2)';for(let k=y+30;k<y+28+sh;k+=2.5)q.fillRect(x+34,k,60,.6);q.fillStyle='rgba(0,0,0,.25)';q.fillRect(x+34,y+28+sh-1.5,60,1.5);
  q.fillStyle='#ece7dd';q.fillRect(x+25,y+95,78,5);q.fillStyle='rgba(0,0,0,.25)';q.fillRect(x+25,y+100,78,2)};
 const rend=(q,x,y)=>{q.fillStyle='#e4e2dd';q.fillRect(x,y,128,128);for(let i=0;i<120;i++){q.fillStyle=Math.random()<.5?'rgba(0,0,0,.025)':'rgba(255,255,255,.06)';q.fillRect(x+Math.random()*128,y+Math.random()*128,6,6)}};
 const DARK=['#5f3b31','#56352c','#684137','#50302a','#5b382f'],SAL=['#d98458','#cf7a50','#e08d62','#d47f55','#c9744b','#dc895d'];
 const tower=pat=>hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;if(pat[bx]==='b'){bricks(q,x,y,128,128,DARK,'#7d6157');winAt(q,x,y,'#f1efea','#a5a9ae')}else{rend(q,x,y);winAt(q,x,y,'#9aa0a6','#a5a9ae')}}},1/48,1/21,1024,512);
 facades.t0=tower('wwww');
 const brickVol=tower('bbbb');brickVol.map.repeat.set(1,1);
 const rendC=(q,x,y,c)=>{q.fillStyle=c;q.fillRect(x,y,128,128);{const pp=photoPat(q,'plas',.25);if(pp){q.save();q.globalCompositeOperation='multiply';q.globalAlpha=.45;q.fillStyle=pp;q.fillRect(x,y,128,128);q.restore()}}for(let i=0;i<120;i++){q.fillStyle=Math.random()<.5?'rgba(0,0,0,.03)':'rgba(255,255,255,.06)';q.fillRect(x+Math.random()*128,y+Math.random()*128,6,6)}};
 const town=pat=>hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128,c=pat[bx];if(c==='s'){bricks(q,x,y,128,128,SAL,'#e6bba0');winAt(q,x,y,'#f4f2ee','#ddd5c7')}else{rendC(q,x,y,c==='y'?'#d9c59c':'#8f949a');winAt(q,x,y,c==='y'?'#7f858b':'#e9e7e2','#c9c2b2')}}},1/48,1/21,1024,512);
 /* edificio contiguo a La Alhóndiga: paños beige con bandas grises y bajo con celosía de hormigón */
 facades.nb=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;rendC(q,x,y,'#d8c49c');q.fillStyle='#8c9298';q.fillRect(x,y+100,128,28);q.fillRect(x,y,18,128);q.fillStyle='rgba(0,0,0,.12)';q.fillRect(x+18,y,2,100);winAt(q,x,y,'#5f656b','#bdb5a6')}},1/48,1/21,1024,512);
 const nbBase=hiTex(q=>{q.scale(2,2);q.fillStyle='#cdb58e';q.fillRect(0,0,512,18);q.fillStyle='#3b3f43';q.fillRect(0,18,512,52);for(let x=0;x<512;x+=16)for(let y=18;y<70;y+=10){q.fillStyle='#d6d4ce';q.fillRect(x,y,16,10);q.fillStyle='#2e3236';q.fillRect(x+3,y+2.5,10,5)}q.fillStyle='#adb1b5';q.fillRect(0,70,512,58);for(let i=0;i<500;i++){q.fillStyle=Math.random()<.5?'rgba(0,0,0,.04)':'rgba(255,255,255,.08)';q.fillRect(Math.random()*512,70+Math.random()*58,5,5)}q.fillStyle='#9a9ea2';q.fillRect(0,70,512,2)},1/48,1/12,1024,256);NB={f:facades.nb.map,b:nbBase.map};
 /* Gordóniz, Labayru y Calixto Díez: revoco crema con recercados de terracota y balaustradas, ladrillo rojo con impostas claras, y revoco salmón */
 const wWood=(q,x,y,fr,sur)=>{if(sur){q.fillStyle=sur;q.fillRect(x+22,y+16,84,86)}q.fillStyle='rgba(0,0,0,.25)';q.fillRect(x+28,y+22,72,74);q.fillStyle=fr;q.fillRect(x+30,y+24,68,70);const lit=Math.random()<.12;
  const gg=q.createLinearGradient(x+35,y+29,x+93,y+89);gg.addColorStop(0,lit?'#ffe0a0':'#6f8597');gg.addColorStop(.45,lit?'#f2c27a':'#26313b');gg.addColorStop(1,lit?'#ffd28a':'#4c6172');q.fillStyle=gg;q.fillRect(x+35,y+29,58,60);q.fillStyle='rgba(255,255,255,.18)';q.beginPath();q.moveTo(x+38,y+89);q.lineTo(x+52,y+29);q.lineTo(x+58,y+29);q.lineTo(x+44,y+89);q.fill();q.fillStyle=fr;q.fillRect(x+62.5,y+29,3,60);q.fillRect(x+35,y+58,58,2);const sh=18+Math.random()*32;q.fillStyle='#8a6a52';q.fillRect(x+35,y+29,58,sh);for(let k=y+29.5;k<y+29+sh;k+=2.2){q.fillStyle='rgba(0,0,0,.22)';q.fillRect(x+35,k,58,.5);q.fillStyle='rgba(255,255,255,.08)';q.fillRect(x+35,k+.6,58,.4)}q.fillStyle='rgba(0,0,0,.28)';q.fillRect(x+35,y+29,58,2.5);q.fillStyle='#e9dfcc';q.fillRect(x+25,y+95,78,5);q.fillStyle='rgba(0,0,0,.22)';q.fillRect(x+27,y+100,74,3)};
 const balus=(q,x,y,w,c)=>{q.fillStyle=c;q.fillRect(x,y,w,5);q.fillRect(x,y+20,w,4);for(let k=x+3;k<x+w-3;k+=7){q.beginPath();q.ellipse(k+2,y+12,2.6,7,0,0,7);q.fill()}q.fillStyle='rgba(0,0,0,.2)';q.fillRect(x,y+24,w,2)};
 facades.c1=hiTex(q=>{q.scale(4,4);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;rendC(q,x,y,'#ecdcc0');q.fillStyle='rgba(120,80,50,.12)';q.fillRect(x,y+120,128,8);wWood(q,x,y,'#5b3d2c','#c98a62');if(fy===0&&(bx===1||bx===2)){q.fillStyle='#e4d2b3';q.fillRect(x+14,y+96,100,6);balus(q,x+16,y+100,96,'#efe2c8')}}},1/48,1/21,2048,1024);
 facades.c2=hiTex(q=>{q.scale(4,4);q.fillStyle='#9a4f3c';q.fillRect(0,0,512,256);for(let y=0;y<256;y+=5){const o=(y/5)%2?6:0;for(let x=-12;x<512;x+=12){q.fillStyle=['#a5583f','#94493a','#ad5f45','#8e4636'][(x*7+y)%4&3];q.fillRect(x+o,y,11,4)}}
  for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;q.fillStyle='#e8ddc7';q.fillRect(x,y+118,128,10);winAt(q,x,y,'#efefea','#e8ddc7');if(bx===0||bx===3){q.fillStyle='#1d1f21';q.fillRect(x+20,y+92,88,3);for(let k=x+22;k<x+108;k+=6)q.fillRect(k,y+92,1.5,24);q.fillRect(x+20,y+114,88,2)}}},1/48,1/21,2048,1024);
 facades.c3=hiTex(q=>{q.scale(4,4);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;rendC(q,x,y,bx%2?'#d99a74':'#dca07b');wWood(q,x,y,'#f1ece2','#efe4cf');if(fy===1&&bx%2===0){q.fillStyle='#e9dcc4';q.fillRect(x+12,y+96,104,7);balus(q,x+14,y+101,100,'#f3ead8')}}},1/48,1/21,2048,1024);
 const gzShops=[0,1,2,3].map(v=>hiTex(q=>{q.scale(2,2);q.fillStyle='#d8cfbf';q.fillRect(0,0,512,128);
  const sign=(x,w,bg,fg,txt,font)=>{q.fillStyle=bg;q.fillRect(x,10,w,20);q.fillStyle=fg;q.font=font||'700 12px Inter,sans-serif';q.textAlign='center';q.fillText(txt,x+w/2,25)};
  const glass=(x,w,frame)=>{q.fillStyle=frame;q.fillRect(x,34,w,94);const g=q.createLinearGradient(x,40,x+w,128);g.addColorStop(0,'#6d8292');g.addColorStop(.5,'#25313b');g.addColorStop(1,'#53687a');q.fillStyle=g;q.fillRect(x+4,38,w-8,86);
   q.fillStyle=frame;for(let k=x+w/3;k<x+w-4;k+=w/3)q.fillRect(k,38,2.5,86);q.fillStyle='rgba(255,255,255,.14)';q.beginPath();q.moveTo(x+8,122);q.lineTo(x+26,38);q.lineTo(x+33,38);q.lineTo(x+15,122);q.fill();
   for(let k=0;k<5;k++){q.fillStyle=['#f2c26b','#e8e1d0','#c9d9e4','#d9534f','#7fb069'][(k+v)%5];q.fillRect(x+10+k*(w-20)/5,96-((k*5+v)%3)*6,(w-20)/7,16)}};
  const shutter=(x,w,c,tag)=>{q.fillStyle=c;q.fillRect(x,34,w,94);for(let y=35;y<128;y+=2.2){q.fillStyle='rgba(0,0,0,.2)';q.fillRect(x,y,w,.6)}if(tag){q.save();q.translate(x+w/2,96);q.rotate(-.08);q.font='900 24px Impact,sans-serif';q.lineWidth=2;q.strokeStyle='#111';q.fillStyle=tag;q.textAlign='center';q.strokeText('BLAK',0,0);q.fillText('BLAK',0,0);q.restore()}};
  const lay=[
   [()=>{q.fillStyle='#eeece7';q.fillRect(0,0,256,34);sign(14,110,'#c8202f','#fff','CAFETERÍA');sign(140,104,'#c8202f','#fff','KEBAB');glass(8,120,'#1b1c1e');glass(132,116,'#1b1c1e')},
    ()=>{q.fillStyle='#e6dccb';q.fillRect(256,0,256,128);sign(270,100,'#d0262d','#fff','SEGUROS','700 13px Georgia,serif');glass(264,110,'#2a2522');q.fillStyle='#1f4f9c';q.fillRect(390,10,26,24);q.fillStyle='#fff';q.font='900 18px Inter,sans-serif';q.textAlign='center';q.fillText('P',403,28);shutter(384,120,'#8d9095',null)}],
   [()=>{q.fillStyle='#a3262b';q.fillRect(0,0,256,128);q.fillStyle='#fff';q.font='italic 700 18px Georgia,serif';q.textAlign='center';q.fillText('Bar Restaurante',128,26);glass(10,236,'#2b1a16');q.fillStyle='#1b1b1b';for(let k=0;k<6;k++)q.fillRect(14+k*40,30,30,8)},
    ()=>{sign(266,236,'#eeece7','#c8202f','FRUTAS Y VERDURAS','700 13px Inter,sans-serif');glass(262,120,'#2c3238');shutter(386,120,'#7f83a8','#f5c400')}],
   [()=>{q.fillStyle='#f1efea';q.fillRect(0,0,512,34);sign(10,236,'#1f6f4a','#fff','FARMACIA');q.fillStyle='#16a34a';q.fillRect(250,6,8,26);q.fillRect(241,15,26,8);glass(6,244,'#1b1c1e')},
    ()=>{sign(266,236,'#111','#f3c64b','PELUQUERÍA');glass(262,110,'#3a2b22');q.fillStyle='#3a2b22';q.fillRect(378,34,40,94);q.fillStyle='#8fa2b1';q.fillRect(383,44,30,54);shutter(422,84,'#8d9095','#e03c8a')}],
   [()=>{sign(10,236,'#f2f0ea','#1f4f9c','ÓPTICA','700 14px Georgia,serif');glass(6,244,'#c9c4b8')},
    ()=>{q.fillStyle='#2e2c2a';q.fillRect(256,0,256,128);sign(266,236,'#e3b21c','#222','ALIMENTACIÓN');glass(262,244,'#2e2c2a')}]];
  lay[v][0]();lay[v][1]();for(const x of [0,128,256,384]){q.fillStyle='#cfc4b0';q.fillRect(x,0,6,128);q.fillStyle='rgba(0,0,0,.14)';q.fillRect(x+6,0,2,128)}q.fillStyle='#bfb39c';q.fillRect(0,0,512,5)},1/48,1/12,1024,256));
 /* Calixto Díez (sur) y Labayru: ladrillo rojo con ventanas blancas, ladrillo con paños de azulejo verde y balcones, revoco salmón; bajos con persianas rojas, súper, lotería y fruterías */
 facades.cd1=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;bricks(q,x,y,128,128,['#a2412f','#9a3b2b','#ab4836','#93382a'],'#c9a597');winAt(q,x,y,'#f3f1ec','#e2dccf')}},1/48,1/21,1024,512);
 facades.cd2=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;
   if(bx===1||bx===2){q.fillStyle='#3c7558';q.fillRect(x,y,128,128);for(let yy=y;yy<y+128;yy+=6)for(let xx=x;xx<x+128;xx+=6){q.fillStyle=['#3f7a5c','#376e52','#448262'][(xx+yy)%3];q.fillRect(xx+.4,yy+.4,5.2,5.2)}
    q.fillStyle='#f1efe9';q.fillRect(x+20,y+22,88,64);q.fillStyle='#3a4450';q.fillRect(x+24,y+26,80,56);q.fillStyle='#eae6dd';q.fillRect(x+24,y+26,80,14+Math.random()*20);q.fillStyle='#f1efe9';q.fillRect(x+62,y+26,3,56);
    q.fillStyle='#d9d6cf';q.fillRect(x,y+96,128,8);q.fillStyle='rgba(0,0,0,.22)';q.fillRect(x,y+104,128,3);q.fillStyle='rgba(190,215,225,.55)';q.fillRect(x,y+80,128,16);q.fillStyle='#c9cbcc';q.fillRect(x,y+79,128,2)}
   else{bricks(q,x,y,128,128,['#a64a36','#9c4331','#b0523d'],'#cfae9e');winAt(q,x,y,'#f3f1ec','#e2dccf')}}},1/48,1/21,1024,512);
 facades.cd3=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;rendC(q,x,y,'#d98a62');q.fillStyle='rgba(110,50,25,.25)';q.fillRect(x,y+120,128,4);wWood(q,x,y,'#5d3b28',null);
   if(bx%2===0){q.fillStyle='#e9d2bd';q.fillRect(x+18,y+96,92,6);q.fillStyle='#1c1c1c';q.fillRect(x+20,y+80,88,2);for(let k=x+21;k<x+108;k+=5)q.fillRect(k,y+80,1.2,16)}}},1/48,1/21,1024,512);
 facades.ai1=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;rendC(q,x,y,'#ecebe6');q.fillStyle='#9aa0a5';q.fillRect(x,y+110,128,18);
   q.fillStyle='#4b5157';q.fillRect(x+14,y+26,100,72);const g=q.createLinearGradient(x,y+26,x+100,y+98);g.addColorStop(0,'#8aa0ae');g.addColorStop(.5,'#2f3b45');g.addColorStop(1,'#64798a');q.fillStyle=g;q.fillRect(x+18,y+30,92,64);q.fillStyle='#4b5157';q.fillRect(x+62,y+30,3,64);q.fillStyle='rgba(230,230,225,.8)';q.fillRect(x+18,y+30,92,8+Math.random()*24)}},1/48,1/21,1024,512);
 facades.ai2=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;rendC(q,x,y,fy?'#d7cdb9':'#dd8a4e');q.fillStyle='rgba(0,0,0,.08)';q.fillRect(x,y+124,128,4);
   for(let k=0;k<3;k++){q.fillStyle='#e8e2d4';q.fillRect(x+8+k*40,y+30,34,50);q.fillStyle='#5a646c';q.fillRect(x+11+k*40,y+33,28,44);q.fillStyle='rgba(255,255,255,.2)';q.fillRect(x+11+k*40,y+33,28,6)}}},1/48,1/21,1024,512);
 facades.ai3=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;bricks(q,x,y,128,128,['#a4492f','#9c4430','#ad5237'],'#c29a86');
   q.fillStyle='#f0efea';q.fillRect(x,y+44,128,40);q.fillStyle='#7d8f9c';q.fillRect(x+3,y+48,58,32);q.fillRect(x+67,y+48,58,32);q.fillStyle='rgba(255,255,255,.25)';q.fillRect(x+3,y+48,58,6);q.fillRect(x+67,y+48,58,6)}},1/48,1/21,1024,512);
 const aiShops=[0,1].map(v=>hiTex(q=>{q.scale(2,2);q.fillStyle='#8f8a82';q.fillRect(0,0,512,128);
  const gar=(x,w,tag)=>{q.fillStyle='#9ea3a7';q.fillRect(x,24,w,104);for(let y=26;y<128;y+=3){q.fillStyle='rgba(0,0,0,.18)';q.fillRect(x,y,w,.8)}if(tag){q.save();q.translate(x+w/2,92);q.rotate(-.06);q.font='900 30px Impact';q.lineWidth=3;q.strokeStyle='#111';q.fillStyle='#f2f2f2';q.textAlign='center';q.strokeText(tag,0,0);q.fillText(tag,0,0);q.restore()}};
  const door=x=>{q.fillStyle='#6b4428';q.fillRect(x,30,40,98);q.fillStyle='#8a5a36';q.fillRect(x+4,36,14,88);q.fillRect(x+22,36,14,88);q.fillStyle='#c7cbce';q.fillRect(x+6,10,28,16)};
  if(v===0){bricks(q,0,0,512,128,['#a4492f','#9c4430','#ad5237'],'#c29a86');q.fillStyle='#e9e7e1';q.fillRect(20,30,200,36);q.fillStyle='#7d8f9c';q.fillRect(24,34,192,28);door(250);gar(310,180,'ZGRT')}
  else{q.fillStyle='#e7e3da';q.fillRect(0,0,512,128);gar(14,110,null);gar(140,110,'KRO');q.fillStyle='#2b3238';q.fillRect(280,24,220,104);q.fillStyle='#596b78';q.fillRect(286,30,208,92)}},1/48,1/12,1024,256));
 const cdShops=[0,1,2].map(v=>hiTex(q=>{q.scale(2,2);q.fillStyle='#3a3836';q.fillRect(0,0,512,128);for(let i=0;i<80;i++){q.fillStyle='rgba(255,255,255,.05)';q.fillRect(Math.random()*512,Math.random()*128,8,2)}
  const sign=(x,w,bg,fg,t,f)=>{q.fillStyle=bg;q.fillRect(x,8,w,22);q.fillStyle=fg;q.font=f||'700 13px Inter,sans-serif';q.textAlign='center';q.fillText(t,x+w/2,24)};
  const shut=(x,w,c)=>{q.fillStyle=c;q.fillRect(x,34,w,94);for(let y=35;y<128;y+=2.2){q.fillStyle='rgba(0,0,0,.2)';q.fillRect(x,y,w,.6)}};
  const glass=(x,w,fr)=>{q.fillStyle=fr;q.fillRect(x,34,w,94);const g=q.createLinearGradient(x,40,x+w,128);g.addColorStop(0,'#7a8e9c');g.addColorStop(.5,'#26313b');g.addColorStop(1,'#55697a');q.fillStyle=g;q.fillRect(x+4,38,w-8,86);for(let k=0;k<6;k++){q.fillStyle=['#f2c26b','#e86a5a','#e8e1d0','#7fb069','#c9d9e4','#f5d76e'][(k+v)%6];q.fillRect(x+8+k*(w-16)/6,92-((k*3+v)%3)*8,(w-16)/8,22)}q.fillStyle='rgba(255,255,255,.13)';q.fillRect(x+12,38,6,86)};
  const door=x=>{q.fillStyle='#6b4428';q.fillRect(x,30,40,98);q.fillStyle='#8a5a36';q.fillRect(x+4,36,14,88);q.fillRect(x+22,36,14,88);q.fillStyle='#d8c07a';q.fillRect(x+18,78,4,8)};
  const fruit=x=>{for(let k=0;k<6;k++){q.fillStyle=['#e2492f','#f2a33a','#7cb342','#f4d03f','#8e44ad','#2e7d32'][k];q.fillRect(x+4+k*14,104,12,10)}q.fillStyle='#6b5a3a';q.fillRect(x,114,90,14)};
  [[()=>{sign(4,120,'#c8202f','#fff','RECAMBIOS');shut(8,112,'#c8202f');q.fillStyle='#fff';q.fillRect(44,70,40,20);q.fillStyle='#c8202f';q.font='900 12px Inter';q.textAlign='center';q.fillText('BATERÍAS',64,84)},
    ()=>{shut(136,112,'#c8202f');door(256)},
    ()=>{sign(300,208,'#d0122c','#fff','SUPERMERCADO  ·  city');glass(304,200,'#c9c4b8')}],
   [()=>{sign(4,120,'#1d1d1d','#fff','FRUTAS VERDURAS','700 12px Inter,sans-serif');glass(8,112,'#1d1d1d');fruit(16)},
    ()=>{sign(132,120,'#f2f0ea','#c8202f','BAR · Aquí donde el abuelo','italic 700 10px Georgia,serif');door(176);glass(220,30,'#2a2522')},
    ()=>{sign(260,118,'#1f4f9c','#fff','SEGUNDA MANO');glass(264,110,'#1f4f9c');sign(384,124,'#111','#f3c64b','PELUQUERÍA');glass(388,116,'#2a2522')}],
   [()=>{sign(4,120,'#1f3f8a','#fff','LOTERÍAS');glass(8,112,'#1f3f8a')},
    ()=>{shut(136,112,'#9aa0a5');q.save();q.translate(192,92);q.rotate(-.1);q.font='900 26px Impact';q.lineWidth=2;q.strokeStyle='#111';q.fillStyle='#e9e3d4';q.textAlign='center';q.strokeText('ZRK',0,0);q.fillText('ZRK',0,0);q.restore();door(258)},
    ()=>{sign(306,202,'#1d1d1d','#fff','CARNICERÍA HALAL');glass(310,196,'#1d1d1d');fruit(330)}]][v].forEach(f=>f());
  for(const x of [0,128,256,384]){q.fillStyle='#4a4743';q.fillRect(x,0,6,128)}q.fillStyle='#55514c';q.fillRect(0,0,512,5)},1/48,1/12,1024,256));
 /* Gordóniz 22 (fotos Street View, mayo 2026): edificio blanco con toldos negros a rayas (bar Gautxori, Ruquin Alimentación, Fichet)
    y torre de cristal y granito rosa del euskaltegi Juan Mateo Zabala (Romotur, bar California), con la marquesina de Bilbobus */
 const g22w=hiTex(q=>{q.scale(4,4);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;rendC(q,x,y,'#f1ede2');q.fillStyle='rgba(0,0,0,.07)';q.fillRect(x+124,y,4,128);q.fillStyle='#e6e0d2';q.fillRect(x,y+118,128,10);wWood(q,x,y,'#6a4532','#f6f3ea')}},1/48,1/21,2048,1024);
 const g22b=hiTex(q=>{q.scale(2,2);q.fillStyle='#c9ad7e';q.fillRect(0,0,512,128);for(let x=0;x<512;x+=16)for(let y=0;y<128;y+=16){q.fillStyle=(x+y)%32?'rgba(0,0,0,.05)':'rgba(255,255,255,.05)';q.fillRect(x,y,15,15)}
  q.fillStyle='#e9e5da';q.fillRect(0,0,512,8);
  const grille=(x,w)=>{q.fillStyle='#8e9194';q.fillRect(x,34,w,94);q.strokeStyle='rgba(30,30,30,.55)';q.lineWidth=1.2;for(let i=x;i<x+w;i+=7)for(let j=36;j<128;j+=7){q.strokeRect(i+1,j,5,5)}};
  /* bar Gautxori con persiana pintada */
  q.fillStyle='#1d1d1d';q.fillRect(10,10,108,20);q.fillStyle='#f2f0ea';q.font='700 15px Inter,sans-serif';q.textAlign='center';q.fillText('GAUTXORI',64,26);
  q.fillStyle='#7f83a8';q.fillRect(14,34,100,94);for(let y=35;y<128;y+=2.4){q.fillStyle='rgba(0,0,0,.2)';q.fillRect(14,y,100,.6)}
  q.save();q.translate(64,70);q.rotate(-.08);q.font='900 30px Impact,sans-serif';q.lineWidth=3;q.strokeStyle='#1b1630';q.fillStyle='#b9a6f2';q.strokeText('DRCK',0,0);q.fillText('DRCK',0,0);q.fillStyle='#eef';q.strokeText('GHOST',0,32);q.fillText('GHOST',0,32);q.restore();
  /* portal */
  q.fillStyle='#2a2522';q.fillRect(128,22,44,106);q.fillStyle='#4a5560';q.fillRect(134,30,32,98);q.fillStyle='#d8c07a';q.fillRect(160,78,3,12);
  /* Ruquin Alimentación */
  q.fillStyle='#c8202f';q.fillRect(190,10,170,24);q.fillStyle='#fff';q.font='700 13px Georgia,serif';q.fillText('RUQIN',275,21);q.font='700 9px Georgia,serif';q.fillText('ALIMENTACIÓN',275,31);grille(196,158);
  q.save();q.translate(260,112);q.rotate(-.05);q.font='900 16px Impact,sans-serif';q.fillStyle='#55c46a';q.fillText('TRK',0,0);q.restore();
  /* Fichet */
  q.fillStyle='#232323';q.fillRect(378,10,124,24);q.fillStyle='#f2d24a';q.font='700 14px Inter,sans-serif';q.fillText('FICHET',440,27);grille(384,112)},1/48,1/12,1024,256);
 const zabGlass=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++){const y=fy*128;q.fillStyle='#b7bcbf';q.fillRect(0,y,512,128);
   for(let bx=0;bx<8;bx++){const x=bx*64;const lit=Math.random()<.1,g=q.createLinearGradient(x,y,x+64,y+110);g.addColorStop(0,lit?'#ffe0a0':'#7f97a8');g.addColorStop(.5,lit?'#f0b868':'#2c3a45');g.addColorStop(1,lit?'#ffd28a':'#5b7385');q.fillStyle=g;q.fillRect(x+3,y+4,58,86);
    q.fillStyle='rgba(255,255,255,.13)';q.beginPath();q.moveTo(x+8,y+88);q.lineTo(x+24,y+5);q.lineTo(x+31,y+5);q.lineTo(x+15,y+88);q.fill();
    if(Math.random()<.35){q.fillStyle='rgba(235,232,220,.75)';q.fillRect(x+3,y+4,58,20+Math.random()*40)}
    q.fillStyle='#d9dcdc';q.fillRect(x+3,y+46,58,2);q.fillStyle='#55626b';q.fillRect(x+3,y+92,58,30)}
   q.fillStyle='#c9cdcf';q.fillRect(0,y+90,512,3);q.fillRect(0,y+122,512,6)}},1/48,1/21,1024,512);
 const zabBase=hiTex(q=>{q.scale(2,2);q.fillStyle='#e9e6df';q.fillRect(0,0,512,128);q.fillStyle='#2b3036';q.fillRect(8,30,230,98);q.fillStyle='#596a77';q.fillRect(14,36,218,86);
  q.fillStyle='#b12a2a';q.fillRect(270,8,232,26);
  q.fillStyle='#1f2226';q.fillRect(272,38,228,90);q.fillStyle='#c33';q.fillRect(272,92,228,10);q.fillStyle='#6d7d89';q.fillRect(278,42,216,48);q.fillStyle='rgba(255,255,255,.15)';q.fillRect(290,42,14,48)},1/48,1/12,1024,256);
 const txtTex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.anisotropy=AN;return t};
 const zabSign=txtTex(1024,512,(q)=>{q.fillStyle='#fff';q.font='400 92px Georgia,serif';q.textAlign='center';q.fillText('Juan Mateo Zabala',512,140);
  const parts=['eus','kal','te','gi','a'];parts.forEach((s,i)=>{const x=40+i*190;q.fillStyle='#1f6fd1';q.fillRect(x,230,170,150);q.fillStyle='#fff';q.font='700 96px Inter,sans-serif';q.fillText(s,x+85,340)})});
 const romSign=txtTex(1024,96,(q)=>{q.fillStyle='rgba(235,240,245,.92)';q.fillRect(0,0,1024,96);q.fillStyle='#1d5b9e';q.font='italic 700 56px Inter,sans-serif';q.textAlign='center';['romotur','Viajes','romotur','Congresos','romotur'].forEach((s,i)=>{q.font=(i%2?'400 46px Georgia,serif':'italic 700 52px Inter,sans-serif');q.fillText(s,102+i*205,66)})});
 const calSign=txtTex(512,80,(q)=>{q.fillStyle='#b12a2a';q.fillRect(0,0,512,80);q.fillStyle='#fff';q.font='italic 700 54px Georgia,serif';q.textAlign='center';q.fillText('CALIFORNIA',256,60)});
 const stripeT=txtTex(64,16,(q)=>{for(let i=0;i<8;i++){q.fillStyle=i%2?'#f2f0ea':'#1b1b1b';q.fillRect(i*8,0,8,16)}});
 const G22=[{c:[1236.1,178.4],f:7,st:'g22w',base:g22b,kind:'w'},{c:[1183.7,266.9],f:10,st:'zab',base:zabBase,kind:'t'}];
 /* fachadas bilbaínas con pared fotográfica (ambientCG, CC0): ladrillo caravista o revoco reales y, encima, ventanas de aluminio con persiana, barandillas y miradores */
 const bilbo=(o)=>hiTex(q=>{q.scale(2,2);let rs=o.seed||7;const rnd=()=>(rs=rs*16807%2147483647)/2147483647;
  const wp=photoPat(q,o.wall,o.sc||.055);q.fillStyle=o.base||'#b8a48c';q.fillRect(0,0,512,256);if(wp){q.fillStyle=wp;q.fillRect(0,0,512,256)}
  if(o.tint){q.save();q.globalCompositeOperation='multiply';q.fillStyle=o.tint;q.fillRect(0,0,512,256);q.restore()}
  for(let fy=0;fy<2;fy++){const y=fy*128;
   if(o.band){q.fillStyle=o.band;q.fillRect(0,y+118,512,10);q.fillStyle='rgba(0,0,0,.18)';q.fillRect(0,y+127,512,2)}
   for(let bx=0;bx<4;bx++){const x=bx*128,bal=o.bal&&((bx+fy)%o.bal===0),mir=o.mir&&bx%2===1;
    if(mir){/* mirador acristalado blanco */q.fillStyle='rgba(0,0,0,.28)';q.fillRect(x+14,y+12,104,104);q.fillStyle='#f1efe9';q.fillRect(x+16,y+10,100,104);
     for(let i=0;i<4;i++){const gx=x+21+i*24;const g=q.createLinearGradient(0,y+16,0,y+80);g.addColorStop(0,'#9fb2bf');g.addColorStop(1,'#3e4a54');q.fillStyle=g;q.fillRect(gx,y+16,20,60);q.fillStyle='#e8e4da';q.fillRect(gx,y+16,20,8+rnd()*26)}
     q.fillStyle='#dcd8cf';q.fillRect(x+16,y+80,100,34);q.fillStyle='rgba(0,0,0,.12)';for(let i=0;i<5;i++)q.fillRect(x+16,y+84+i*6,100,1);continue}
    const wx=x+30,ww=68,wy=y+20,wh=bal?98:72;
    q.fillStyle='rgba(0,0,0,.35)';q.fillRect(wx-3,wy-3,ww+6,wh+5);/* hueco */
    const g=q.createLinearGradient(0,wy,0,wy+wh);g.addColorStop(0,'#a9bccb');g.addColorStop(.45,'#5d6b77');g.addColorStop(1,'#2c333a');q.fillStyle=g;q.fillRect(wx,wy,ww,wh);
    if(rnd()<.1){q.fillStyle='rgba(255,214,140,.55)';q.fillRect(wx+3,wy+3,ww-6,wh-6)}
    /* persiana enrollable bajada a distintas alturas */
    const ph=(o.shut||'#e2dccf'),pd=Math.floor(rnd()*rnd()*wh*.85)+6;q.fillStyle=ph;q.fillRect(wx,wy,ww,pd);q.fillStyle='rgba(0,0,0,.13)';for(let i=wy+3;i<wy+pd;i+=3)q.fillRect(wx,i,ww,1);
    q.fillStyle='rgba(0,0,0,.25)';q.fillRect(wx,wy+pd,ww,2);
    /* marco de aluminio o madera */
    q.strokeStyle=o.frame||'#efefeb';q.lineWidth=3;q.strokeRect(wx+1.5,wy+1.5,ww-3,wh-3);q.beginPath();q.moveTo(wx+ww/2,wy+pd);q.lineTo(wx+ww/2,wy+wh);q.stroke();
    if(bal){/* balcón con barandilla de hierro */q.fillStyle='rgba(0,0,0,.3)';q.fillRect(x+18,y+116,92,5);q.fillStyle=o.slab||'#cfc8bb';q.fillRect(x+18,y+112,92,5);q.fillStyle=o.rail||'#24272b';q.fillRect(x+18,y+86,92,3);for(let i=x+20;i<x+110;i+=5)q.fillRect(i,y+88,1.6,25)}
    else{/* alféizar de piedra y churrete de suciedad */q.fillStyle='#ddd6c8';q.fillRect(wx-5,wy+wh,ww+10,5);q.fillStyle='rgba(0,0,0,.22)';q.fillRect(wx-5,wy+wh+5,ww+10,2);const dg=q.createLinearGradient(0,wy+wh+7,0,wy+wh+40);dg.addColorStop(0,'rgba(40,35,30,.18)');dg.addColorStop(1,'rgba(40,35,30,0)');q.fillStyle=dg;q.fillRect(wx-2,wy+wh+7,ww+4,33)}}}
  /* suciedad general hacia abajo */const gg=q.createLinearGradient(0,0,0,256);gg.addColorStop(0,'rgba(255,255,255,.03)');gg.addColorStop(1,'rgba(30,25,20,.10)');q.fillStyle=gg;q.fillRect(0,0,512,256)},1/48,1/21,1024,512);
 /* muro cortina de la Torre Iberdrola: vidrio verde azulado con montantes finos y reflejos del cielo */
 facades.glass=hiTex(q=>{q.scale(2,2);const g=q.createLinearGradient(0,0,512,256);g.addColorStop(0,'#7fa2b0');g.addColorStop(.5,'#4d6b78');g.addColorStop(1,'#8fb0bc');q.fillStyle=g;q.fillRect(0,0,512,256);
  for(let i=0;i<12;i++){const x=Math.random()*512;q.fillStyle='rgba(200,225,235,'+(0.05+Math.random()*.08)+')';q.fillRect(x,0,20+Math.random()*60,256)}
  q.fillStyle='rgba(20,30,36,.55)';for(let x=0;x<512;x+=21.33)q.fillRect(x,0,1.6,256);q.fillStyle='rgba(210,220,225,.5)';for(let y=0;y<256;y+=64){q.fillRect(0,y,512,2.5)}},1/48,1/21,1024,512);
 facades.glass=new THREE.MeshPhongMaterial({map:facades.glass.map,shininess:80,specular:new THREE.Color(0x8899aa)});
 /* Universidad Literaria de Deusto: sillería clara, ventanas altas con recercado de piedra, imposta y cornisa */
 /* Universidad Literaria de Deusto (según fotos CC0 de Wikimedia): plantas altas de piedra blanca, ventanas geminadas en arco de medio punto, pilastras entre pares, imposta y cornisa */
 facades.lit=hiTex(q=>{q.scale(2,2);q.fillStyle='#ebe8e1';q.fillRect(0,0,512,256);const wp=photoPat(q,'pW',.05);if(wp){q.globalAlpha=.55;q.fillStyle=wp;q.fillRect(0,0,512,256);q.globalAlpha=1}
  q.fillStyle='rgba(120,110,95,.12)';for(let y=0;y<256;y+=11)q.fillRect(0,y,512,1);
  for(let bx=0;bx<4;bx++){const X=bx*128;q.fillStyle='#f4f2ec';q.fillRect(X,0,14,256);q.fillStyle='rgba(0,0,0,.12)';q.fillRect(X+14,0,2,256);
   for(let fy=0;fy<2;fy++){const y=fy*128;for(const dx of [34,70]){const wx=X+dx,wy=y+30,ww=26,wh=70;q.fillStyle='#d9d4c8';q.beginPath();q.moveTo(wx-5,wy+wh+4);q.lineTo(wx-5,wy+8);q.arc(wx+ww/2,wy+8,ww/2+5,Math.PI,0);q.lineTo(wx+ww+5,wy+wh+4);q.fill();
     q.fillStyle='rgba(0,0,0,.4)';q.beginPath();q.moveTo(wx-1,wy+wh+1);q.lineTo(wx-1,wy+8);q.arc(wx+ww/2,wy+8,ww/2+1,Math.PI,0);q.lineTo(wx+ww+1,wy+wh+1);q.fill();
     const g=q.createLinearGradient(0,wy,0,wy+wh);g.addColorStop(0,'#9db0bb');g.addColorStop(1,'#34404a');q.fillStyle=g;q.beginPath();q.moveTo(wx,wy+wh);q.lineTo(wx,wy+8);q.arc(wx+ww/2,wy+8,ww/2,Math.PI,0);q.lineTo(wx+ww,wy+wh);q.fill();
     q.strokeStyle='#f3f1ea';q.lineWidth=2;q.beginPath();q.moveTo(wx+ww/2,wy-5);q.lineTo(wx+ww/2,wy+wh);q.moveTo(wx,wy+24);q.lineTo(wx+ww,wy+24);q.stroke();q.fillStyle='#e2ddd1';q.fillRect(wx-8,wy+wh+2,ww+16,5)}
    q.fillStyle='#dcd7cb';q.fillRect(X,y+118,128,7);q.fillStyle='rgba(0,0,0,.18)';q.fillRect(X,y+125,128,2)}}},1/48,1/21,1024,512);
 /* bajos: vidrio hasta el suelo en la torre; almohadillado con arcos de medio punto en la universidad */
 for(const k in facades){const m=facades[k];if(m&&m.isMaterial)m.side=THREE.DoubleSide}var LMB={glass:null,lit:null};LMB.glass=facades.glass;
 LMB.lit=hiTex(q=>{q.scale(2,2);const bp=photoPat(q,'bR',.05);q.fillStyle='#a4533d';q.fillRect(0,0,512,256);if(bp){q.fillStyle=bp;q.fillRect(0,0,512,256)}q.fillStyle='#cfc6b2';q.fillRect(0,226,512,30);q.fillStyle='rgba(0,0,0,.2)';q.fillRect(0,224,512,3);q.fillStyle='#ddd6c6';q.fillRect(0,0,512,10);
  for(let bx=0;bx<4;bx++){const cx=bx*128+64;q.fillStyle='#e3dccb';q.beginPath();q.moveTo(cx-34,226);q.lineTo(cx-34,110);q.arc(cx,110,34,Math.PI,0);q.lineTo(cx+34,226);q.fill();
   for(let k=0;k<9;k++){const a=Math.PI+k*Math.PI/8;q.strokeStyle='rgba(120,100,70,.5)';q.lineWidth=1;q.beginPath();q.moveTo(cx+Math.cos(a)*26,110+Math.sin(a)*26);q.lineTo(cx+Math.cos(a)*34,110+Math.sin(a)*34);q.stroke()}
   const g=q.createLinearGradient(0,84,0,222);g.addColorStop(0,'#8ea1ac');g.addColorStop(1,'#2a3238');q.fillStyle=g;q.beginPath();q.moveTo(cx-26,222);q.lineTo(cx-26,112);q.arc(cx,112,26,Math.PI,0);q.lineTo(cx+26,222);q.fill();
   q.strokeStyle='#f1ece1';q.lineWidth=2.5;q.beginPath();q.moveTo(cx,86);q.lineTo(cx,222);q.moveTo(cx-26,150);q.lineTo(cx+26,150);q.stroke()}},1/48,1/12,1024,512);LMB.lit.side=THREE.DoubleSide;
 facades.b1=bilbo({wall:'pC',tint:'#efcf9f',mir:1,frame:'#6b4a33',shut:'#cfc2a8',seed:3});        /* antes de 1945: revoco ocre con miradores */
 facades.b2=bilbo({wall:'pC',tint:'#f2e2c8',mir:1,frame:'#f3f1ec',seed:5});                        /* antes de 1945: revoco crema */
 facades.b3=bilbo({wall:'pC',tint:'#e9b49a',bal:2,frame:'#5d3f2d',seed:9});                         /* antes de 1945: revoco salmón con balcones */
 facades.b4=bilbo({wall:'bR',sc:.06,band:'#bdb6aa',bal:3,seed:11});                                /* desarrollismo: ladrillo rojo con frentes de forjado */
 facades.b5=bilbo({wall:'bO',sc:.06,band:'#c9c2b4',bal:4,seed:13});                                /* desarrollismo: ladrillo ocre */
 facades.b6=bilbo({wall:'bD',sc:.06,band:'#a9a39a',seed:17,shut:'#d8d2c4'});                       /* desarrollismo: ladrillo oscuro */
 facades.b7=bilbo({wall:'bO',sc:.06,bal:2,rail:'#f0f0ec',slab:'#e6e1d6',seed:19});                 /* años 80-90: ladrillo ocre con terrazas */
 facades.b8=bilbo({wall:'pW',tint:'#fbfaf6',bal:2,rail:'#c9d3d8',frame:'#5b6066',shut:'#9aa0a6',seed:23}); /* reciente: revoco blanco */
 /* Gran Vía: piedra señorial del Ensanche, ventanas altas con frontón alterno (triangular y curvo), balcones de hierro en cada planta y cornisa */
 facades.gv=hiTex(q=>{q.scale(2,2);const wp=photoPat(q,'pC',.05);q.fillStyle='#e2d3b6';q.fillRect(0,0,512,256);if(wp){q.fillStyle=wp;q.fillRect(0,0,512,256)}q.save();q.globalCompositeOperation='multiply';q.fillStyle='#efe0c2';q.fillRect(0,0,512,256);q.restore();
  q.fillStyle='rgba(110,90,60,.16)';for(let y=0;y<256;y+=14)q.fillRect(0,y,512,1);
  for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128+38,y=fy*128+22,w=52,h=84;q.fillStyle='#d6c6a6';q.fillRect(x-8,y-6,w+16,h+10);q.fillStyle='rgba(0,0,0,.35)';q.fillRect(x-2,y-2,w+4,h+4);const g=q.createLinearGradient(0,y,0,y+h);g.addColorStop(0,'#9aaebb');g.addColorStop(1,'#2e373e');q.fillStyle=g;q.fillRect(x,y,w,h);
   q.strokeStyle='#f2ede2';q.lineWidth=3;q.strokeRect(x+1.5,y+1.5,w-3,h-3);q.beginPath();q.moveTo(x+w/2,y);q.lineTo(x+w/2,y+h);q.moveTo(x,y+28);q.lineTo(x+w,y+28);q.stroke();
   q.fillStyle='#cdbb98';if((bx+fy)%2){q.beginPath();q.moveTo(x-12,y-8);q.lineTo(x+w/2,y-24);q.lineTo(x+w+12,y-8);q.fill()}else{q.beginPath();q.moveTo(x-12,y-8);q.quadraticCurveTo(x+w/2,y-30,x+w+12,y-8);q.fill()}
   q.fillStyle='rgba(0,0,0,.3)';q.fillRect(x-14,y+h+8,w+28,4);q.fillStyle='#cfc2a6';q.fillRect(x-14,y+h+4,w+28,5);q.fillStyle='#1d2023';q.fillRect(x-14,y+h-22,w+28,2.5);for(let i=x-12;i<x+w+14;i+=4.5)q.fillRect(i,y+h-20,1.3,24)}
  q.fillStyle='#d4c3a1';q.fillRect(0,122,512,6);q.fillStyle='rgba(0,0,0,.2)';q.fillRect(0,128,512,2)},1/48,1/21,1024,512);
 facades.b9=bilbo({wall:'pG',tint:'#e3e1dc',band:'#9da3a8',frame:'#4e555c',shut:'#8d949b',seed:29});      /* reciente: revoco gris */
 facades.g22w=g22w;facades.zab=zabGlass;
 const g22At=(x,y)=>AMZ&&G22.find(s=>Math.hypot(x-s.c[0],y-s.c[1])<14);
 /* fachada exterior de un lado del polígono: centro, dirección y normal hacia fuera */
 const edgeOut=(pp,i)=>{const ax=pp[i],ay=pp[i+1],dx=pp[i+2]-ax,dy=pp[i+3]-ay,l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l;let nx=-uy,ny=ux;if(inPoly(ax+dx/2+nx*2,ay+dy/2+ny*2,pp)){nx=-nx;ny=-ny}return {ax,ay,ux,uy,nx,ny,l}};
 GHI.edgeOut=edgeOut;
 const onWall=(mesh,x,y,z,nx,ny,off)=>{mesh.position.set(x+nx*off,z,y+ny*off);mesh.rotation.y=Math.atan2(nx,ny);scene.add(mesh)};
 function g22Extra(sp,pp,hb,ex,h,H0){const y0=hb-.5+ex+H0,yR=hb-.5+ex+h;
  if(sp.kind==='w'){/* toldos negros a rayas y balcones blancos en la fachada a la calle */
   const wi=pp.findIndex((v,i)=>i%2===0&&Math.abs(v-1216)<3&&Math.abs(pp[i+1]-198)<3);if(wi<0)return;const e=edgeOut(pp,wi);
   const aw=new THREE.MeshLambertMaterial({map:stripeT,side:THREE.DoubleSide}),slab=L('#f4f1e8'),rail=L('#2a2a2a'),nf=Math.round((h-H0)/10.5);
   for(let f=0;f<nf;f++)for(let t=2;t<e.l-2;t+=1){const x=e.ax+e.ux*t,y=e.ay+e.uy*t;if(Math.abs(((x%12)+12)%12-6)>.5)continue;const bay=Math.floor(x/12)%4;
    if((bay+f)%2===0){const g=new THREE.PlaneGeometry(6.4,3.6),m=new THREE.Mesh(g,aw);m.position.set(x+e.nx*1.6,y0+f*10.5+9.4,y+e.ny*1.6);m.rotation.order='YXZ';m.rotation.y=Math.atan2(e.nx,e.ny);m.rotation.x=-.85;scene.add(m)}
    else if(f>0){const b=new THREE.Mesh(new THREE.BoxGeometry(9,.7,3.2),slab);onWall(b,x,y,y0+f*10.5+.9,e.nx,e.ny,1.6);const r=new THREE.Mesh(new THREE.BoxGeometry(9,2.6,.25),rail);onWall(r,x,y,y0+f*10.5+2.5,e.nx,e.ny,3.1)}
    t+=8}
  }else{/* torre: pilares de granito rosa en las esquinas, rótulos y marquesina */
   const gran=L('#b9857a');for(let i=0;i<pp.length-2;i+=2){const x=pp[i],y=pp[i+1],m=new THREE.Mesh(new THREE.BoxGeometry(3.2,yR-y0+2,3.2),gran);m.position.set(x,(y0+yR)/2+1,y);scene.add(m)}
   const crown=new THREE.Mesh(new THREE.BoxGeometry(10,4,10),L('#e9ebe8'));crown.position.set(1195,yR+2,262);scene.add(crown);
   const gIdx=pp.findIndex((v,i)=>i%2===0&&Math.abs(v-1183)<3&&Math.abs(pp[i+1]-301)<3),zIdx=pp.findIndex((v,i)=>i%2===0&&Math.abs(v-1219)<3&&Math.abs(pp[i+1]-234)<3);
   for(const idx of [gIdx,zIdx]){if(idx<0)continue;const e=edgeOut(pp,idx),cx=e.ax+e.ux*e.l/2,cy=e.ay+e.uy*e.l/2,w=Math.min(e.l*.8,46);
    const s=new THREE.Mesh(new THREE.PlaneGeometry(w,w/2),new THREE.MeshBasicMaterial({map:zabSign,transparent:true,alphaTest:.1}));onWall(s,cx,cy,y0+4*10.5,e.nx,e.ny,.35);
    const r=new THREE.Mesh(new THREE.PlaneGeometry(e.l*.92,3.4),new THREE.MeshLambertMaterial({map:romSign}));onWall(r,cx,cy,y0+1.9,e.nx,e.ny,.3);
    if(idx===gIdx){const c=new THREE.Mesh(new THREE.PlaneGeometry(16,2.4),new THREE.MeshLambertMaterial({map:calSign}));onWall(c,e.ax+e.ux*e.l*.25,e.ay+e.uy*e.l*.25,y0-1.6,e.nx,e.ny,.4)}}
   /* marquesina de Bilbobus "Gordoniz 22" (líneas 27, 72, 77, G3) en la acera de Gordóniz */
   if(gIdx>=0){const e=edgeOut(pp,gIdx),t=e.l*.62,x=e.ax+e.ux*t+e.nx*8,y=e.ay+e.uy*t+e.ny*8,hy=HT(x,y),grp=new THREE.Group(),dk=L('#2b2f33');
    const post=(px)=>{const p=new THREE.Mesh(new THREE.BoxGeometry(.4,9,.4),dk);p.position.set(px,4.5,-1.6);grp.add(p)};post(-6);post(6);
    const roofM=new THREE.Mesh(new THREE.BoxGeometry(14,.5,4.6),dk);roofM.position.set(0,9.2,0);grp.add(roofM);
    const glass=new THREE.Mesh(new THREE.BoxGeometry(12,6.5,.2),new THREE.MeshLambertMaterial({color:'#bcd3df',transparent:true,opacity:.35}));glass.position.set(0,4.6,-1.7);grp.add(glass);
    const band=new THREE.Mesh(new THREE.BoxGeometry(12,1,.25),L('#c8202f'));band.position.set(0,2.6,-1.6);grp.add(band);
    const seat=new THREE.Mesh(new THREE.BoxGeometry(6,.4,1.2),L('#8c9298'));seat.position.set(1,2,-1);grp.add(seat);
    const ad=new THREE.Mesh(new THREE.BoxGeometry(.4,7,4),L('#d9d4c4'));ad.position.set(-6.6,4.5,0);grp.add(ad);
    const lt=txtTex(256,128,(q)=>{q.fillStyle='#fff';q.fillRect(0,0,256,128);q.fillStyle='#111';q.font='700 26px Inter,sans-serif';q.textAlign='center';q.fillText('GORDONIZ 22',128,38);
     ['27','72','77','G3'].forEach((s,i)=>{const cx=40+i*58;q.fillStyle=s==='G3'?'#1f6fd1':'#d0202f';q.beginPath();q.arc(cx,88,24,0,7);q.fill();q.fillStyle='#fff';q.font='700 24px Inter,sans-serif';q.fillText(s,cx,97)})});
    const sg=new THREE.Mesh(new THREE.BoxGeometry(6,3,.3),[dk,dk,dk,dk,new THREE.MeshLambertMaterial({map:lt}),new THREE.MeshLambertMaterial({map:lt})]);sg.position.set(3,10.9,0);grp.add(sg);
    grp.position.set(x,hy,y);grp.rotation.y=Math.atan2(e.nx,e.ny);scene.add(grp)}}}
 /* Gordóniz 45-47 y General Salazar (fotos Street View, mayo 2026): bloque blanco sobre pilares con BM, torre de ladrillo con franja de cristal,
    esquina curva de ladrillo con bandas crema y arcos, pabellón de La Casilla de azulejo azul con mural y torres de vivienda detrás */
 const BRK=['#8f4b3e','#83443a','#97503f','#7d4036','#8a4639'];
 facades.g47w=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;rendC(q,x,y,'#e2dfd6');
   for(let i=0;i<6;i++){q.fillStyle='rgba(90,85,75,.06)';q.fillRect(x+Math.random()*110,y+Math.random()*90,18,40)}
   if(bx%2===0){q.fillStyle='rgba(0,0,0,.22)';q.fillRect(x+22,y+26,84,70);q.fillStyle='#6d6f70';q.fillRect(x+24,y+28,80,66);q.fillStyle='#8f969b';q.fillRect(x+26,y+30,76,34);const g=q.createLinearGradient(x,y+64,x+80,y+94);g.addColorStop(0,'#55697a');g.addColorStop(1,'#26323c');q.fillStyle=g;q.fillRect(x+26,y+64,76,28)}
   else{q.fillStyle='#5f6366';q.fillRect(x+46,y+30,36,60);q.fillStyle='#2c3640';q.fillRect(x+49,y+52,30,36);q.fillStyle='#9aa0a4';q.fillRect(x+49,y+33,30,19)}
   q.fillStyle='rgba(0,0,0,.08)';q.fillRect(x,y+124,128,4)}},1/48,1/21,1024,512);
 const g47b=hiTex(q=>{q.scale(2,2);q.fillStyle='#2e2c2a';q.fillRect(0,0,512,128);q.fillStyle='#4a3b34';for(let x=0;x<512;x+=16)q.fillRect(x,0,15,30);
  q.fillStyle='#f2c400';q.fillRect(40,36,180,22);q.fillStyle='#1b3e8a';q.font='900 18px Inter,sans-serif';q.textAlign='center';q.fillText('BM',130,53);
  for(const [x,c] of [[40,'#3576c9'],[130,'#d6a21e']]){q.fillStyle='#8d9095';q.fillRect(x,60,86,68);q.save();q.translate(x+43,104);q.rotate(-.1);q.font='900 22px Impact,sans-serif';q.lineWidth=2;q.strokeStyle='#111';q.fillStyle=c;q.strokeText('WAZK',0,0);q.fillText('WAZK',0,0);q.restore()}
  q.fillStyle='#5c6b77';q.fillRect(280,40,200,88);q.fillStyle='rgba(255,255,255,.15)';q.fillRect(300,40,14,88);q.fillStyle='#e2dfd6';q.fillRect(0,0,512,4)},1/48,1/12,1024,256);
 facades.b94=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;
   if(bx===3){q.fillStyle='#3a4550';q.fillRect(x,y,128,128);for(let k=0;k<4;k++){const g=q.createLinearGradient(x,y,x+128,y+128);g.addColorStop(0,'#6f8698');g.addColorStop(1,'#23303a');q.fillStyle=g;q.fillRect(x+30+k*18,y+4,15,120)}q.fillStyle='#8a9399';q.fillRect(x+28,y,2,128);q.fillRect(x+102,y,2,128)}
   else{bricks(q,x,y,128,128,BRK,'#6e3a30');q.fillStyle='#d9d6cf';q.fillRect(x+22,y+40,84,48);q.fillStyle='#3a4652';q.fillRect(x+26,y+44,76,40);q.fillStyle='#d9d6cf';q.fillRect(x+62,y+44,3,40);q.fillStyle='#b8b4ab';q.fillRect(x+26,y+44,76,10+Math.random()*16)}}},1/48,1/21,1024,512);
 facades.sal=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;bricks(q,x,y,128,128,BRK,'#6e3a30');
   q.fillStyle='#e7dcc4';q.fillRect(x,y+108,128,14);q.fillStyle='rgba(0,0,0,.18)';q.fillRect(x,y+122,128,3);winAt(q,x,y,'#f1efea','#d8d2c4')}},1/48,1/21,1024,512);
 const salB=hiTex(q=>{q.scale(2,2);q.fillStyle='#d9c7a3';q.fillRect(0,0,512,128);for(let y=0;y<128;y+=16){q.fillStyle='rgba(0,0,0,.08)';q.fillRect(0,y,512,1.5)}
  for(let b=0;b<4;b++){const x=b*128+24;q.fillStyle='#2a2622';q.beginPath();q.moveTo(x,128);q.lineTo(x,64);q.arc(x+40,64,40,Math.PI,0);q.lineTo(x+80,128);q.fill();q.fillStyle='#4f5f6b';q.fillRect(x+6,72,68,50);q.fillStyle='#c9b48d';q.fillRect(x-4,20,88,6)}
  q.fillStyle='#7a2b25';q.fillRect(278,90,80,10)},1/48,1/12,1024,256);
 const blueTiles=(q,x,y,w,h,tones)=>{for(let yy=y;yy<y+h;yy+=4)for(let xx=x;xx<x+w;xx+=8){q.fillStyle=tones[(Math.random()*tones.length)|0];q.fillRect(xx,yy,7.5,3.5)}};
 facades.pav=hiTex(q=>{q.scale(2,2);q.fillStyle='#ece6dc';q.fillRect(0,0,512,256);
  const tri=(c,pts)=>{q.fillStyle=c;q.beginPath();q.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)q.lineTo(pts[i],pts[i+1]);q.closePath();q.fill()};
  tri('#e3a58f',[120,40,512,40,512,180,260,180]);tri('#9ccbe8',[0,40,150,40,60,180,0,180]);tri('#b4613f',[160,40,300,40,240,120]);tri('#8fc2e4',[300,90,430,60,470,170,330,180]);
  tri('#2b2f38',[250,70,330,50,280,140]);tri('#d58f72',[40,120,140,60,180,180,60,180]);tri('rgba(120,60,40,.45)',[380,40,512,40,512,90]);
  blueTiles(q,0,180,512,76,['#2f68b8','#3772c4','#2a5fa9','#3b78c8']);q.fillStyle='#1f4f99';q.fillRect(0,178,512,4);
  for(let x=20;x<512;x+=64){q.fillStyle='#2b3640';q.fillRect(x,200,40,40)}
  q.fillStyle='#24508f';q.fillRect(0,0,512,40);for(let x=0;x<512;x+=12){q.fillStyle='#2d5c9e';q.fillRect(x,0,6,40)}},1/96,1/21,1024,512);
 const pavB=hiTex(q=>{q.scale(2,2);blueTiles(q,0,0,512,128,['#2f68b8','#3772c4','#2a5fa9','#4a86d6']);q.fillStyle='#1f4f99';q.fillRect(0,120,512,8);
  for(const x of [60,90,330]){q.fillStyle='#3b79c9';q.fillRect(x,40,26,88);q.fillStyle='#1c3f78';q.fillRect(x+12,44,2,84)}q.fillStyle='#e8e4dc';q.fillRect(180,20,120,70);for(let i=0;i<4;i++){q.fillStyle='#234a80';q.fillRect(186+i*29,26,24,58)}},1/48,1/12,1024,256);
 facades.cas=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;if(bx===0){bricks(q,x,y,128,128,['#b0533e','#a54b38','#b85c45'],'#c9a08f');q.fillStyle='rgba(240,230,215,.35)';q.fillRect(x,y+118,128,6)}
   else{rendC(q,x,y,'#ddd3bf');q.fillStyle='#c46b52';q.fillRect(x,y+118,128,4);winAt(q,x,y,'#eeeae2','#cfc6b4')}}},1/48,1/21,1024,512);
 G22.push({c:[899.9,912.3],f:7,st:'g47w',base:g47b,kind:'p'},{c:[1123.2,758.6],f:13,st:'b94',base:null,kind:'x'},{c:[1189.8,551.1],f:8,st:'sal',base:salB,kind:'x'},{c:[794.8,554.3],f:3,st:'pav',base:pavB,kind:'pav'});
 for(const c of [[517.9,721],[554.7,783.7],[473.1,694.4],[398.1,698.3],[442.8,640.6],[391.6,652.3],[334.7,668.4],[498.3,604.6],[518.5,562.5],[477.6,510.4],[594.7,529.1],[583.9,463.3]])G22.push({c,f:15,st:'cas',base:null,kind:'x'});
 function g47Extra(sp,pp,hb,ex,h,H0){const y0=hb-.5+ex+H0,yR=hb-.5+ex+h;
  if(sp.kind==='p'){/* pilares del soportal en la fachada de Gordóniz */
   const wi=pp.findIndex((v,i)=>i%2===0&&Math.abs(v-773)<4&&Math.abs(pp[i+1]-970)<4);if(wi<0)return;const e=edgeOut(pp,wi),cm=L('#e6e3dc'),n=Math.floor(e.l/13);
   const im=new THREE.InstancedMesh(new THREE.BoxGeometry(2.4,1,2.4),cm,n),M2=new THREE.Matrix4();for(let j=0;j<n;j++){const t=6+j*13,x=e.ax+e.ux*t+e.nx*2.2,y=e.ay+e.uy*t+e.ny*2.2,g=HT(x,y),hh=y0-g;M2.makeScale(1,hh,1);M2.setPosition(x,g+hh/2,y);im.setMatrixAt(j,M2)}scene.add(im);
   const slab=new THREE.Mesh(new THREE.BoxGeometry(e.l,1.2,5),cm);onWall(slab,e.ax+e.ux*e.l/2,e.ay+e.uy*e.l/2,y0-.4,e.nx,e.ny,2.2)}
  if(sp.kind==='pav'){/* barandilla en la cubierta */
   const rm=L('#d8dde0');for(let i=0;i<pp.length-2;i+=2){const e=edgeOut(pp,i);if(e.l<6)continue;const r=new THREE.Mesh(new THREE.BoxGeometry(e.l,.3,.3),rm);onWall(r,e.ax+e.ux*e.l/2,e.ay+e.uy*e.l/2,yR+3.2,e.nx,e.ny,-1);
    const n=Math.floor(e.l/6),im=new THREE.InstancedMesh(new THREE.BoxGeometry(.25,3.2,.25),rm,n+1),M2=new THREE.Matrix4();for(let j=0;j<=n;j++){const t=j*e.l/n;M2.makeTranslation(e.ax+e.ux*t-e.nx,yR+1.6,e.ay+e.uy*t-e.ny);im.setMatrixAt(j,M2)}scene.add(im)}}}
 /* Plaza Casilla / Etxetxua plaza (fotos Street View 2025-2026): nº 11 rojo con pilastras crema, balcones de hierro, mirador y farmacia;
    esquina de ladrillo curva con miradores y vecino salmón con balcones */
 facades.c11=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;rendC(q,x,y,'#b3392f');
   q.fillStyle='#e9dcc0';q.fillRect(x,y,14,128);q.fillRect(x+114,y,14,128);q.fillRect(x,y+116,128,10);q.fillRect(x+28,y+18,72,8);
   q.fillStyle='#c7b38f';q.beginPath();q.arc(x+64,y+12,5,0,7);q.fill();
   wWood(q,x,y,'#e9dcc0',null);q.fillStyle='#8c6a52';q.fillRect(x+35,y+29,58,46);
   if(bx%2===1){q.fillStyle='#ddd0b4';q.fillRect(x+20,y+96,88,7);q.fillStyle='#141414';q.fillRect(x+22,y+78,84,2.5);for(let k=x+23;k<x+106;k+=5)q.fillRect(k,y+78,1.3,18)}}},1/48,1/21,1024,512);
 const c11B=hiTex(q=>{q.scale(2,2);q.fillStyle='#a8342b';q.fillRect(0,0,512,128);q.fillStyle='#e3d4b4';for(let b=0;b<4;b++)q.fillRect(b*128,0,14,128);q.fillStyle='#bdb5a8';q.fillRect(0,100,512,28);
  q.fillStyle='#2c3640';q.fillRect(30,30,80,98);q.fillStyle='#61727f';q.fillRect(36,36,68,62);
  q.fillStyle='#e9e4d8';q.fillRect(160,22,86,106);q.fillStyle='#3d4c57';q.fillRect(168,34,70,94);q.fillStyle='#c4232c';q.fillRect(170,104,66,6);
  q.fillStyle='#16a34a';q.fillRect(276,30,18,50);q.fillRect(260,46,50,18);q.fillStyle='#2c3640';q.fillRect(320,30,90,98);q.fillStyle='#7d8f9c';q.fillRect(326,36,78,62);
  },1/48,1/12,1024,256);
 facades.sal2=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;bricks(q,x,y,128,128,['#7b3b33','#723630','#843f36','#6d332c'],'#5e2e28');
   q.fillStyle='#eceae4';q.fillRect(x+30,y+34,68,56);q.fillStyle='#c9cdd0';q.fillRect(x+34,y+38,60,48);q.fillStyle='#eceae4';q.fillRect(x+62,y+38,3,48);
   if(bx%2===0){q.fillStyle='#8a4238';q.fillRect(x+10,y+98,108,6);q.fillStyle='rgba(0,0,0,.25)';q.fillRect(x+10,y+104,108,3)}}},1/48,1/21,1024,512);
 facades.sap=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;rendC(q,x,y,'#e2a06a');q.fillStyle='rgba(150,80,40,.18)';q.fillRect(x+124,y,4,128);
   wWood(q,x,y,'#f2ede4',null);if(bx%2===0){q.fillStyle='#e8dfcf';q.fillRect(x+16,y+96,96,7);q.fillStyle='#1d1d1d';q.fillRect(x+18,y+78,92,2.5);for(let k=x+19;k<x+110;k+=6)q.fillRect(k,y+78,1.3,18)}}},1/48,1/21,1024,512);
 const plain2=hiTex(q=>{q.scale(2,2);q.fillStyle='#bcb2a2';q.fillRect(0,0,512,128);for(let b=0;b<4;b++){const x=b*128;q.fillStyle='#2c3238';q.fillRect(x+16,26,96,102);q.fillStyle='#5e707e';q.fillRect(x+22,32,84,70);q.fillStyle=['#c8202f','#1f4f9c','#2f7d3a','#e3b21c'][b];q.fillRect(x+16,8,96,14)}},1/48,1/12,1024,256);
 G22.push({c:[956.7,481.0],f:6,st:'c11',base:c11B,kind:'c11'},{c:[968.6,536.3],f:8,st:'sal2',base:plain2,kind:'curv'},{c:[980.5,524.4],f:8,st:'sal2',base:plain2,kind:'x'},{c:[969.2,410.1],f:7,st:'sap',base:plain2,kind:'x'});
 function casExtra(sp,pp,hb,ex,h,H0){const y0=hb-.5+ex+H0,yR=hb-.5+ex+h;
  if(sp.kind==='c11'){/* mirador acristalado oscuro en el extremo sur de la fachada a la plaza */
   const wi=pp.findIndex((v,i)=>i%2===0&&Math.abs(v-914)<3&&Math.abs(pp[i+1]-461.4)<3);if(wi<0)return;const e=edgeOut(pp,wi),t=e.l-6;
   const glassT=txtTex(64,128,(q)=>{q.fillStyle='#3b3a36';q.fillRect(0,0,64,128);for(let r=0;r<2;r++)for(let c=0;c<3;c++){const g=q.createLinearGradient(0,0,64,128);g.addColorStop(0,'#9fb1bd');g.addColorStop(1,'#3b4b57');q.fillStyle=g;q.fillRect(4+c*20,6+r*62,16,52)}q.fillStyle='#eae6dc';for(let c=0;c<3;c++)q.fillRect(6+c*20,40,12,16)});
   glassT.wrapS=glassT.wrapT=THREE.RepeatWrapping;glassT.repeat.set(1,(yR-y0)/10.5);
   const m=new THREE.Mesh(new THREE.BoxGeometry(9,yR-y0-1,3.2),new THREE.MeshLambertMaterial({map:glassT}));onWall(m,e.ax+e.ux*t,e.ay+e.uy*t,(y0+yR)/2-.5,e.nx,e.ny,1.6);
   const cap=new THREE.Mesh(new THREE.BoxGeometry(10,1,4),L('#2f2e2b'));onWall(cap,e.ax+e.ux*t,e.ay+e.uy*t,yR-.5,e.nx,e.ny,1.8)}
  if(sp.kind==='curv'){/* esquina curva con bandas de miradores */
   const x=950.5,y=581.8,g=new THREE.CylinderGeometry(9,9,yR-y0,24,1,true),m=new THREE.Mesh(g,facades.sal2);m.position.set(x+4,(y0+yR)/2,y-4);scene.add(m);
   const band=L('#efece6');for(let f=0;f<Math.round((yR-y0)/10.5);f++){const b=new THREE.Mesh(new THREE.CylinderGeometry(9.6,9.6,4,24,1,true),new THREE.MeshLambertMaterial({color:'#c9d3d9'}));b.position.set(x+4,y0+f*10.5+6,y-4);scene.add(b);
    const s=new THREE.Mesh(new THREE.CylinderGeometry(9.9,9.9,.6,24),band);s.position.set(x+4,y0+f*10.5+3.7,y-4);scene.add(s)}
   const top=new THREE.Mesh(new THREE.CylinderGeometry(9.4,9.4,1.2,24),band);top.position.set(x+4,yR,y-4);scene.add(top)}}
 /* bajos del pabellón bajo el cuerpo volado, muro de piedra con grafitis junto a la plaza y bloques blancos con chimeneas rojas */
 const pavB2=hiTex(q=>{q.scale(2,2);q.fillStyle='#9a978f';q.fillRect(0,0,512,128);q.fillStyle='rgba(0,0,0,.35)';q.fillRect(0,0,512,14);
  for(let x=10;x<512;x+=64){q.fillStyle='#d9d6cf';q.fillRect(x-4,20,4,64);q.fillStyle='#262c33';q.fillRect(x,24,44,56);const g=q.createLinearGradient(x,24,x+44,80);g.addColorStop(0,'#5d7180');g.addColorStop(1,'#1e262d');q.fillStyle=g;q.fillRect(x+3,27,38,50);q.fillStyle='#c9c6be';q.fillRect(x+20,27,2,50)}
  blueTiles(q,0,86,512,42,['#2f68b8','#3772c4','#2a5fa9','#3b78c8']);q.fillStyle='#1f4f99';q.fillRect(0,84,512,3)},1/48,1/12,1024,256);
 for(const s of G22)if(s.st==='pav')s.base=pavB2;
 facades.wb=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;rendC(q,x,y,bx===3?'#e6c3ad':'#efefec');
   for(let i=0;i<5;i++){q.fillStyle='rgba(120,120,110,.07)';q.fillRect(x+Math.random()*110,y+Math.random()*100,14,30)}
   for(const wx of [24,76]){q.fillStyle='#f6f6f3';q.fillRect(x+wx-3,y+34,34,52);q.fillStyle='#3a3f44';q.fillRect(x+wx,y+37,28,46);q.fillStyle=Math.random()<.5?'#a0522d':'#8b8f93';q.fillRect(x+wx,y+37,28,10+Math.random()*30)}}},1/48,1/21,1024,512);
 for(const c of [[517.9,721],[554.7,783.7],[473.1,694.4],[398.1,698.3],[442.8,640.6],[391.6,652.3],[334.7,668.4]]){const s=G22.find(z=>z.c[0]===c[0]&&z.c[1]===c[1]);if(s){s.f=8;s.st='wb';s.kind='wb'}}
 function wbExtra(sp,pp,hb,ex,h,H0){const yR=hb-.5+ex+h,cm=L('#b8432f');let n=0;for(let i=0;i<pp.length-2&&n<4;i+=4){const x=pp[i],y=pp[i+1],cx=sp.c[0],cy=sp.c[1],t=.2,px=x+(cx-x)*t,py=y+(cy-y)*t;if(!inPoly(px,py,pp))continue;const m=new THREE.Mesh(new THREE.BoxGeometry(3,5,3),cm);m.position.set(px,yR+2.5,py);scene.add(m);n++}}
 function plazaWall(){if(!AMZ)return;/* muro bajo de bloques de piedra beige con grafitis, en el borde norte de la plaza junto al pabellón */
  const pts=[[285,703],[339,789],[368,823],[409,842],[465,872],[540,897],[595,911],[639,919]];
  const stone=txtTex(256,64,(q)=>{q.fillStyle='#cdbb98';q.fillRect(0,0,256,64);for(let r=0;r<4;r++)for(let c=0;c<5;c++){const x=c*52+(r%2)*26-26;q.fillStyle=['#d8c7a4','#c9b591','#e0d2b2','#c2ad88'][(r+c)%4];q.fillRect(x+1,r*16+1,50,14)}});
  stone.wrapS=THREE.RepeatWrapping;const sm=new THREE.MeshLambertMaterial({map:stone});
  const tags=[['HAJE','#4fb3e8','#e05a3c','PUSI'],['FOHE','#e9e3d4',null,null],['KRKL','#f2c94c','#c33',null]];
  for(let i=0;i<pts.length-1;i++){const [ax,ay]=pts[i],[bx,by]=pts[i+1],dx=bx-ax,dy=by-ay,l=Math.hypot(dx,dy),cx=(ax+bx)/2,cy=(ay+by)/2,g=HT(cx,cy),H=8;
   const geo=new THREE.BoxGeometry(l,H,1.6);const uv=geo.attributes.uv;for(let k=0;k<uv.count;k++)uv.setX(k,uv.getX(k)*l/40);
   const m=new THREE.Mesh(geo,sm);m.position.set(cx,g+H/2,cy);m.rotation.y=-Math.atan2(dy,dx);scene.add(m);
   const cap=new THREE.Mesh(new THREE.BoxGeometry(l,.6,2.2),L('#bfae8c'));cap.position.set(cx,g+H+.3,cy);cap.rotation.y=-Math.atan2(dy,dx);scene.add(cap);
   if(i%2===1){const tg=tags[(i>>1)%tags.length],gt=txtTex(512,128,(q)=>{q.font='900 92px Impact,sans-serif';q.textAlign='center';q.lineWidth=8;q.strokeStyle='#1a1a2a';q.fillStyle=tg[1];q.save();q.translate(tg[3]?200:256,104);q.rotate(-.04);q.strokeText(tg[0],0,0);q.fillText(tg[0],0,0);q.restore();if(tg[3]){q.save();q.translate(420,90);q.rotate(.35);q.font='900 64px Impact,sans-serif';q.fillStyle=tg[2];q.strokeText(tg[3],0,0);q.fillText(tg[3],0,0);q.restore()}});
    for(const sd of [1,-1]){const pl=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(l*.8,30),7),new THREE.MeshLambertMaterial({map:gt,transparent:true}));const nx=-dy/l*sd,ny=dx/l*sd;pl.position.set(cx+nx*.85,g+4,cy+ny*.85);pl.rotation.y=Math.atan2(nx,ny);scene.add(pl)}}}}
 const _pavExtra=g47Extra;g47Extra=function(sp,pp,hb,ex,h,H0){if(sp.kind==='wb')return wbExtra(sp,pp,hb,ex,h,H0);_pavExtra(sp,pp,hb,ex,h,H0);
  if(sp.kind==='pav'){const y0=hb-.5+ex+H0;for(let i=0;i<pp.length-2;i+=2){const e=edgeOut(pp,i);if(e.l<60)continue;const o=new THREE.Mesh(new THREE.BoxGeometry(e.l,1.6,5),L('#d9d4ca'));onWall(o,e.ax+e.ux*e.l/2,e.ay+e.uy*e.l/2,y0+.2,e.nx,e.ny,2.5);
    const so=new THREE.Mesh(new THREE.BoxGeometry(e.l,.3,5),L('#b9b4aa'));onWall(so,e.ax+e.ux*e.l/2,e.ay+e.uy*e.l/2,y0-.75,e.nx,e.ny,2.5)}plazaWall()}};
 /* calle Autonomía (Street View 2025-2026): oeste, revoco crema con paños de ladrillo y miradores blancos y, enfrente, casas eclécticas de piedra y ladrillo;
    centro, torre crema con pilastras de ladrillo y balcones corridos; este, piedra clásica crema al sur y bloques de los 60-70 de ribbon y ladrillo naranja al norte */
 facades.aut1=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;
   if(bx%2===1){bricks(q,x,y,128,128,['#9c4a3b','#a65242','#93443a'],'#c9a48f');winAt(q,x,y,'#f1eee8','#d9d0c0')}
   else{rendC(q,x,y,'#e8dcc2');q.fillStyle='#f4f2ec';q.fillRect(x+18,y+18,92,86);q.fillStyle='#cfd8de';for(let k=0;k<3;k++)q.fillRect(x+24+k*29,y+26,25,54);q.fillStyle='#e2ded4';q.fillRect(x+18,y+84,92,20);q.fillStyle='rgba(0,0,0,.15)';q.fillRect(x+18,y+104,92,3)}}},1/48,1/21,1024,512);
 facades.aut2=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;
   if(bx===1||bx===2){bricks(q,x,y,128,128,['#a8513f','#b05a46','#9d4a3a'],'#d9b9a1')}else rendC(q,x,y,'#e4d6b8');
   q.fillStyle='#efe6d3';q.fillRect(x,y+116,128,8);q.fillStyle='rgba(0,0,0,.18)';q.fillRect(x,y+124,128,3);
   wWood(q,x,y,'#f3efe6','#efe6d3');q.fillStyle='#1b1b1b';q.fillRect(x+26,y+80,76,2);for(let k=x+27;k<x+102;k+=5)q.fillRect(k,y+80,1.2,16);q.fillStyle='#ddd0b6';q.fillRect(x+24,y+96,80,5)}},1/48,1/21,1024,512);
 facades.aut3=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;rendC(q,x,y,'#e6e1d6');
   q.fillStyle='#b3473a';q.fillRect(x,y,12,128);q.fillStyle='#f2f0ea';q.fillRect(x+12,y+92,116,10);q.fillStyle='rgba(0,0,0,.2)';q.fillRect(x+12,y+102,116,3);
   q.fillStyle='#3a4450';q.fillRect(x+26,y+28,84,62);q.fillStyle='#c9cdd0';q.fillRect(x+26,y+28,84,12+Math.random()*26);q.fillStyle='#e6e1d6';q.fillRect(x+66,y+28,3,62)}},1/48,1/21,1024,512);
 facades.aut4=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;rendC(q,x,y,'#ddcfb2');
   q.fillStyle='rgba(120,100,70,.18)';for(let k=y+8;k<y+128;k+=16)q.fillRect(x,k,128,1.2);q.fillStyle='#e9dfc9';q.fillRect(x,y+112,128,10);
   wWood(q,x,y,'#5a3e2e','#e9dfc9');if(fy===1&&bx%2===0){q.fillStyle='#d6c7a8';q.fillRect(x+16,y+96,96,7);q.fillStyle='#1d1d1d';q.fillRect(x+18,y+80,92,2);for(let k=x+19;k<x+110;k+=6)q.fillRect(k,y+80,1.2,16)}}},1/48,1/21,1024,512);
 facades.aut5=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++){const y=fy*128;q.fillStyle='#cfc8bb';q.fillRect(0,y,512,128);q.fillStyle='#b9b1a3';q.fillRect(0,y+96,512,18);
   for(let bx=0;bx<4;bx++){const x=bx*128;if(bx===2){bricks(q,x,y,128,128,['#b04a3a','#a34436','#ba5241'],'#c7a08c');winAt(q,x,y,'#eee','#ccc');continue}
    const g=q.createLinearGradient(x,y+30,x+120,y+90);g.addColorStop(0,'#6f8291');g.addColorStop(1,'#2b3640');q.fillStyle=g;q.fillRect(x+6,y+32,116,58);q.fillStyle='#e8e4dc';for(let k=0;k<5;k++)q.fillRect(x+6+k*29,y+32,3,58);q.fillStyle='#d9d4ca';q.fillRect(x+6,y+32,116,8+Math.random()*20)}}},1/48,1/21,1024,512);
 facades.aut6=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;bricks(q,x,y,128,128,['#c0683f','#b65f39','#c87347','#ad5935'],'#d9b293');
   q.fillStyle='#f3f1ec';q.fillRect(x+30,y+30,68,64);q.fillStyle='#45525d';q.fillRect(x+34,y+34,60,56);q.fillStyle='#f3f1ec';q.fillRect(x+62,y+34,3,56);q.fillStyle='#cfc9bd';q.fillRect(x+34,y+34,60,10+Math.random()*24)}},1/48,1/21,1024,512);
 [[[297.2,212.2],8,'aut1'],[[480.4,181.2],8,'aut1'],[[-15.2,203.6],8,'aut1'],[[229.6,185.6],8,'aut1'],
   [[838.7,-120.9],12,'aut3'],[[1009.1,-109.1],12,'aut3'],[[1264,-37.8],8,'aut2'],
   [[1657.9,-75.7],10,'aut5'],[[1993.4,-40.3],11,'aut6'],[[2405.2,39.7],9,'aut5'],[[2818.2,56.7],8,'aut2'],
   [[1429,181.6],8,'aut4'],[[1462.4,170.9],7,'aut1'],[[1499.4,186.3],8,'aut4'],[[1541.5,189.1],8,'aut4'],[[1597.9,188.6],7,'aut1'],[[1644.5,189.6],8,'aut4'],[[1714.5,190.1],8,'aut4'],
   [[1864.5,190],8,'aut1'],[[2022.9,205.5],8,'aut4'],[[2164.5,218.4],8,'aut4'],[[2428.3,328.5],8,'aut4'],[[2758.8,468.8],8,'aut1'],[[3029.1,456],8,'aut4']].forEach(([c,f,st],i)=>G22.push({c,f,st,base:gzShops[i%3],kind:'x'}));
 /* Autonomía a pie de calle (Street View): bajos con pilastras de piedra, escaparates y rótulos reales colocados como placas en la fachada a la calle */
 const autBase=[0,1,2].map(v=>hiTex(q=>{q.scale(2,2);q.fillStyle=['#d9cdb4','#cfc3aa','#e1d7c3'][v];q.fillRect(0,0,512,128);
  for(let b=0;b<4;b++){const x=b*128;q.fillStyle='#b9ad94';q.fillRect(x,0,12,128);q.fillStyle='rgba(0,0,0,.12)';q.fillRect(x+12,0,2,128);
   const kind=(b*3+v)%7===3?3:(b+v)%3;q.fillStyle='#2a2c2e';q.fillRect(x+16,10,108,22);
   if(kind===3){q.fillStyle='#b8262c';q.fillRect(x+18,36,104,92);q.fillStyle='rgba(255,255,255,.85)';for(let k=x+22;k<x+120;k+=8)q.fillRect(k,40,3,86)}
   else{q.fillStyle='#1c1f22';q.fillRect(x+16,34,108,94);const g=q.createLinearGradient(x,40,x+110,128);g.addColorStop(0,'#7a8e9c');g.addColorStop(.5,'#2a3640');g.addColorStop(1,'#56697a');q.fillStyle=g;q.fillRect(x+20,38,kind===1?56:100,86);
    if(kind===1){q.fillStyle='#4a3a2e';q.fillRect(x+80,38,40,90);q.fillStyle='#93a5b3';q.fillRect(x+84,44,32,52)}
    q.fillStyle=['#f2c26b','#e8e1d0','#c9d9e4','#e9b3b3'][b];for(let k=0;k<5;k++)q.fillRect(x+26+k*14,104-((k*5+b)%3)*8,9,18);q.fillStyle='rgba(255,255,255,.14)';q.beginPath();q.moveTo(x+26,124);q.lineTo(x+46,38);q.lineTo(x+54,38);q.lineTo(x+34,124);q.fill()}}
  q.fillStyle='#8f8676';q.fillRect(0,122,512,6)},1/48,1/12,1024,256));
 for(const s of G22)if(s.st&&s.st.startsWith('aut'))s.base=autBase[(Math.abs(s.c[0]|0))%3];
 const AUTSHOPS=[['LABORAL KUTXA','#c8102e','#fff'],['SANTANDER','#e30613','#fff'],['COVIRAN','#1b7f3a','#fff'],['FERNÁNDEZ','#123a75','#fff'],['KARLIN','#55595c','#fff'],['LILY & COOL','#1e2a38','#f2e6c9'],
  ['CAIXABANK','#0a6cb5','#fff'],['AUTOESCUELA EL VOLANTE','#1f5fa8','#fff'],['FARMACIA','#16a34a','#fff'],['BAR','#3b2a20','#f3c64b'],['PELUQUERÍA','#7a2b58','#fff'],['ÓPTICA','#0f3d5c','#fff'],['ORANGE','#ff7900','#111'],['CAFETERÍA','#5b3a24','#fff']];
 const shopTex={};const shopSign=i=>{if(shopTex[i])return shopTex[i];const [t,bg,fg]=AUTSHOPS[i];shopTex[i]=txtTex(512,64,(q)=>{q.fillStyle=bg;q.fillRect(0,0,512,64);q.fillStyle=fg;q.font=`700 ${t.length>14?30:38}px Inter,sans-serif`;q.textAlign='center';q.fillText(t,256,46)});return shopTex[i]};
 const AUTL=D.roads.filter(r=>/utonom/.test(r.n)).map(r=>r.i.map(i=>[NX(i),NY(i)]));
 const autDist=(x,y)=>{let m=1e9;for(const L of AUTL)for(let j=0;j<L.length-1;j++){const [ax,ay]=L[j],[bx,by]=L[j+1],dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));m=Math.min(m,Math.hypot(x-ax-dx*t,y-ay-dy*t))}return m};
 let shopI=0;
 function autShops(pp,hb,ex,H0){/* rótulos y toldos en las fachadas que dan a Autonomía */
  for(let i=0;i<pp.length-2;i+=2){const e=edgeOut(pp,i);if(e.l<24)continue;const mx=e.ax+e.ux*e.l/2,my=e.ay+e.uy*e.l/2;
   if(autDist(mx,my)>70||autDist(mx+e.nx*15,my+e.ny*15)>autDist(mx,my))continue;
   const n=Math.max(1,Math.floor(e.l/26));for(let j=0;j<n;j++){const t=(j+.5)*e.l/n,x=e.ax+e.ux*t,y=e.ay+e.uy*t,g=HT(x,y),k=shopI++%AUTSHOPS.length;
    const s=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(18,e.l/n-4),2.6),new THREE.MeshLambertMaterial({map:shopSign(k)}));onWall(s,x,y,hb-.5+ex+H0*.78,e.nx,e.ny,.35);
    if(k%3===0){const aw=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(16,e.l/n-6),3.2),L(AUTSHOPS[k][1]));aw.position.set(x+e.nx*1.5,hb-.5+ex+H0*.62,y+e.ny*1.5);aw.rotation.order='YXZ';aw.rotation.y=Math.atan2(e.nx,e.ny);aw.rotation.x=-.9;scene.add(aw)}}}}
 const _g47b=g47Extra;g47Extra=function(sp,pp,hb,ex,h,H0){_g47b(sp,pp,hb,ex,h,H0);if(sp.st&&sp.st.startsWith('aut'))autShops(pp,hb,ex,H0)};
 function autStreet(){if(!AMZ)return;/* jardineras con azulejo hidráulico y testeros de lamas de madera, árboles, contenedores y marquesinas */
  const tileT=txtTex(128,64,(q)=>{q.fillStyle='#6b7480';q.fillRect(0,0,128,64);for(let c=0;c<4;c++)for(let r=0;r<2;r++){const x=c*32+16,y=r*32+16;q.fillStyle=(c+r)%2?'#4f5864':'#8a929c';q.fillRect(x-15,y-15,30,30);q.strokeStyle='#c9ced4';q.lineWidth=2;for(let a=0;a<4;a++){q.beginPath();q.arc(x+Math.cos(a*Math.PI/2)*7,y+Math.sin(a*Math.PI/2)*7,5,0,7);q.stroke()}}});
  tileT.wrapS=THREE.RepeatWrapping;const tm=new THREE.MeshLambertMaterial({map:tileT}),wood=L('#8a5a36'),soil=L('#6b4f36'),shrub=new THREE.MeshLambertMaterial({color:'#5f8a3a'}),trunkM=L('#7d7465'),crownM=new THREE.MeshLambertMaterial({color:'#6f9a45'});
  const off=(L,o)=>L.map(([x,y],j)=>{const a=L[Math.max(0,j-1)],b=L[Math.min(L.length-1,j+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return [x-dy/l*o,y+dx/l*o]});
  const along=(L,step,cb)=>{let acc=0;for(let j=0;j<L.length-1;j++){const [ax,ay]=L[j],[bx,by]=L[j+1],l=Math.hypot(bx-ax,by-ay);let t=(step-acc)%step;while(t<l){cb(ax+(bx-ax)*t/l,ay+(by-ay)*t/l,Math.atan2(by-ay,bx-ax));t+=step}acc=(acc+l)%step}};
  const BP=D.polys.filter(p=>p.k==='b');const inB=(x,y)=>BP.some(p=>inPoly(x,y,p.p));
 const R=D.roads.filter(r=>/utonom|Gordoniz/.test(r.n));let bins=0,stops=0;
  for(const r of R){const LL=r.i.map(i=>[NX(i),NY(i)]),west=/utonom/.test(r.n)&&LL.every(p=>p[0]<760);
   const south=(()=>{const t=off(LL,10);return t[0][1]>LL[0][1]?1:-1})();for(const sd of [1,-1]){const S=off(LL,sd*(r.w/2+(west&&sd===south?-10:3)));
    if(west&&sd===south){along(S,34,(x,y,a)=>{const g=HT(x,y),bx=new THREE.Mesh(new THREE.BoxGeometry(28,3.2,7),[wood,wood,soil,soil,tm,tm]);bx.position.set(x,g+1.6,y);bx.rotation.y=-a;scene.add(bx);
      for(let k=-1;k<=1;k++){const sb=new THREE.Mesh(new THREE.IcosahedronGeometry(2.2,0),shrub);sb.position.set(x+Math.cos(a)*k*8,g+4,y+Math.sin(a)*k*8);scene.add(sb)}
      const tr=new THREE.Mesh(new THREE.CylinderGeometry(.25,.35,9,6),trunkM);tr.position.set(x,g+7,y);scene.add(tr);const cr=new THREE.Mesh(new THREE.IcosahedronGeometry(3.4,0),crownM);cr.position.set(x,g+12,y);scene.add(cr)})}
    else along(S,40,(x,y,a)=>{if(autDist(x,y)<r.w/2+1||inB(x,y))return;const g=HT(x,y);const tr=new THREE.Mesh(new THREE.CylinderGeometry(.35,.5,10,6),trunkM);tr.position.set(x,g+5,y);scene.add(tr);const cr=new THREE.Mesh(new THREE.IcosahedronGeometry(5,0),crownM);cr.position.set(x,g+12,y);scene.add(cr);
      const gz=/Gordoniz/.test(r.n);if(false)for(let k=0;k<(gz?5:3);k++){const bx2=x+Math.cos(a)*(8+k*4.8),by2=y+Math.sin(a)*(8+k*4.8);if(inB(bx2,by2))continue;let b;if(gz&&k===4){b=new THREE.Mesh(new THREE.SphereGeometry(2.6,12,8,0,Math.PI*2,0,Math.PI/2),L('#2f8a4a'));b.position.set(bx2,g,by2)}else{b=new THREE.Mesh(new THREE.BoxGeometry(4.2,4.4,3.4),L((gz?['#4a4f55','#e6b422','#2b5fb8','#7a5232']:['#2f6b3a','#6f7378','#e6b422'])[k]));b.position.set(bx2,g+2.2,by2)}b.rotation.y=-a;scene.add(b)}
      if(false&&!inB(x+Math.cos(a)*20,y+Math.sin(a)*20)){const grp=new THREE.Group(),dk=L('#2b2f33');const rf=new THREE.Mesh(new THREE.BoxGeometry(14,.5,4.6),dk);rf.position.y=9.2;grp.add(rf);
       for(const px of [-6,6]){const p=new THREE.Mesh(new THREE.BoxGeometry(.4,9,.4),dk);p.position.set(px,4.5,-1.6);grp.add(p)}const gl=new THREE.Mesh(new THREE.BoxGeometry(12,6.5,.2),new THREE.MeshLambertMaterial({color:'#bcd3df',transparent:true,opacity:.35}));gl.position.set(0,4.6,-1.7);grp.add(gl);
       const bd=new THREE.Mesh(new THREE.BoxGeometry(12,1,.25),L('#c8202f'));bd.position.set(0,2.6,-1.6);grp.add(bd);grp.position.set(x+Math.cos(a)*20,g,y+Math.sin(a)*20);grp.rotation.y=-a;scene.add(grp)}})}}}
 setTimeout(()=>{try{autStreet()}catch(e){console.warn('autStreet',e)}},0);
 /* acera norte del tramo oeste de Autonomía (fuera del plano exportado): manzanas eclécticas de piedra y ladrillo con bajos comerciales */
 function autNorth(){if(!AMZ)return;const pts=[[-150,-20],[60,-12],[200,-6],[350,2],[470,5],[640,14],[750,26]];const mats=[flat[0],facades.aut2],bm=[flat[0],autBase[1]];
  for(let j=0;j<pts.length-1;j++){const [ax,ay]=pts[j],[bx,by]=pts[j+1],dx=bx-ax,dy=by-ay,l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l,nx=uy,ny=-ux;
   const q0=[ax+nx*42,ay+ny*42],q1=[bx+nx*42,by+ny*42],q2=[bx+nx*110,by+ny*110],q3=[ax+nx*110,ay+ny*110],P=[q0,q1,q2,q3].map(v=>new THREE.Vector2(v[0],-v[1]));
   const g=HT((ax+bx)/2+nx*42,(ay+by)/2+ny*42),shp=new THREE.Shape(P),fl=7+(j%3),H0=12,h=H0+(fl-1)*10.5;
   const g0=new THREE.ExtrudeGeometry(shp,{depth:H0,bevelEnabled:false});g0.rotateX(-Math.PI/2);g0.translate(0,g-.5,0);scene.add(new THREE.Mesh(g0,bm));
   const g1=new THREE.ExtrudeGeometry(shp,{depth:h-H0,bevelEnabled:false});g1.rotateX(-Math.PI/2);g1.translate(0,g-.5+H0,0);scene.add(new THREE.Mesh(g1,mats));
   const pp=[q0[0],q0[1],q1[0],q1[1],q2[0],q2[1],q3[0],q3[1],q0[0],q0[1]];autShops(pp,g,0,H0)}}
 setTimeout(()=>{try{autNorth()}catch(e){console.warn('autNorth',e)}},0);
 /* calle Gordóniz (Street View): rosa con miradores de madera, ocre con balcones corridos, blanco moderno con ventanales y bajos de granito oscuro pulido */
 facades.gor1=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;rendC(q,x,y,'#d9897a');q.fillStyle='rgba(120,40,30,.08)';q.fillRect(x+124,y,4,128);
   if(bx===1||bx===2){q.fillStyle='#5a3a26';q.fillRect(x+8,y+8,112,112);for(let k=0;k<3;k++){const g=q.createLinearGradient(x,y,x+40,y+90);g.addColorStop(0,'#b9c6cf');g.addColorStop(1,'#4a5964');q.fillStyle=g;q.fillRect(x+14+k*36,y+16,30,62)}q.fillStyle='#6d4830';q.fillRect(x+8,y+82,112,30);q.fillStyle='#4a301f';q.fillRect(x+8,y+112,112,8)}
   else{wWood(q,x,y,'#f2ede4',null);q.fillStyle='#1b1b1b';q.fillRect(x+26,y+80,76,2);for(let k=x+27;k<x+102;k+=5)q.fillRect(k,y+80,1.2,16);q.fillStyle='#e8d8c4';q.fillRect(x+22,y+96,84,5)}}},1/48,1/21,1024,512);
 facades.gor2=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;rendC(q,x,y,'#e0a24c');q.fillStyle='#f3efe6';q.fillRect(x,y+100,128,8);q.fillStyle='rgba(0,0,0,.2)';q.fillRect(x,y+108,128,3);
   q.fillStyle='#3a4450';q.fillRect(x+24,y+26,80,70);q.fillStyle='#d9d4c8';q.fillRect(x+24,y+26,80,14+Math.random()*30);q.fillStyle='#f3efe6';q.fillRect(x+62,y+26,3,70);q.fillStyle='rgba(255,255,255,.85)';q.fillRect(x,y+78,128,2);for(let k=x+3;k<x+128;k+=7)q.fillRect(k,y+78,1.4,22)}},1/48,1/21,1024,512);
 facades.gor3=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;q.fillStyle=bx===3?'#8d9296':'#eeece7';q.fillRect(x,y,128,128);
   const g=q.createLinearGradient(x,y+20,x+110,y+100);g.addColorStop(0,'#8fa3b1');g.addColorStop(1,'#2d3943');q.fillStyle=g;q.fillRect(x+16,y+18,96,78);q.fillStyle='#d6d3cc';q.fillRect(x+16,y+18,96,6);q.fillRect(x+62,y+18,3,78);q.fillStyle='rgba(255,255,255,.18)';q.fillRect(x+16,y+64,96,2)}},1/48,1/21,1024,512);
 const gorBase=[0,1].map(v=>hiTex(q=>{q.scale(2,2);q.fillStyle='#1f2224';q.fillRect(0,0,512,128);for(let i=0;i<60;i++){q.fillStyle='rgba(255,255,255,.05)';q.fillRect(Math.random()*512,Math.random()*128,10,2)}
  for(let b=0;b<4;b++){const x=b*128;q.fillStyle='#34393d';q.fillRect(x,0,10,128);if((b+v)%3===2){q.fillStyle='#2a2522';q.fillRect(x+40,24,44,104);q.fillStyle='#55606a';q.fillRect(x+46,30,32,98);continue}
   const g=q.createLinearGradient(x,30,x+110,128);g.addColorStop(0,'#8095a4');g.addColorStop(.5,'#2c3842');g.addColorStop(1,'#5b6e7d');q.fillStyle=g;q.fillRect(x+16,30,104,94);q.fillStyle=['#f2c26b','#e8e1d0','#c9d9e4','#e9b3b3'][b];for(let k=0;k<5;k++)q.fillRect(x+24+k*16,100-((k*3+b)%3)*8,10,20)}
  q.fillStyle='#444a4f';q.fillRect(0,122,512,6)},1/48,1/12,1024,256));
 const GORSHOPS=[['RURAL KUTXA','#0f7a3a','#fff'],['PHONE','#2a5fb0','#fff'],['BAZAR HUALI','#c8202f','#fff'],['AMIARTE','#ffffff','#111'],['FESTIVAL · DISFRACES','#c8202f','#fff'],['KAIZEN','#3b2a20','#f3e2c0'],['DECO & HOME','#2a2c2e','#fff'],['ONCE','#1f8a3a','#fff'],['KUTXABANK','#d0122c','#fff'],['FRUTERÍA','#2f7d3a','#fff'],['BAR','#3b2a20','#f3c64b'],['LOTERÍAS','#e3b21c','#111'],['FARMACIA','#16a34a','#fff'],['CAFETERÍA','#5b3a24','#fff']];
 const GORL=D.roads.filter(r=>/Gordoniz/.test(r.n)).map(r=>r.i.map(i=>[NX(i),NY(i)]));
 const gorDist=(x,y)=>{let m=1e9;for(const L of GORL)for(let j=0;j<L.length-1;j++){const [ax,ay]=L[j],[bx,by]=L[j+1],dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));m=Math.min(m,Math.hypot(x-ax-dx*t,y-ay-dy*t))}return m};
 const gorTex={};let gorI=0;
 function gorShops(pp,hb,ex,H0){for(let i=0;i<pp.length-2;i+=2){const e=edgeOut(pp,i);if(e.l<20)continue;const mx=e.ax+e.ux*e.l/2,my=e.ay+e.uy*e.l/2;if(gorDist(mx,my)>55||gorDist(mx+e.nx*12,my+e.ny*12)>gorDist(mx,my))continue;
   const n=Math.max(1,Math.floor(e.l/26));for(let j=0;j<n;j++){const t=(j+.5)*e.l/n,x=e.ax+e.ux*t,y=e.ay+e.uy*t,k=gorI++%GORSHOPS.length;
    if(!gorTex[k]){const [tx,bg,fg]=GORSHOPS[k];gorTex[k]=txtTex(512,64,q=>{q.fillStyle=bg;q.fillRect(0,0,512,64);q.fillStyle=fg;q.font=`700 ${tx.length>14?30:38}px Inter,sans-serif`;q.textAlign='center';q.fillText(tx,256,46)})}
    const s=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(18,e.l/n-4),2.6),new THREE.MeshLambertMaterial({map:gorTex[k]}));onWall(s,x,y,hb-.5+ex+H0*.8,e.nx,e.ny,.35)}}}
 [[[1296.6,145.9],8,'gor1'],[[1135.4,310.8],8,'gor3'],[[1070.4,342.8],7,'gor1'],[[1000.3,470],8,'gor2'],[[1036.7,438.4],8,'aut1'],
  [[285.5,1249.8],9,'gor2'],[[512.5,1474.6],8,'gor3'],[[-40.6,1491.4],8,'gor1'],[[-75.7,1813.2],9,'gor2'],[[-21.7,1988.6],8,'gor3'],[[294.6,1892],8,'gor1'],[[413.5,1725.8],9,'gor2']]
  .forEach(([c,f,st],i)=>G22.push({c,f,st,base:gorBase[i%2],kind:'x',gor:1}));
 const _g47c=g47Extra;g47Extra=function(sp,pp,hb,ex,h,H0){_g47c(sp,pp,hb,ex,h,H0);if(sp.gor)gorShops(pp,hb,ex,H0)};
 const boxUV=(w,h,d)=>{const g=new THREE.BoxGeometry(w,h,d),uv=g.attributes.uv,f=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let i=0;i<24;i++){const fu=f[i/4|0][0],fv=f[i/4|0][1];uv.setXY(i,uv.getX(i)*fu/48,uv.getY(i)*fv/21)}return g};
 const COLS=[],BEAMS=[];
 facades.alh=hiTex(q=>{q.scale(2,2);for(let fy=0;fy<2;fy++)for(let bx=0;bx<4;bx++){const x=bx*128,y=fy*128;bricks(q,x,y,128,128,SAL,'#e6bba0');winAt(q,x,y,'#f4f2ee','#ddd5c7')}},1/48,1/21,1024,512);
 /* bajos porticados de las torres: columnas blancas y ladrillo en sombra */
 facadesLate();
 const portico=hiTex(q=>{q.scale(2,2);bricks(q,0,0,512,128,['#5a2b22','#4f251d','#622f25'],'#3a2420');q.fillStyle='rgba(0,0,0,.35)';q.fillRect(0,0,512,128);q.fillStyle='#efeee9';q.fillRect(0,0,512,14);for(const x of [0,256]){q.fillStyle='#efeee9';q.fillRect(x+4,0,22,128);q.fillStyle='rgba(0,0,0,.18)';q.fillRect(x+22,14,4,114)}},1/48,1/12,1024,256);
 /* bajos: persianas metálicas bajadas, muchas con grafitis */
 const tags=[['ZRK','#f2c94c'],['KHO','#5ec4e8'],['BLB','#e86fa1'],null,['GRR','#8be07a'],null];
 const shops=tags.map((tg,i)=>mkTex(64,64,q=>{q.fillStyle=['#e4dece','#d9d2c2','#cfc6b3','#e8e2d6','#d6cfc0','#e1dbcd'][i];q.fillRect(0,0,64,64);
  q.fillStyle=i===5?'#3d8a4e':'#8d9095';q.fillRect(6,14,52,50);q.fillStyle='rgba(0,0,0,.25)';for(let y=15;y<64;y+=2.5)q.fillRect(6,y,52,.8);
  if(tg){q.save();q.translate(32,46);q.rotate(-.12);q.textAlign='center';q.font='900 19px Impact,sans-serif';q.lineWidth=3;q.strokeStyle='#111';q.fillStyle=tg[1];q.strokeText(tg[0],0,0);q.fillText(tg[0],0,0);q.restore()}
  q.fillStyle='#b8b2a4';q.fillRect(0,6,64,4)},1/14,1/14));
 const plain=L('#f2f0eb'),machine=L('#9b978f');
 const flat=['#c9c3b6','#bdb6a8','#b2ab9e'].map(L),tiles=['#c4643f','#b85a3a','#cf7148'].map(L);
 /* tejados con la ortofoto verdadera urbana 2026 del Gobierno Vasco; uv = (x,-y) en unidades del juego */
 const ORTO=(()=>{const t=ORTOTEX.clone();if(ORTOTEX.image&&ORTOTEX.image.width)t.needsUpdate=true;ORTOCL.push(t);t.repeat.set(1/WX,1/WY);t.offset.set(-X0/WX,1+Y0/WY);t.anisotropy=4;return new THREE.MeshLambertMaterial({map:t,color:new THREE.Color(1.35,1.3,1.25),side:THREE.DoubleSide})})();
 const LID=D.lid,ndAt=(x,y)=>{if(!LID)return null;const i=Math.floor((x-X0)/LID.cell),j=Math.floor((y-Y0)/LID.cell);if(i<0||j<0||i>=LID.GX||j>=LID.GY)return null;return LID.a[j*LID.GX+i]*(D.S||3.5)};
 /* tejado medido: rejilla de 1 m dentro de la planta; devuelve cota de alero (T), cumbrera y la malla */
 const lidRoof=(pp)=>{if(!LID)return null;const c=LID.cell;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let i=0;i<pp.length;i+=2){x0=Math.min(x0,pp[i]);x1=Math.max(x1,pp[i]);y0=Math.min(y0,pp[i+1]);y1=Math.max(y1,pp[i+1])}
  const i0=Math.floor((x0-X0)/c),i1=Math.floor((x1-X0)/c),j0=Math.floor((y0-Y0)/c),j1=Math.floor((y1-Y0)/c),nw=i1-i0+1,nh=j1-j0+1;if(nw*nh>40000)return null;const Z=new Float32Array(nw*nh).fill(NaN),zs=[];let nb=0,nn=0;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=X0+(i+.5)*c,y=Y0+(j+.5)*c;if(!inPoly(x,y,pp)||i<0||j<0||i>=LID.GX||j>=LID.GY)continue;const k=j*LID.GX+i,z=HT(x,y)+LID.a[k]*(D.S||3.5);Z[(j-j0)*nw+(i-i0)]=z;zs.push(z);nn++;nb+=LID.b[k]}
  if(nn<6||nb<nn*.4)return null;const so=zs.slice().sort((a,b)=>a-b),T=so[Math.floor(so.length*.12)],med=so[Math.floor(so.length*.5)],top=Math.min(so[Math.floor(so.length*.97)],T+32);
  const p90=so[Math.floor(so.length*.9)],ridge=Math.min(22,p90-T),pitched=ridge>5&&med-T>2;return {T,med,top,ridge,pitched,Z,i0,j0,nw,nh}};
 /* tejado a cuatro aguas: altura = alero + distancia a la fachada de calle × pendiente (30°), hasta la cumbrera medida */
 const roofMesh=(R,pp,skip)=>{const E=[];for(let i=0;i<pp.length-2;i+=2){const e=edgeOut(pp,i);if(e.l<1||(skip&&skip(e)))continue;E.push([pp[i],pp[i+1],pp[i+2],pp[i+3]])}if(!E.length)return null;
  const c=LID.cell,{T}=R,RH=R.ridge;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let i=0;i<pp.length;i+=2){x0=Math.min(x0,pp[i]);x1=Math.max(x1,pp[i]);y0=Math.min(y0,pp[i+1]);y1=Math.max(y1,pp[i+1])}
  const dE=(x,y)=>{let m=1e9;for(const [ax,ay,bx,by] of E){const dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy))),d=Math.hypot(x-ax-dx*t,y-ay-dy*t);if(d<m)m=d}return m};
  const nw=Math.ceil((x1-x0)/c),nh=Math.ceil((y1-y0)/c);if(nw*nh>60000)return null;const P=[],U=[],I=[],idx=new Int32Array((nw+1)*(nh+1)).fill(-1);
  const vtx=(i,j)=>{const q=j*(nw+1)+i;if(idx[q]>=0)return idx[q];const x=x0+i*c,y=y0+j*c,z=T+.2+Math.min(RH,(inPoly(x,y,pp)?dE(x,y):0)*.58);P.push(x,z,y);U.push(x,-y);return idx[q]=P.length/3-1};
  for(let j=0;j<nh;j++)for(let i=0;i<nw;i++){if(!inPoly(x0+(i+.5)*c,y0+(j+.5)*c,pp))continue;const a=vtx(i,j),b=vtx(i+1,j),d=vtx(i,j+1),e=vtx(i+1,j+1);I.push(a,d,b,b,d,e)}
  if(!I.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();return g};
 let pc=[X0+WX/2,Y0+WY/2],pa=0;for(const p of D.polys)if(p.k==='g'){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(let i=0;i<p.p.length;i+=2){x0=Math.min(x0,p.p[i]);x1=Math.max(x1,p.p[i]);y0=Math.min(y0,p.p[i+1]);y1=Math.max(y1,p.p[i+1])}if(x0>=0&&y0>=0&&x1<=WX&&y1<=WY&&(x1-x0)*(y1-y0)>pa){pa=(x1-x0)*(y1-y0);pc=[(x0+x1)/2,(y0+y1)/2]}}
 station();extras();
 /* fachadas de los edificios corrientes: paredes con coordenadas de textura exactas (vanos de 12 m de juego, plantas de 10,5),
    para colocar en 3D alféizares, impostas y cornisas justo donde están las ventanas pintadas */
 const DET={sill:[],band:[],corn:[]},HID=new THREE.MeshBasicMaterial({visible:false});
 /* zócalo de piedra donde la calle baja y el edificio queda por encima de la acera */
 const PLINTH=hiTex(q=>{q.fillStyle='#8c8679';q.fillRect(0,0,512,256);for(let y=0;y<256;y+=32)for(let x=(y/32%2)*40;x<512;x+=80){q.fillStyle=['#958f82','#857f73','#9a9487'][(x+y)%3];q.fillRect(x+1,y+1,78,30)}},1/24,1/8,512,256);
 /* cada lado del edificio arranca en la cota de su propia acera: bajo comercial de H0 y, encima, las plantas hasta la cornisa */
 const wallGeo=(pp,top,H0,mode,skip)=>{const P=[],U=[],N=[],I=[];let vi=0;for(let i=0;i<pp.length-2;i+=2){const e=edgeOut(pp,i);if(e.l<1.5)continue;if(skip&&skip(e))continue;
   let sx=e.ax,sy=e.ay,ux=e.ux,uy=e.uy;if(-uy*e.nx+ux*e.ny<0){sx=e.ax+ux*e.l;sy=e.ay+uy*e.l;ux=-ux;uy=-uy}
   const nb=Math.max(1,Math.round(e.l/12)),ex2=sx+ux*e.l,ey2=sy+uy*e.l,gl=Math.min(HT(e.ax+e.nx*3,e.ay+e.ny*3),HT(e.ax+e.ux*e.l+e.nx*3,e.ay+e.uy*e.l+e.ny*3))-.5;
   const y0=mode==='base'?gl:gl+H0,y1=mode==='base'?gl+H0:top;if(y1-y0<.5)continue;
   P.push(sx,y0,sy, ex2,y0,ey2, ex2,y1,ey2, sx,y1,sy);U.push(0,0, nb*12,0, nb*12,y1-y0, 0,y1-y0);for(let q=0;q<4;q++)N.push(e.nx,0,e.ny);I.push(vi,vi+1,vi+2,vi,vi+2,vi+3);vi+=4;
   if(mode==='fac'){const a=-Math.atan2(uy,ux),bw=e.l/nb,nf=Math.floor((y1-y0)/10.5+.2);
    for(let b=0;b<nb;b++){const t=(b+.5)*bw,x=sx+ux*t+e.nx*.55,y=sy+uy*t+e.ny*.55;for(let f=0;f<nf;f++)DET.sill.push([x,y0+f*10.5+2.45,y,a,bw*.62])}
    DET.corn.push([sx+ux*e.l/2+e.nx*.8,y1+.55,sy+uy*e.l/2+e.ny*.8,a,e.l+1.6]);DET.band.push([sx+ux*e.l/2+e.nx*.5,y0+.1,sy+uy*e.l/2+e.ny*.5,a,e.l+.8])}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);return g};
 /* obra en Andrés Isasi: estructura de hormigón, andamio, valla roja y grúa torre */
 const obra=pp=>{let hb=1e9,x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let i=0;i<pp.length;i+=2){hb=Math.min(hb,HT(pp[i],pp[i+1]));x0=Math.min(x0,pp[i]);x1=Math.max(x1,pp[i]);y0=Math.min(y0,pp[i+1]);y1=Math.max(y1,pp[i+1])}
  const pts=[];for(let i=0;i<pp.length-2;i+=2)pts.push(new THREE.Vector2(pp[i],-pp[i+1]));const shp=new THREE.Shape(pts),con=L('#b9b6ae'),nf=6;
  for(let f=0;f<=nf;f++){const g=new THREE.ExtrudeGeometry(shp,{depth:.9,bevelEnabled:false});g.rotateX(-Math.PI/2);g.translate(0,hb+f*10.5,0);scene.add(new THREE.Mesh(g,con))}
  const cols=[];for(let x=x0+6;x<x1;x+=18)for(let y=y0+6;y<y1;y+=18)if(inPoly(x,y,pp))cols.push([x,y]);
  const cm=new THREE.InstancedMesh(new THREE.BoxGeometry(1.6,nf*10.5,1.6),con,cols.length),m4=new THREE.Matrix4();cols.forEach((c,i)=>{m4.makeTranslation(c[0],hb+nf*5.25,c[1]);cm.setMatrixAt(i,m4)});scene.add(cm);
  /* andamio en la fachada a la calle (la más al sur) */
  let best=0,bi=0;for(let i=0;i<pp.length-2;i+=2){const e=edgeOut(pp,i);const sc=e.ny*e.l;if(sc>best){best=sc;bi=i}}const e=edgeOut(pp,bi),pipes=[],planks=[];
  for(let t=0;t<=e.l;t+=6){const x=e.ax+e.ux*t+e.nx*3,y=e.ay+e.uy*t+e.ny*3;pipes.push([x,hb+nf*5.25+4,y,.3,nf*10.5+8,.3]);const x2=x+e.nx*4,y2=y+e.ny*4;pipes.push([x2,hb+nf*5.25+4,y2,.3,nf*10.5+8,.3])}
  for(let f=1;f<=nf+.5;f++){const cx=e.ax+e.ux*e.l/2+e.nx*5,cy=e.ay+e.uy*e.l/2+e.ny*5;planks.push([cx,hb+f*10.5,cy,e.l,.4,4]);pipes.push([cx+e.nx*2,hb+f*10.5+3.5,cy+e.ny*2,e.l,.3,.3])}
  const a=-Math.atan2(e.uy,e.ux),q4=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),a),s4=new THREE.Vector3(),v4=new THREE.Vector3();
  const inst=(arr,col)=>{const im=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),L(col),arr.length);arr.forEach((b,i)=>{m4.compose(v4.set(b[0],b[1],b[2]),q4,s4.set(b[3],b[4],b[5]));im.setMatrixAt(i,m4)});scene.add(im)};inst(pipes,'#8d949a');inst(planks,'#b0874f');
  /* valla roja y gris de chapa ondulada a lo largo de la acera */
  const ft=document.createElement('canvas');ft.width=64;ft.height=64;{const q=ft.getContext('2d');for(let y=0;y<64;y+=4){q.fillStyle=y<38?(y%8?'#c8202f':'#e2414c'):(y%8?'#9aa0a5':'#c3c8cc');q.fillRect(0,y,64,4)}}
  const fm=new THREE.MeshLambertMaterial({map:new THREE.CanvasTexture(ft)}),fn=Math.max(1,Math.round(e.l/6));const fim=new THREE.InstancedMesh(new THREE.BoxGeometry(6,7,.3),fm,fn);
  for(let j=0;j<fn;j++){const t=(j+.5)*e.l/fn,x=e.ax+e.ux*t+e.nx*11,y=e.ay+e.uy*t+e.ny*11;m4.compose(v4.set(x,HT(x,y)+3.5,y),q4,s4.set(1,1,1));fim.setMatrixAt(j,m4);for(let d=-3;d<=3;d+=MC){const k2=((y+e.uy*d)/MC|0)*MW+((x+e.ux*d)/MC|0);if(k2>=0&&k2<mask.length)mask[k2]=0}}scene.add(fim);
  /* grúa torre azul */
  const gx=(x0+x1)/2+20,gy=(y0+y1)/2,gh=HT(gx,gy),lat=document.createElement('canvas');lat.width=lat.height=64;{const q=lat.getContext('2d');q.strokeStyle='#2c6fd1';q.lineWidth=5;q.strokeRect(2,2,60,60);q.beginPath();q.moveTo(2,2);q.lineTo(62,62);q.moveTo(62,2);q.lineTo(2,62);q.stroke()}
  const lt=new THREE.CanvasTexture(lat);lt.wrapS=lt.wrapT=THREE.RepeatWrapping;const latM=n=>{const t=lt.clone();t.needsUpdate=true;t.repeat.set(1,n);return new THREE.MeshLambertMaterial({map:t,transparent:true,alphaTest:.5,side:THREE.DoubleSide})};
  const H=100,mast=new THREE.Mesh(new THREE.BoxGeometry(3.2,H,3.2),latM(H/3.2));mast.position.set(gx,gh+H/2,gy);scene.add(mast);
  const jt=lt.clone();jt.needsUpdate=true;jt.repeat.set(24,1);const jm=new THREE.MeshLambertMaterial({map:jt,transparent:true,alphaTest:.5,side:THREE.DoubleSide});
  const jib=new THREE.Mesh(new THREE.BoxGeometry(80,2.6,2.6),jm);jib.position.set(gx+28,gh+H+1.3,gy);scene.add(jib);
  const cw=new THREE.Mesh(new THREE.BoxGeometry(6,4,3.6),L('#9a968f'));cw.position.set(gx-14,gh+H,gy);scene.add(cw);const cab=new THREE.Mesh(new THREE.BoxGeometry(3.6,3,3.6),L('#f2c400'));cab.position.set(gx+1,gh+H-2,gy+3);scene.add(cab);
  const top=new THREE.Mesh(new THREE.ConeGeometry(1.8,8,4),L('#2c6fd1'));top.position.set(gx,gh+H+6,gy);scene.add(top);
  const cable=new THREE.Mesh(new THREE.BoxGeometry(.15,40,.15),L('#222'));cable.position.set(gx+40,gh+H-20,gy);scene.add(cable);const hook=new THREE.Mesh(new THREE.BoxGeometry(2,1.2,2),L('#f2c400'));hook.position.set(gx+40,gh+H-40,gy);scene.add(hook)};
 /* plantas reales del Catastro de Bizkaia: cada portal con su forma y su número de plantas */
 const CAT=(D.cat||[]).filter(c=>c.f>0&&c.p.length>=8).map(c=>{let x=0,y=0;const n=c.p.length/2-1;for(let i=0;i<c.p.length-2;i+=2){x+=c.p[i];y+=c.p[i+1]}return {f:c.f,u:c.u,p:c.p,cx:x/n,cy:y/n}});
 const MEDI=new THREE.MeshLambertMaterial({color:'#b8aa98',side:THREE.DoubleSide}),MB=new Map(),mbPush=(m,g,cx,cy)=>{const key=m.uuid+'|'+Math.floor(cx/700)+'|'+Math.floor(cy/700);let b=MB.get(key);if(!b){b={m,g:[]};MB.set(key,b)}b.g.push(g)};
 const caps=g=>{const gr=g.groups[0],o=new THREE.BufferGeometry();for(const a of ['position','normal','uv']){const at=g.attributes[a];o.setAttribute(a,new THREE.Float32BufferAttribute(at.array.slice(gr.start*at.itemSize,(gr.start+gr.count)*at.itemSize),at.itemSize))}return o};
 const CG=new Map();for(const c of CAT){const k=Math.floor(c.cx/100)+'|'+Math.floor(c.cy/100);if(!CG.has(k))CG.set(k,[]);CG.get(k).push(c)}
 const BL=[];for(const p of D.polys){if(p.k!=='b')continue;let cx=0,cy=0;const n=p.p.length/2-1;let bx0=1e9,bx1=-1e9,by0=1e9,by1=-1e9;for(let i=0;i<p.p.length-2;i+=2){cx+=p.p[i];cy+=p.p[i+1];bx0=Math.min(bx0,p.p[i]);bx1=Math.max(bx1,p.p[i]);by0=Math.min(by0,p.p[i+1]);by1=Math.max(by1,p.p[i+1])}cx/=n;cy/=n;
  const parts=[];for(let gx=Math.floor(bx0/100);gx<=Math.floor(bx1/100);gx++)for(let gy=Math.floor(by0/100);gy<=Math.floor(by1/100);gy++)for(const c of CG.get(gx+'|'+gy)||[])if(inPoly(c.cx,c.cy,p.p))parts.push(c);const special=g22At(cx,cy)||AMZ&&(Math.hypot(cx-pc[0],cy-pc[1])<500||Math.hypot(cx-1629,cy-1665)<30)||n>24;
  if(!parts.length||special){BL.push(parts.length?Object.assign({},p,{cf:Math.max(...parts.map(c=>c.f))}):p);continue}
  for(const c of parts)BL.push({k:'b',p:c.p,cf:c.f,cat:1,u:c.u,sib:parts,me:c})}
 /* cota real de cada portal: LiDAR si cuadra con las plantas del Catastro; si no (edificio posterior a 2017), las plantas */
 for(const p of BL){if(!p.cat)continue;let hb=1e9,ht=-1e9;const EV=[];for(let i=0;i<p.p.length-2;i+=2){const e=HT(p.p[i],p.p[i+1]);EV.push(e);hb=Math.min(hb,e);ht=Math.max(ht,e)}if(EV.length>12&&ht-hb>14){EV.sort((a,b)=>a-b);ht=EV[Math.floor(EV.length*.7)]}const base=hb-.5+(ht-hb),catTop=base+12+(p.cf-1)*10.5;
  let lr=lidRoof(p.p);if(lr&&(Math.abs(lr.T-catTop)>28||lr.T<base+6))lr=null;p.lr=lr;p.me.top=lr?Math.max(lr.T,base+12.5):catTop}
 /* fachada según la época y el uso del Catastro: anterior a 1945 revoco con miradores de madera, desarrollismo de ladrillo, años 80-90 y obra reciente */
 /* edificios singulares con fachada propia: Torre Iberdrola (muro cortina de vidrio) y Universidad Literaria de Deusto (piedra) */
 /* Palacio Euskalduna: acero oscuro oxidado en planchas, como el casco de un barco, con pocos huecos cuadrados */
 facades.eusk=hiTex(q=>{q.scale(2,2);q.fillStyle='#4b4540';q.fillRect(0,0,512,256);let sd=7;const r=()=>(sd=sd*16807%2147483647)/2147483647;
  for(let i=0;i<260;i++){q.fillStyle=`rgba(${120+r()*60|0},${60+r()*30|0},${30+r()*20|0},${.05+r()*.12})`;const x=r()*512;q.fillRect(x,r()*256,2+r()*5,20+r()*90)}
  q.strokeStyle='rgba(20,18,16,.55)';q.lineWidth=1.2;for(let y=0;y<256;y+=32){q.beginPath();q.moveTo(0,y);q.lineTo(512,y);q.stroke();for(let x=(y/32%2)*40;x<512;x+=80){q.beginPath();q.moveTo(x,y);q.lineTo(x,y+32);q.stroke()}}
  for(let i=0;i<5;i++){const x=20+r()*460|0,y=20+r()*200|0;q.fillStyle='#1f2a30';q.fillRect(x,y,22,22);q.fillStyle='rgba(160,190,200,.35)';q.fillRect(x+2,y+2,9,18)}},1/64,1/40,1024,512);
 /* Teatro Arriaga y Bellas Artes: piedra clara, almohadillado, ventanas altas con frontón y pilastras */
 facades.clas=hiTex(q=>{q.scale(2,2);q.fillStyle='#e4d9c2';q.fillRect(0,0,512,256);const wp=photoPat(q,'pW',.05);if(wp){q.globalAlpha=.45;q.fillStyle=wp;q.fillRect(0,0,512,256);q.globalAlpha=1}
  q.fillStyle='rgba(110,95,70,.14)';for(let y=0;y<256;y+=12)q.fillRect(0,y,512,1);
  for(let bx=0;bx<4;bx++){const X=bx*128;q.fillStyle='#efe6d2';q.fillRect(X,0,16,256);q.fillStyle='rgba(0,0,0,.13)';q.fillRect(X+16,0,2,256);
   for(let fy=0;fy<2;fy++){const y=fy*128,wx=X+46,wy=y+34,ww=38,wh=72;q.fillStyle='#d6cab0';q.fillRect(wx-7,wy-6,ww+14,wh+14);
    const g=q.createLinearGradient(0,wy,0,wy+wh);g.addColorStop(0,'#8fa3ad');g.addColorStop(1,'#2d3840');q.fillStyle=g;q.fillRect(wx,wy,ww,wh);q.strokeStyle='#eee6d4';q.lineWidth=2;q.strokeRect(wx,wy,ww,wh);q.beginPath();q.moveTo(wx+ww/2,wy);q.lineTo(wx+ww/2,wy+wh);q.moveTo(wx,wy+22);q.lineTo(wx+ww,wy+22);q.stroke();
    q.fillStyle='#ddd1b8';if((bx+fy)%2){q.beginPath();q.moveTo(wx-10,wy-8);q.lineTo(wx+ww/2,wy-24);q.lineTo(wx+ww+10,wy-8);q.fill()}else{q.beginPath();q.arc(wx+ww/2,wy-6,ww/2+9,Math.PI,0);q.fill()}
    q.fillStyle='rgba(0,0,0,.2)';q.fillRect(wx-10,wy-8,ww+20,2);q.fillStyle='#d9ccb2';q.fillRect(X,y+120,128,6);q.fillStyle='rgba(0,0,0,.2)';q.fillRect(X,y+126,128,2)}}},1/48,1/21,1024,512);
 LMB.clas=hiTex(q=>{q.scale(2,2);q.fillStyle='#d8ccb1';q.fillRect(0,0,512,256);q.fillStyle='rgba(90,75,55,.25)';for(let y=0;y<256;y+=22)q.fillRect(0,y,512,2);
  for(let bx=0;bx<4;bx++){const cx=bx*128+64;q.fillStyle='#2e353a';q.beginPath();q.moveTo(cx-30,256);q.lineTo(cx-30,120);q.arc(cx,120,30,Math.PI,0);q.lineTo(cx+30,256);q.fill();q.strokeStyle='#eee4ce';q.lineWidth=5;q.beginPath();q.arc(cx,120,33,Math.PI,0);q.stroke()}},1/48,1/12,1024,512);
 /* El Corte Inglés: paneles de piedra beige casi ciegos, con bandas horizontales; escaparates en la planta baja */
 facades.eci=hiTex(q=>{q.scale(2,2);q.fillStyle='#d9ccb4';q.fillRect(0,0,512,256);const wp=photoPat(q,'pW',.05);if(wp){q.globalAlpha=.35;q.fillStyle=wp;q.fillRect(0,0,512,256);q.globalAlpha=1}
  q.fillStyle='rgba(90,80,60,.22)';for(let y=0;y<256;y+=64)q.fillRect(0,y,512,3);for(let x=0;x<512;x+=64)q.fillRect(x,0,1,256)},1/64,1/42,1024,512);
 LMB.eci=hiTex(q=>{q.scale(2,2);q.fillStyle='#cfc2a8';q.fillRect(0,0,512,256);for(let bx=0;bx<4;bx++){const X=bx*128+10;const g=q.createLinearGradient(0,40,0,240);g.addColorStop(0,'#5d6d76');g.addColorStop(1,'#1d262b');q.fillStyle=g;q.fillRect(X,44,108,212);
  q.fillStyle='rgba(255,240,210,.18)';q.fillRect(X+8,120,92,80)}q.fillStyle='#1f6b3a';q.fillRect(0,14,512,20)},1/48,1/12,1024,512);
 LMB.eusk=facades.eusk;
 const LMK=[{x:2196,y:-3893,r:70,st:'glass'},{x:2491,y:-4994,r:240,st:'lit'},{x:586,y:-3564,r:130,st:'eusk'},{x:6252,y:-480,r:60,st:'clas'},{x:2319,y:-2961,r:60,st:'clas'},{x:4875,y:-1320,r:150,st:'eci'}],lmAt=(x,y)=>{for(const l of LMK)if(Math.hypot(x-l.x,y-l.y)<l.r)return l.st;return null};
 const GVS=[];for(const r of D.roads)if(r.n==='On Diego Lopez Haroko kale nagusia'){for(let i=0;i<r.i.length-1;i++)GVS.push([D.nodes[2*r.i[i]],D.nodes[2*r.i[i]+1],D.nodes[2*r.i[i+1]],D.nodes[2*r.i[i+1]+1],r.w])}
 const onGV=(pp)=>{if(!GVS.length)return false;for(let i=0;i<pp.length-2;i+=2){const x=pp[i],y=pp[i+1];for(const [ax,ay,bx,by,w] of GVS){const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/l));if(Math.hypot(x-ax-dx*t,y-ay-dy*t)<w/2+48)return true}}return false};
 /* color real medido en fotos de Mapillary: elige el tipo de fachada más parecido y ajusta el tono */
 const FCG=new Map();for(const f of (D.fcol||[])){const k=Math.floor(f[0]/40)+'|'+Math.floor(f[1]/40);if(!FCG.has(k))FCG.set(k,[]);FCG.get(k).push(f)}
 const FREF={b1:[225,190,140],b2:[230,215,190],b3:[215,150,130],b4:[150,80,60],b5:[190,150,100],b6:[110,80,65],b8:[235,235,230],b9:[195,195,190]};
 const fcolAt=(x,y)=>{let best=null,bd=14;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const f of FCG.get((Math.floor(x/40)+i)+'|'+(Math.floor(y/40)+j))||[]){const d=Math.hypot(f[0]-x,f[1]-y);if(d<bd){bd=d;best=f}}if(!best)return null;
  const [r,g,b]=[best[2],best[3],best[4]],mx=Math.max(r,g,b),mn=Math.min(r,g,b),v=mx/255,sat=mx?(mx-mn)/mx:0;let h=0;if(mx>mn){h=mx===r?((g-b)/(mx-mn))%6:mx===g?(b-r)/(mx-mn)+2:(r-g)/(mx-mn)+4;h*=60;if(h<0)h+=360}
  let st=sat<.15?(v>.7?'b8':v>.45?'b9':'b6'):(h<22||h>340)?(v<.55?'b4':'b3'):h<50?(sat>.3?(v<.65?'b5':'b1'):'b2'):'b8';const R=FREF[st],t=[r/R[0],g/R[1],b/R[2]].map(q=>1+(Math.max(.7,Math.min(1.3,q))-1)*.6);return {st,t}};
 const FVC={},facVC=st=>{if(!FVC[st]){FVC[st]=facades[st].clone();FVC[st].vertexColors=true}return FVC[st]};
 const eraStyle=(c,k)=>{if(c.u==='ind'||c.u==='off'||c.u==='pub')return ['b9','ai1','nb'][k%3];const y=c.y;return y<1945?['b1','b2','b3','b1'][k%4]:y<1980?['b4','b5','b6','b4','b5'][k%5]:y<2000?['b7','b5','b2'][k%3]:['b8','b9','b8'][k%3]};
 let k=0;for(const p of BL){if(p.k!=='b')continue;const pts=[];for(let i=0;i<p.p.length-2;i+=2)pts.push(new THREE.Vector2(p.p[i],-p.p[i+1]));if(pts.length<3)continue;
  let cxp=0,cyp=0;for(const v of pts){cxp+=v.x;cyp-=v.y}cxp/=pts.length;cyp/=pts.length;
  const ds=pts.map(v=>Math.hypot(v.x-cxp,-v.y-cyp)),rm=ds.reduce((a,b)=>a+b,0)/ds.length,sd=Math.sqrt(ds.reduce((a,b)=>a+(b-rm)**2,0)/ds.length);
  if(AMZ&&cxp>0&&cxp<2977&&cyp>0&&cyp<2132&&pts.length>24&&rm>70&&sd/rm<.15){bullring(cxp,cyp,rm);k++;continue}
  if(AMZ&&Math.hypot(cxp-1629,cyp-1665)<30){obra(p.p);k++;continue}
  if(AMZ&&cxp>3240&&cxp<4010&&cyp>-4360&&cyp<-3950&&p.p.length>40){if(!GUGDONE){GUGDONE=1;guggenheim(p.p)}k++;continue}
  if(AMZ&&GUGDONE&&cxp>3240&&cxp<4010&&cyp>-4360&&cyp<-3950){k++;continue}
  if(ZONE==='bilbao'&&Math.hypot(cxp+877,cyp+2440)<220){if(!SMDONE&&!p.cat&&p.p.length>40){SMDONE=1;try{sanMames(p.p)}catch(e){console.warn('sanMames',e)}}k++;continue}
  const isAl=!p.cat&&(()=>{const al=(D.pois||[]).find(q=>/^la alh[oó]ndiga$/i.test(q.n));if(!al)return false;for(let i=0;i<p.p.length-2;i+=2){const ax=p.p[i],ay=p.p[i+1],dx=p.p[i+2]-ax,dy=p.p[i+3]-ay,l2=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((al.x-ax)*dx+(al.y-ay)*dy)/l2));if(Math.hypot(al.x-ax-dx*t,al.y-ay-dy*t)<12)return true}return false})();
  const sp=p.cat?null:g22At(cxp,cyp),near=AMZ&&!p.cat&&!sp&&Math.hypot(cxp-pc[0],cyp-pc[1])<500,floors=sp?sp.f:isAl?10:p.cf?(near?Math.max(2,p.cf-3):p.cf):near?9+((k*7)%5):inAI(cxp,cyp)&&k%3===1?3:6+((k*3)%3),H0=12;let h=H0+(floors-1)*10.5;
  let lm=lmAt(cxp,cyp)||(!sp&&onGV(p.p)&&!(p.me&&p.me.y>1990)?'gv':null),style=lm?lm:sp?sp.st:isAl?'alh':near?'t0':inAI(cxp,cyp)?['ai1','ai2','ai3'][k%3]:inCD(cxp,cyp)?['cd1','cd2','cd1','cd3'][k%4]:inGZ(cxp,cyp)?['c1','c2','c3','c1','c2','c3','c2'][k%7]:p.me&&p.me.y?eraStyle(p.me,k):['o1','o2','o1','o3','o1'][k%5],roof=(near||sp)?flat[k%flat.length]:tiles[k%tiles.length];
  const mcol=(!lm&&!sp&&!isAl&&!near&&!inAI(cxp,cyp)&&!inCD(cxp,cyp)&&!inGZ(cxp,cyp))?fcolAt(cxp,cyp):null;if(mcol)style=mcol.st;
  let hb=1e9,ht=-1e9;const EV=[];for(const v of pts){const e=HT(v.x,-v.y);EV.push(e);hb=Math.min(hb,e);ht=Math.max(ht,e)}if(EV.length>12&&ht-hb>14){EV.sort((a,b)=>a-b);ht=EV[Math.floor(EV.length*.7)]}const ex=ht-hb;if(!lm&&!sp&&!isAl&&!near)BSIG.push([p.p,hb-.5+ex+H0]);if(p.me&&p.me.top)h=Math.max(H0+.5,p.me.top-(hb-.5+ex));
  const shp=new THREE.Shape(pts),g0=new THREE.ExtrudeGeometry(shp,{depth:H0+ex,bevelEnabled:false});g0.rotateX(-Math.PI/2);g0.translate(0,hb-.5,0);const classic=!sp&&!isAl&&!near,baseM=lm&&LMB[lm]?LMB[lm]:sp&&sp.base?sp.base:near&&!isAl?portico:inAI(cxp,cyp)?aiShops[k%2]:inCD(cxp,cyp)?cdShops[k%3]:inGZ(cxp,cyp)?gzShops[k%4]:shops[k%shops.length];
  const nbAt=e=>{if(!p.sib)return null;const mx=e.ax+e.ux*e.l/2+e.nx*1.5,my=e.ay+e.uy*e.l/2+e.ny*1.5;for(const o of p.sib)if(o!==p.me&&inPoly(mx,my,o.p))return o;return null};
  if(classic){mbPush(h-H0>2?roof:ORTO,caps(g0),cxp,cyp);mbPush(baseM,wallGeo(p.p,0,H0,'base',nbAt),cxp,cyp);
   if(p.sib){const P=[],N=[],U=[],own=hb-.5+ex+h;for(let i=0;i<p.p.length-2;i+=2){const e=edgeOut(p.p,i);if(e.l<1.5)continue;const o=nbAt(e);if(!o)continue;const oh=o.top||0;if(oh>=own-.5)continue;
     const gl=Math.min(HT(e.ax+e.nx*3,e.ay+e.ny*3),HT(e.ax+e.ux*e.l+e.nx*3,e.ay+e.uy*e.l+e.ny*3))-.5,y0=Math.max(hb-.5,oh),y1=own,bx=e.ax+e.ux*e.l,by=e.ay+e.uy*e.l;
     P.push(e.ax,y0,e.ay, bx,y0,by, bx,y1,by, e.ax,y0,e.ay, bx,y1,by, e.ax,y1,e.ay);for(let q=0;q<6;q++)N.push(e.nx,0,e.ny);U.push(0,0,e.l/40,0,e.l/40,(y1-y0)/40,0,0,e.l/40,(y1-y0)/40,0,(y1-y0)/40)}
    if(P.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));mbPush(MEDI,g,cxp,cyp)}}}else scene.add(new THREE.Mesh(g0,[roof,baseM]));
  if(lm==='lit'){h=H0+3*11.5;if(p.me)p.me.top=hb-.5+ex+h;p.lr=null}
  if(lm==='lit'&&!LITDONE&&pts.length>8){LITDONE=1;try{litCentral(p.p,hb-.5+ex,h)}catch(e){console.warn(e)}}
  const g1=new THREE.ExtrudeGeometry(shp,{depth:h-H0,bevelEnabled:false});g1.rotateX(-Math.PI/2);g1.translate(0,H0+ex+hb-.5,0);if(classic){if(p.lr&&p.lr.pitched){const rg=roofMesh(p.lr,p.p,nbAt);if(rg)mbPush(ORTO,rg,cxp,cyp)}if(h-H0>2){mbPush(ORTO,caps(g1),cxp,cyp);(()=>{const wg=wallGeo(p.p,hb-.5+ex+h,H0,'fac',nbAt);if(mcol){const n=wg.attributes.position.count,c=new Float32Array(n*3);for(let q=0;q<n;q++){c[3*q]=mcol.t[0];c[3*q+1]=mcol.t[1];c[3*q+2]=mcol.t[2]}wg.setAttribute('color',new THREE.BufferAttribute(c,3));mbPush(facVC(style),wg,cxp,cyp)}else mbPush(facades[style],wg,cxp,cyp)})()}}else scene.add(new THREE.Mesh(g1,[roof,facades[style]]));if(isAl)ALB={hb,ex,h};if(sp)(sp.kind==='w'||sp.kind==='t'?g22Extra:sp.kind==='c11'||sp.kind==='curv'?casExtra:g47Extra)(sp,p.p,hb,ex,h,H0);
  if(near&&!isAl){const yTop=hb-.5+H0+ex,yRoof=hb-.5+ex+h,pgeo=boxUV(22,Math.max(4,yRoof-yTop-3),2.6),pm=[];
   for(let i=0;i<p.p.length-2;i+=2){const ax=p.p[i],ay=p.p[i+1],dx=p.p[i+2]-ax,dy=p.p[i+3]-ay,Ll=Math.hypot(dx,dy);if(Ll<14)continue;const ux=dx/Ll,uy=dy/Ll,ang=Math.atan2(uy,ux);let nx=-uy,ny=ux;if(inPoly(ax+dx/2+nx*2,ay+dy/2+ny*2,p.p)){nx=-nx;ny=-ny}
    for(let t=6;t<Ll-3;t+=12){const x=ax+ux*t+nx*2.4,y=ay+uy*t+ny*2.4;COLS.push([x,y,HT(x,y),yTop])}
    BEAMS.push([ax+dx/2+nx*2.4,ay+dy/2+ny*2.4,yTop-.7,Ll,ang]);
    if(Ll>=30){const n=Math.floor(Ll/24),st=(Ll-n*24)/2;for(let j=0;j<n;j++)if((j+k)%2===0){const t=st+j*24+12;pm.push([ax+ux*t+nx*1.1,ay+uy*t+ny*1.1,ang,nx,ny])}}}
   if(pm.length){const im=new THREE.InstancedMesh(pgeo,brickVol,pm.length),Mx=new THREE.Matrix4(),Qx=new THREE.Quaternion(),Yv=new THREE.Vector3(0,1,0),one=new THREE.Vector3(1,1,1);
    pm.forEach((q,i)=>{Qx.setFromAxisAngle(Yv,-q[2]);Mx.compose(new THREE.Vector3(q[0],yTop+Math.max(4,yRoof-yTop-3)/2,q[1]),Qx,one);im.setMatrixAt(i,Mx)});scene.add(im);
    const nf=Math.max(0,Math.floor((yRoof-yTop-4)/10.5)),bal=new THREE.InstancedMesh(new THREE.BoxGeometry(7.5,3,2.4),new THREE.MeshLambertMaterial({color:'#aab2b7',transparent:true,opacity:.85}),pm.length*nf);let bi=0;
    for(const q of pm)for(let f=0;f<nf;f++){Qx.setFromAxisAngle(Yv,-q[2]);Mx.compose(new THREE.Vector3(q[0]+q[3]*2.5,yTop+f*10.5+1.6,q[1]+q[4]*2.5),Qx,one);bal.setMatrixAt(bi++,Mx)}if(bi)scene.add(bal)}}
  if(near){let yb2=h+ex+hb-.5;for(const [sc,dep] of (isAl?[[.78,9]]:[[.86,21],[.7,10.5]])){const inner=pts.map(v=>new THREE.Vector2(cxp+(v.x-cxp)*sc,-cyp+(v.y+cyp)*sc)),g2=new THREE.ExtrudeGeometry(new THREE.Shape(inner),{depth:dep,bevelEnabled:false});g2.rotateX(-Math.PI/2);g2.translate(0,yb2,0);scene.add(new THREE.Mesh(g2,[roof,isAl?plain:facades.t0]));yb2+=dep}
   if(inPoly(cxp,cyp,p.p)){const m=new THREE.Mesh(new THREE.BoxGeometry(9,4,6),machine);m.position.set(cxp,yb2+2,cyp);scene.add(m)}}
  k++}
 for(const b of MB.values()){const idx=b.g.filter(g=>g.index),non=b.g.filter(g=>!g.index);for(const L2 of [idx,non]){if(!L2.length)continue;const mg=THREE.BufferGeometryUtils.mergeGeometries(L2,false);if(mg){const ms=new THREE.Mesh(mg,b.m);scene.add(ms);addCull(ms)}}}
 /* alféizares de piedra, imposta sobre los bajos y cornisa en lo alto, todos en una sola tirada por tipo */
 {const mk=(arr,h,d,col,fr)=>{if(!arr.length)return;const m4=new THREE.Matrix4(),q4=new THREE.Quaternion(),v4=new THREE.Vector3(),s4=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
   const ch=new Map();for(const a of arr){const k=Math.floor(a[0]/300)+'|'+Math.floor(a[2]/300);if(!ch.has(k))ch.set(k,[]);ch.get(k).push(a)}const geo=new THREE.BoxGeometry(1,h,d),mat=L(col);for(const A of ch.values()){const im=new THREE.InstancedMesh(geo,mat,A.length);im.userData.ch=true;A.forEach((a,i)=>{q4.setFromAxisAngle(up,a[3]);m4.compose(v4.set(a[0],a[1],a[2]),q4,s4.set(a[4],1,1));im.setMatrixAt(i,m4)});im.receiveShadow=true;im.computeBoundingSphere();scene.add(im);addCull(im,fr)}};
  mk(DET.sill,.45,1.1,'#e7e1d4',450);mk(DET.band,.9,1.1,'#d8d0c0',800);mk(DET.corn,1.3,2,'#cfc6b4',900)}
 {const cm=L('#f1f0ec'),Mx=new THREE.Matrix4(),Qx=new THREE.Quaternion(),Yv=new THREE.Vector3(0,1,0);
  if(COLS.length){const im=new THREE.InstancedMesh(new THREE.BoxGeometry(1.7,1,1.7),cm,COLS.length);COLS.forEach((c,i)=>{const hh=Math.max(1,c[3]-c[2]);Mx.makeScale(1,hh,1);Mx.setPosition(c[0],c[2]+hh/2,c[1]);im.setMatrixAt(i,Mx)});scene.add(im)}
  if(BEAMS.length){const im=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),cm,BEAMS.length);BEAMS.forEach((b,i)=>{Qx.setFromAxisAngle(Yv,-b[4]);Mx.compose(new THREE.Vector3(b[0],b[2],b[1]),Qx,new THREE.Vector3(b[3]+1,1.4,1.4));im.setMatrixAt(i,Mx)});scene.add(im)}}
 let ws=99;const wr=()=>(ws=ws*16807%2147483647)/2147483647;const tp=[];
 for(const p of D.polys){if(p.k!=='g')continue;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(let i=0;i<p.p.length;i+=2){x0=Math.min(x0,p.p[i]);x1=Math.max(x1,p.p[i]);y0=Math.min(y0,p.p[i+1]);y1=Math.max(y1,p.p[i+1])}
  const n=Math.min(60,(x1-x0)*(y1-y0)/4000|0);for(let i=0;i<n*3;i++){const x=x0+wr()*(x1-x0),y=y0+wr()*(y1-y0);if(inPoly(x,y,p.p)&&cellAt(x,y)===3)tp.push([x,y,.8+wr()*.7])}}
 const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),S=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
 const lamps=[],lamps2=[],bols=[],benches=[];
 const along=(pts,step,off,fn,st)=>{let acc=st??step/2;for(let i=0;i<pts.length-2;i+=2){const ax=pts[i],ay=pts[i+1],dx=pts[i+2]-ax,dy=pts[i+3]-ay,l=Math.hypot(dx,dy);if(l<1)continue;const ux=dx/l,uy=dy/l;
  for(;acc<l;acc+=step)for(const s of [-1,1])fn(ax+ux*acc-uy*off*s,ay+uy*acc+ux*off*s,Math.atan2(uy,ux));acc-=l}};
 for(const p of D.paths)if(p.t==='pe'||(p.t==='fo'&&wr()<.5))along(p.p,p.t==='pe'?22:30,p.w/2+3,(x,y,a)=>{if(walkable(cellAt(x,y))&&tp.length<1400)tp.push([x,y,.85+wr()*.3]);if(p.t==='pe'&&wr()<.12&&walkable(cellAt(x,y)))benches.push([x,y,a])});
 for(const r of D.roads){const P=rpts(r),old=P.length&&P[0]>=0&&P[0]<=2977&&P[1]>=0&&P[1]<=2132;along(P,old?64:110,r.w/2+5,(x,y,a)=>{if(walkable(cellAt(x,y)))(inGZ(x,y)?lamps2:lamps).push([x,y,a])})}
 /* bolardos negros en el bordillo de Gordóniz y alrededores */
 for(const r of D.roads)along(rpts(r),9,r.w/2+2.5,(x,y)=>{if(inGZ(x,y)&&walkable(cellAt(x,y)))bols.push([x,y])});
 if(AMZ)for(const q of [[1240,352,.96],[1278,286,.96],[1286,362,0],[1306,330,1.57]])lamps2.push(q);
 for(const r of D.roads)if(/Calixto/.test(r.n))along(rpts(r),30,r.w/2+3,(x,y)=>{if(walkable(cellAt(x,y))&&inCD(x,y))tp.push([x,y,.62+wr()*.12])},12);
 /* plátanos de sombra en las aceras, entre farola y farola */
 for(const r of D.roads)if(r.w>=26)along(rpts(r),64,r.w/2+5,(x,y)=>{if(walkable(cellAt(x,y))&&tp.length<2600)tp.push([x,y,.9+wr()*.35])},0);
 /* filas de contenedores en el cordón de aparcamiento */
 const bins=[];
 if(false)for(const r of D.roads)if(r.w>=24)along(rpts(r),150,r.w/2-4,(x,y,a)=>{if(wr()<.55)return;const n=3+(wr()*3|0);
  for(let j=0;j<n;j++){const d=(j-(n-1)/2)*7,bx=x+Math.cos(a)*d,by=y+Math.sin(a)*d;if(cellAt(bx,by)===1)bins.push([bx,by,a,j])}},75);
 {const body=new THREE.InstancedMesh(new THREE.BoxGeometry(6.4,5.2,5),L('#ffffff'),bins.length),lid=new THREE.InstancedMesh(new THREE.BoxGeometry(6.8,.7,5.4),L('#ffffff'),bins.length);
  const bc=['#2f6b3f','#2a2d30','#2f6b3f','#2a2d30','#3b3f44'],lc=['#2f6b3f','#d9b21e','#2f6b3f','#3a6fc2','#7a5a3a'],C=new THREE.Color();
  bins.forEach((b,i)=>{Q.setFromAxisAngle(UP,-b[2]);M.compose(V.set(b[0],HT(b[0],b[1])+2.6,b[1]),Q,S.set(1,1,1));body.setMatrixAt(i,M);body.setColorAt(i,C.set(bc[b[3]%5]));
   M.compose(V.set(b[0],HT(b[0],b[1])+5.5,b[1]),Q,S.set(1,1,1));lid.setMatrixAt(i,M);lid.setColorAt(i,C.set(lc[b[3]%5]))});
  if(bins.length)scene.add(body,lid)}
 /* árboles: tronco con ramas y copa de varias masas irregulares, con sombreado por vértice y variación de tono por árbol */
 const merge=gs=>{let n=0;const parts=gs.map(g=>{g=g.index?g.toNonIndexed():g;n+=g.attributes.position.count;return g});const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2),C=new Float32Array(n*3);let o=0;
  for(const g of parts){const c=g.attributes.position.count;P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);U.set(g.attributes.uv.array,o*2);if(g.attributes.color)C.set(g.attributes.color.array,o*3);else C.fill(1,o*3,(o+c)*3);o+=c}
  const m=new THREE.BufferGeometry();m.setAttribute('position',new THREE.BufferAttribute(P,3));m.setAttribute('normal',new THREE.BufferAttribute(N,3));m.setAttribute('uv',new THREE.BufferAttribute(U,2));m.setAttribute('color',new THREE.BufferAttribute(C,3));return m};
 let rs=7;const rr=()=>(rs=rs*16807%2147483647)/2147483647;
 const blob=(r,det,x,y,z,sy)=>{const g=new THREE.IcosahedronGeometry(r,det),pa=g.attributes.position,col=new Float32Array(pa.count*3);
  for(let i=0;i<pa.count;i+=3){const j=.82+rr()*.36;for(let k=0;k<3;k++){const v=i+k;pa.setXYZ(v,pa.getX(v)*(.86+rr()*.28),pa.getY(v)*sy*(.86+rr()*.28),pa.getZ(v)*(.86+rr()*.28))}
   for(let k=0;k<3;k++){const v=i+k,hgt=(pa.getY(v)/(r*sy)+1)/2,sh=(.78+.42*hgt)*j;col.set([sh,sh,sh],v*3)}}
  g.translate(x,y,z);g.computeVertexNormals();g.setAttribute('color',new THREE.BufferAttribute(col,3));return g};
 const crownG=merge([blob(5,1,0,0,0,.95),blob(3.6,0,3.4,-.6,1.2,.9),blob(3.4,0,-3.1,.4,-1.5,.9),blob(3.2,0,.8,2.4,-2.6,.9),blob(3.3,0,-1.2,1.8,2.9,.9),blob(3,0,0,3.6,0,1)]);
 const tr=new THREE.CylinderGeometry(.45,.85,14,7);tr.translate(0,0,0);const br1=new THREE.CylinderGeometry(.18,.32,6,5);br1.rotateZ(.75);br1.translate(1.9,4.2,0);const br2=new THREE.CylinderGeometry(.16,.3,5.5,5);br2.rotateX(-.8);br2.translate(0,4.8,-1.7);const br3=new THREE.CylinderGeometry(.15,.28,5,5);br3.rotateZ(-.8);br3.translate(-1.7,5.4,.4);
 const trunkG=merge([tr,br1,br2,br3]);
 const barkT=document.createElement('canvas');barkT.width=32;barkT.height=128;{const q=barkT.getContext('2d');q.fillStyle='#7d7465';q.fillRect(0,0,32,128);for(let i=0;i<160;i++){q.fillStyle=['#655d50','#958b7a','#70675a','#a39a89'][i%4];q.fillRect(Math.random()*32,Math.random()*128,1+Math.random()*2,4+Math.random()*12)}}
 const leafT=document.createElement('canvas');leafT.width=leafT.height=256;{const q=leafT.getContext('2d');q.fillStyle='#7f9b4c';q.fillRect(0,0,256,256);for(let i=0;i<2600;i++){const x=Math.random()*256,y=Math.random()*256,r=1.5+Math.random()*3.5;q.fillStyle=['#5e7a35','#8fae56','#6c8a3e','#a3c064','#4f6a2c','#7a9848'][i%6];q.beginPath();q.ellipse(x,y,r,r*.6,Math.random()*3,0,7);q.fill()}}
 const lt=new THREE.CanvasTexture(leafT);lt.wrapS=lt.wrapT=THREE.RepeatWrapping;lt.repeat.set(3,3);lt.anisotropy=AN;const bt=new THREE.CanvasTexture(barkT);bt.wrapS=bt.wrapT=THREE.RepeatWrapping;bt.repeat.set(2,1);
 /* árboles reales: posición y altura medidas por el LiDAR 2017 */
 if(D.arb&&D.arb.length){tp.length=0;for(const [x,y,hm] of D.arb)tp.push([x,y,Math.max(.35,Math.min(2.2,hm*(D.S||3.5)/24.5))])}
 const trunkM=new THREE.MeshLambertMaterial({map:bt}),crownM=new THREE.MeshLambertMaterial({map:lt,vertexColors:true}),TCH=new Map();tp.forEach((t,i)=>{const k=Math.floor(t[0]/400)+'|'+Math.floor(t[1]/400);if(!TCH.has(k))TCH.set(k,[]);TCH.get(k).push(i)});
 const chunks=[...TCH.values()].map(ids=>({ids,tr:new THREE.InstancedMesh(trunkG,trunkM,ids.length),cr:new THREE.InstancedMesh(crownG,crownM,ids.length)}));
 const TC=new THREE.Color(),tints=['#ffffff','#e3f0c8','#f4ffd9','#d4e4b4','#ecf5d0','#c9dba8'];
 for(const c of chunks){c.ids.forEach((ti,i)=>{const t=tp[ti],s=t[2],a=rr()*6.28;Q.setFromAxisAngle(UP,a);M.compose(V.set(t[0],HT(t[0],t[1])+7*s,t[1]),Q,S.set(s,s,s));c.tr.setMatrixAt(i,M);M.compose(V.set(t[0],HT(t[0],t[1])+18.5*s,t[1]),Q,S.set(s*(1.1+rr()*.25),s*(1+rr()*.2),s*(1.1+rr()*.25)));c.cr.setMatrixAt(i,M);c.cr.setColorAt(i,TC.set(tints[(rr()*tints.length)|0]))});c.tr.userData.ch=c.cr.userData.ch=true;c.tr.computeBoundingSphere();c.cr.computeBoundingSphere();addCull(c.tr,700);addCull(c.cr,900)}
 /* farolas de fundición verde oscuro, encendidas */
 const lm=L('#1d2740'),lampN=lamps.length,pole=new THREE.InstancedMesh(new THREE.CylinderGeometry(.33,.45,16,8),lm,lampN),base=new THREE.InstancedMesh(new THREE.CylinderGeometry(.7,.9,1.6,8),lm,lampN),arm=new THREE.InstancedMesh(new THREE.BoxGeometry(7,.3,.3),lm,lampN),head=new THREE.InstancedMesh(new THREE.CylinderGeometry(1.8,1.5,.7,8),L('#2b313b'),lampN*2),bulb=new THREE.InstancedMesh(new THREE.CylinderGeometry(1.45,1.45,.12,8),new THREE.MeshBasicMaterial({color:'#ffe2a6'}),lampN*2);
 const poolG=new THREE.CircleGeometry(11,18);poolG.rotateX(-Math.PI/2);const pool=new THREE.InstancedMesh(poolG,new THREE.MeshBasicMaterial({color:'#ffb24d',transparent:true,opacity:.2,blending:THREE.AdditiveBlending,depthWrite:false}),lampN);
 const gcv=document.createElement('canvas');gcv.width=gcv.height=64;{const q=gcv.getContext('2d'),gr=q.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,230,160,1)');gr.addColorStop(.25,'rgba(255,200,110,.55)');gr.addColorStop(1,'rgba(255,180,80,0)');q.fillStyle=gr;q.fillRect(0,0,64,64)}
 const gpos=new Float32Array(lampN*6);
 lamps.forEach((t,i)=>{const hy=HT(t[0],t[1]),ca=Math.cos(t[2]),sa=Math.sin(t[2]);Q.identity();M.compose(V.set(t[0],hy+.8,t[1]),Q,S.set(1,1,1));base.setMatrixAt(i,M);M.compose(V.set(t[0],hy+8,t[1]),Q,S.set(1,1,1));pole.setMatrixAt(i,M);
  Q.setFromAxisAngle(UP,-t[2]);M.compose(V.set(t[0],hy+15.2,t[1]),Q,S.set(1,1,1));arm.setMatrixAt(i,M);Q.identity();
  for(const sd of [0,1]){const k2=sd?3.4:-3.4,sx=t[0]+ca*k2,sy=t[1]+sa*k2;M.compose(V.set(sx,hy+15.5,sy),Q,S.set(1,1,1));head.setMatrixAt(i*2+sd,M);M.compose(V.set(sx,hy+15.08,sy),Q,S.set(1,1,1));bulb.setMatrixAt(i*2+sd,M);gpos.set([sx,hy+14.7,sy],(i*2+sd)*3)}
  M.compose(V.set(t[0],hy+.25,t[1]),Q,S.set(1,1,1));pool.setMatrixAt(i,M)});
 const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.BufferAttribute(gpos,3));
 const glow=new THREE.Points(gg,new THREE.PointsMaterial({size:16,map:new THREE.CanvasTexture(gcv),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
 const bench=new THREE.InstancedMesh(new THREE.BoxGeometry(6,.6,1.8),L('#6b4a32'),benches.length),back=new THREE.InstancedMesh(new THREE.BoxGeometry(6,1.6,.4),L('#6b4a32'),benches.length);
 benches.forEach((t,i)=>{Q.setFromAxisAngle(UP,-t[2]);M.compose(V.set(t[0],HT(t[0],t[1])+1.6,t[1]),Q,S.set(1,1,1));bench.setMatrixAt(i,M);M.compose(V.set(t[0]-Math.sin(t[2])*1,HT(t[0],t[1])+2.6,t[1]+Math.cos(t[2])*1),Q,S.set(1,1,1));back.setMatrixAt(i,M)});
 TREES={tp,chunks};
 for(const c of chunks)scene.add(c.tr,c.cr);scene.add(base,pole,arm,head,bulb,pool,glow,bench,back);
 /* farolas clásicas de fundición verde con dos faroles (plaza de Calixto Díez y Gordóniz) */
 {const n=lamps2.length,cm=L('#22332b'),mk=(g,c)=>new THREE.InstancedMesh(g,cm,c),b2=mk(new THREE.CylinderGeometry(1.1,1.5,2.6,8),n),p2=mk(new THREE.CylinderGeometry(.3,.5,15,8),n),r2=mk(new THREE.CylinderGeometry(.6,.6,.8,8),n),x2=mk(new THREE.BoxGeometry(6,.35,.35),n),cap=mk(new THREE.ConeGeometry(1.35,1.3,6),n*2),bot=mk(new THREE.CylinderGeometry(.75,.35,.6,6),n*2),
   lan=new THREE.InstancedMesh(new THREE.CylinderGeometry(1.05,.75,2.2,6),new THREE.MeshBasicMaterial({color:'#ffe4a8'}),n*2),gp=new Float32Array(n*6);
  lamps2.forEach((t,i)=>{const hy=HT(t[0],t[1]),ca=Math.cos(t[2]),sa=Math.sin(t[2]);Q.identity();M.compose(V.set(t[0],hy+1.3,t[1]),Q,S.set(1,1,1));b2.setMatrixAt(i,M);M.compose(V.set(t[0],hy+9,t[1]),Q,S.set(1,1,1));p2.setMatrixAt(i,M);M.compose(V.set(t[0],hy+5,t[1]),Q,S.set(1,1,1));r2.setMatrixAt(i,M);
   Q.setFromAxisAngle(UP,-t[2]);M.compose(V.set(t[0],hy+15.6,t[1]),Q,S.set(1,1,1));x2.setMatrixAt(i,M);Q.identity();
   for(const sd of [0,1]){const k2=sd?2.8:-2.8,lx=t[0]+ca*k2,ly=t[1]+sa*k2;M.compose(V.set(lx,hy+16.9,ly),Q,S.set(1,1,1));lan.setMatrixAt(i*2+sd,M);M.compose(V.set(lx,hy+18.6,ly),Q,S.set(1,1,1));cap.setMatrixAt(i*2+sd,M);M.compose(V.set(lx,hy+15.6,ly),Q,S.set(1,1,1));bot.setMatrixAt(i*2+sd,M);gp.set([lx,hy+16.9,ly],(i*2+sd)*3)}});
  const g2=new THREE.BufferGeometry();g2.setAttribute('position',new THREE.BufferAttribute(gp,3));
  if(n)scene.add(b2,p2,r2,x2,cap,bot,lan,new THREE.Points(g2,new THREE.PointsMaterial({size:14,map:new THREE.CanvasTexture(gcv),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false})));
  const bo=new THREE.InstancedMesh(new THREE.CylinderGeometry(.45,.55,3.2,8),L('#1a1c1e'),bols.length),bt=new THREE.InstancedMesh(new THREE.SphereGeometry(.5,8,4,0,Math.PI*2,0,Math.PI/2),L('#1a1c1e'),bols.length);
  bols.forEach((t,i)=>{const hy=HT(t[0],t[1]);M.compose(V.set(t[0],hy+1.6,t[1]),Q.identity(),S.set(1,1,1));bo.setMatrixAt(i,M);M.compose(V.set(t[0],hy+3.2,t[1]),Q,S.set(1,1,1));bt.setMatrixAt(i,M)});if(bols.length)scene.add(bo,bt);
  /* jardineras elevadas de bordillo gris oscuro con césped y gramíneas, bancos de madera con patas de fundición y terraza con sombrillas negras */
  const gt=document.createElement('canvas');gt.width=gt.height=128;{const q=gt.getContext('2d');q.fillStyle='#55803a';q.fillRect(0,0,128,128);for(let i=0;i<1400;i++){const x=Math.random()*128,y=Math.random()*128,v=Math.random();q.strokeStyle=v<.5?'#6f9a48':v<.8?'#41692c':'#a8b768';q.beginPath();q.moveTo(x,y);q.lineTo(x+(Math.random()-.5)*3,y-3-Math.random()*5);q.stroke()}}
  const gtt=new THREE.CanvasTexture(gt);gtt.wrapS=gtt.wrapT=THREE.RepeatWrapping;gtt.repeat.set(.08,.08);const curbM=L('#4f5458'),grassM=new THREE.MeshLambertMaterial({map:gtt});
  const BB=[];
  for(const c of PLANT){const pts=capsule(c);let hmin=1e9;for(let i=0;i<pts.length;i+=2)hmin=Math.min(hmin,HT(pts[i],pts[i+1]));
   const sh=new THREE.Shape();sh.moveTo(pts[0],-pts[1]);for(let i=2;i<pts.length;i+=2)sh.lineTo(pts[i],-pts[i+1]);
   const g=new THREE.ExtrudeGeometry(sh,{depth:2.4,bevelEnabled:false});g.rotateX(-Math.PI/2);g.translate(0,hmin-.6,0);scene.add(new THREE.Mesh(g,[grassM,curbM]));
   const g2=new THREE.ShapeGeometry(sh);g2.rotateX(-Math.PI/2);g2.translate(0,hmin+1.75,0);const sm=new THREE.Mesh(g2,grassM);sm.scale.set(1,1,1);
   /* gramíneas: matas cónicas */
   const [ax,ay]=c.a,[bx,by]=c.b,l=Math.hypot(bx-ax,by-ay),n=Math.max(2,Math.round(l/7)),tuft=new THREE.InstancedMesh((()=>{const g=new THREE.IcosahedronGeometry(1.9,0);g.scale(1,.75,1);return g})(),L('#6f8f45'),n),M2=new THREE.Matrix4();
   for(let j=0;j<n;j++){const t=(j+.5)/n,x=ax+(bx-ax)*t,y=ay+(by-ay)*t;M2.makeTranslation(x+(Math.random()-.5)*2,hmin+2.6,y+(Math.random()-.5)*2);tuft.setMatrixAt(j,M2)}scene.add(tuft);
   /* bloquea el paso por encima de la jardinera */
   for(let yy=Math.min(ay,by)-c.r;yy<=Math.max(ay,by)+c.r;yy+=MC)for(let xx=Math.min(ax,bx)-c.r;xx<=Math.max(ax,bx)+c.r;xx+=MC)if(inPoly(xx,yy,pts)){const k=(yy/MC|0)*MW+(xx/MC|0);if(k>=0&&k<mask.length)mask[k]=0}
   /* bancos a lo largo de la jardinera, mirando a la plaza */
   const ux=(bx-ax)/l,uy=(by-ay)/l;let nx=-uy,ny=ux;const mx=(ax+bx)/2,my=(ay+by)/2,cxp=(PLZ[0]+PLZ[2]+PLZ[4])/3,cyp=(PLZ[1]+PLZ[3]+PLZ[5])/3;if((cxp-mx)*nx+(cyp-my)*ny<0){nx=-nx;ny=-ny}
   for(let t=10;t<l-6;t+=22)BB.push([ax+ux*t+nx*(c.r+2.6),ay+uy*t+ny*(c.r+2.6),Math.atan2(uy,ux),nx,ny])}
  const seat=new THREE.InstancedMesh(new THREE.BoxGeometry(7,.35,2),L('#8a5a3a'),BB.length),bk=new THREE.InstancedMesh(new THREE.BoxGeometry(7,1.6,.3),L('#8a5a3a'),BB.length),leg=new THREE.InstancedMesh(new THREE.BoxGeometry(.35,2,2.2),L('#24282b'),BB.length*2);
  BB.forEach((b,i)=>{const hy=HT(b[0],b[1]);Q.setFromAxisAngle(UP,-b[2]);M.compose(V.set(b[0],hy+2,b[1]),Q,S.set(1,1,1));seat.setMatrixAt(i,M);M.compose(V.set(b[0]-b[3]*1,hy+3,b[1]-b[4]*1),Q,S.set(1,1,1));bk.setMatrixAt(i,M);
   for(const sd of [-1,1]){M.compose(V.set(b[0]+Math.cos(b[2])*3*sd,hy+1,b[1]+Math.sin(b[2])*3*sd),Q,S.set(1,1,1));leg.setMatrixAt(i*2+(sd>0?1:0),M)}});if(BB.length)scene.add(seat,bk,leg);
  if(AMZ){const um=L('#1c1d1f'),tm=L('#d9d6cf'),ch=L('#8f9396');for(const [x,y] of [[1203,360],[1213,346],[1196,348]]){const hy=HT(x,y),gp=new THREE.Group();
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.15,.15,9,6),um);pole.position.y=4.5;gp.add(pole);const can=new THREE.Mesh(new THREE.ConeGeometry(6,2,8,1,true),new THREE.MeshLambertMaterial({color:'#1c1d1f',side:THREE.DoubleSide}));can.position.y=9;gp.add(can);
    const tb=new THREE.Mesh(new THREE.CylinderGeometry(1.6,1.6,.25,12),tm);tb.position.y=2.6;gp.add(tb);for(const a of [0,2.1,4.2]){const c2=new THREE.Mesh(new THREE.BoxGeometry(1.4,2,1.4),ch);c2.position.set(Math.cos(a)*3,1,Math.sin(a)*3);gp.add(c2)}
    gp.position.set(x,hy,y);scene.add(gp)}}}}

function bullring(x,y,r){const H=42,DS=THREE.DoubleSide,g=new THREE.Group();
 const wall=new THREE.Mesh(new THREE.CylinderGeometry(r,r,H,64,1,true),new THREE.MeshLambertMaterial({color:'#8d4b3b',side:DS}));wall.position.y=H/2;
 const rim=new THREE.Mesh(new THREE.RingGeometry(r*.74,r,64),new THREE.MeshLambertMaterial({color:'#6f3a30',side:DS}));rim.rotation.x=-Math.PI/2;rim.position.y=H;
 const seats=new THREE.Mesh(new THREE.CylinderGeometry(r*.74,r*.42,H-8,64,6,true),new THREE.MeshLambertMaterial({color:'#3d4fa8',side:DS}));seats.position.y=8+(H-8)/2;
 const barrier=new THREE.Mesh(new THREE.CylinderGeometry(r*.42,r*.42,8,64,1,true),new THREE.MeshLambertMaterial({color:'#b23a2e',side:DS}));barrier.position.y=4;
 const sand=new THREE.Mesh(new THREE.CircleGeometry(r*.42,64),L('#d9b77a'));sand.rotation.x=-Math.PI/2;sand.position.y=.3;
 for(let i=0;i<24;i++){const a=i/24*Math.PI*2,b=new THREE.Mesh(new THREE.BoxGeometry(2,H-6,.6),L('#e9e2d0'));b.position.set(Math.cos(a)*(r+.3),H/2,Math.sin(a)*(r+.3));b.rotation.y=-a+Math.PI/2;g.add(b)}
 g.add(wall,rim,seats,barrier,sand);g.position.set(x,HT(x,y)-3,y);scene.add(g)}
function station(){/* edificio de la estación de Ametzola (fotos 2020-2024): gran pabellón de cubierta a dos aguas de chapa oscura y vidrio, con tirantes de acero, y torre gris de chapa con reloj */
 const p=D.polys.find(q=>q.k==='st');if(!p)return;const pp=p.p;let li=0,ll=0;for(let i=0;i<pp.length-2;i+=2){const l=Math.hypot(pp[i+2]-pp[i],pp[i+3]-pp[i+1]);if(l>ll){ll=l;li=i}}
 const ux=(pp[li+2]-pp[li])/ll,uy=(pp[li+3]-pp[li+1])/ll,vx=-uy,vy=ux;let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9,cx=0,cy=0,n=0;for(let i=0;i<pp.length-2;i+=2){cx+=pp[i];cy+=pp[i+1];n++}cx/=n;cy/=n;
 for(let i=0;i<pp.length;i+=2){const u=(pp[i]-cx)*ux+(pp[i+1]-cy)*uy,v=(pp[i]-cx)*vx+(pp[i+1]-cy)*vy;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}
 const L2=u1-u0,W2=v1-v0,mu=(u0+u1)/2,mv=(v0+v1)/2,ox=cx+ux*mu+vx*mv,oy=cy+uy*mu+vy*mv;let gb=1e9;for(let i=0;i<pp.length;i+=2)gb=Math.min(gb,HT(pp[i],pp[i+1]));
 const G=new THREE.Group();G.position.set(ox,gb,oy);G.rotation.y=-Math.atan2(uy,ux);scene.add(G);ST.pav={ox,oy,ux,uy,vx,vy,L:L2,W:W2,g:gb};
 const tx=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=R3.capabilities.getMaxAnisotropy();return t};
 const roofT=tx(256,256,(q,w,h)=>{q.fillStyle='#3d4247';q.fillRect(0,0,w,h);for(let x=0;x<w;x+=64){const g=q.createLinearGradient(x,0,x+40,h);g.addColorStop(0,'#7f95a5');g.addColorStop(1,'#2c3a45');q.fillStyle=g;q.fillRect(x+6,0,40,h)}q.fillStyle='#2a2e32';for(let y=0;y<h;y+=32)q.fillRect(0,y,w,3)});roofT.repeat.set(L2/18,1.5);
 const glassT=tx(128,128,(q,w,h)=>{const g=q.createLinearGradient(0,0,w,h);g.addColorStop(0,'#8ea6b4');g.addColorStop(.5,'#3b4b56');g.addColorStop(1,'#6f8796');q.fillStyle=g;q.fillRect(0,0,w,h);q.fillStyle='#2b2f33';q.fillRect(0,0,w,4);q.fillRect(0,0,4,h);q.fillRect(0,62,w,3)});glassT.repeat.set(L2/12,1);
 const steel=L('#3a3f44'),roofM=new THREE.MeshLambertMaterial({map:roofT,side:THREE.DoubleSide}),glassM=new THREE.MeshLambertMaterial({map:glassT,side:THREE.DoubleSide});
 const eave=9,ridge=Math.min(34,eave+W2*.42),half=W2/2+3;
 /* muros bajos de vidrio */
 for(const s2 of [-1,1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(L2,eave),glassM);m.position.set(0,eave/2,s2*W2/2);G.add(m)}
 for(const s2 of [-1,1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(W2,eave),glassM);m.position.set(s2*L2/2,eave/2,0);m.rotation.y=Math.PI/2;G.add(m)}
 /* cubierta a dos aguas */
 const slope=Math.hypot(half,ridge-eave),ang=Math.atan2(ridge-eave,half);
 for(const s2 of [-1,1]){const r=new THREE.Mesh(new THREE.PlaneGeometry(L2+6,slope),roofM);r.position.set(0,(eave+ridge)/2,s2*half/2);r.rotation.x=Math.atan2(-s2*Math.cos(ang),Math.sin(ang));G.add(r)}
 /* hastiales de vidrio */
 const tri=new THREE.Shape();tri.moveTo(-half,eave);tri.lineTo(half,eave);tri.lineTo(0,ridge);tri.closePath();const tg=new THREE.ShapeGeometry(tri);
 for(const s2 of [-1,1]){const m=new THREE.Mesh(tg,glassM);m.rotation.y=Math.PI/2;m.position.x=s2*(L2/2+3);G.add(m)}
 const rid=new THREE.Mesh(new THREE.BoxGeometry(L2+7,1,1),steel);rid.position.y=ridge+.3;G.add(rid);
 /* tirantes de acero en los laterales */
 for(let x=-L2/2;x<=L2/2+.1;x+=L2/Math.max(2,Math.round(L2/16))){for(const s2 of [-1,1]){const c=new THREE.Mesh(new THREE.BoxGeometry(.8,eave+2,.8),steel);c.position.set(x,(eave+2)/2,s2*W2/2);G.add(c);
   const d=new THREE.Mesh(new THREE.BoxGeometry(.5,11,.5),steel);d.position.set(x,eave-2,s2*(W2/2+2));d.rotation.x=s2*.7;G.add(d)}}
 const base=new THREE.Mesh(new THREE.BoxGeometry(L2,1.2,W2),L('#8f8d88'));base.position.y=.1;G.add(base);
 /* torre de chapa gris con reloj y rótulo */
 {let tx0=ox-vx*(W2/2+40)-ux*L2*.1,ty0=oy-vy*(W2/2+40)-uy*L2*.1;for(let r=0;r<80&&cellAt(tx0,ty0)===0;r+=4){tx0+=vx*-4;ty0+=vy*-4}
  const pan=tx(64,256,(q,w,h)=>{q.fillStyle='#8f969c';q.fillRect(0,0,w,h);for(let y=0;y<h;y+=32){q.fillStyle='#a7adb2';q.fillRect(2,y+2,w-4,28);q.fillStyle='rgba(0,0,0,.25)';q.fillRect(0,y+30,w,2)}});pan.repeat.set(1,3);
  const tw=new THREE.Mesh(new THREE.BoxGeometry(5,64,5),new THREE.MeshLambertMaterial({map:pan}));tw.position.set(tx0,HT(tx0,ty0)+32,ty0);scene.add(tw);
  const cap=new THREE.Mesh(new THREE.BoxGeometry(5.6,1,5.6),L('#5c6268'));cap.position.set(tx0,HT(tx0,ty0)+64.5,ty0);scene.add(cap);
  const ck=tx(128,128,(q,w,h)=>{q.fillStyle='#f4f4f2';q.beginPath();q.arc(64,64,58,0,7);q.fill();q.strokeStyle='#222';q.lineWidth=4;q.stroke();q.lineWidth=6;q.beginPath();q.moveTo(64,64);q.lineTo(64,26);q.moveTo(64,64);q.lineTo(92,70);q.stroke()});
  for(const a of [0,1,2,3]){const m=new THREE.Mesh(new THREE.PlaneGeometry(3.6,3.6),new THREE.MeshBasicMaterial({map:ck}));const nx=Math.sin(a*Math.PI/2),nz=Math.cos(a*Math.PI/2);m.position.set(tx0+nx*2.55,HT(tx0,ty0)+58,ty0+nz*2.55);m.rotation.y=a*Math.PI/2;scene.add(m)}
  const sg=tx(64,512,(q,w,h)=>{q.fillStyle='rgba(0,0,0,0)';q.fillRect(0,0,w,h);q.fillStyle='#d4001a';q.fillRect(6,6,52,52);q.fillStyle='#fff';q.font='900 44px Inter,sans-serif';q.textAlign='center';q.fillText('C',32,48);q.save();q.translate(40,90);q.rotate(Math.PI/2);q.fillStyle='#1d1f22';q.font='800 34px Inter,sans-serif';q.textAlign='left';q.fillText('AMETZOLA',0,0);q.restore()});
  const sm=new THREE.Mesh(new THREE.PlaneGeometry(3.6,28),new THREE.MeshBasicMaterial({map:sg,transparent:true}));sm.position.set(tx0,HT(tx0,ty0)+40,ty0+2.56);scene.add(sm)}}
/* rótulo del bar La Alhóndiga, en su fachada real (punto del mapa de OpenStreetMap) */
function alhondiga(sx,sy){let best=null,bd=1e9;
 for(const p of D.polys){if(p.k!=='b')continue;for(let i=0;i<p.p.length-2;i+=2){const ax=p.p[i],ay=p.p[i+1],bx=p.p[i+2],by=p.p[i+3],dx=bx-ax,dy=by-ay,l=Math.hypot(dx,dy);if(l<14)continue;
  const t=Math.max(0,Math.min(1,((sx-ax)*dx+(sy-ay)*dy)/(l*l))),d=Math.hypot(sx-ax-dx*t,sy-ay-dy*t);if(d<bd){bd=d;best={ax,ay,dx,dy,l,t,p:p.p}}}}
 if(!best)return null;const {ax,ay,dx,dy,l,p}=best,W=Math.min(l*.85,40),tt=Math.max(W/2,Math.min(l-W/2,best.t*l));let mx=ax+dx/l*tt,my=ay+dy/l*tt;
 let nx=-dy/l,ny=dx/l;if(inPoly(mx+nx*2,my+ny*2,p)){nx=-nx;ny=-ny}
 /* fachada de La Alhóndiga reconstruida en 3D (ejes: X a lo largo de la fachada, Y arriba, Z hacia la calle) */
 let ex=dx/l,ey=dy/l;if(Math.abs(nx-(-ey))>.01||Math.abs(ny-ex)>.01){ex=-ex;ey=-ey}
 {const XA0=(ax-mx)*ex+(ay-my)*ey,XB0=(ax+dx-mx)*ex+(ay+dy-my)*ey,xR0=Math.max(XA0,XB0),xL0=Math.min(XA0,XB0),Wd0=Math.min(l*.92,58),sh=Math.max(xL0+Wd0/2,xR0-Wd0/2-.3);mx+=ex*sh;my+=ey*sh}
 const G=new THREE.Group();G.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(ex,0,ey),new THREE.Vector3(0,1,0),new THREE.Vector3(nx,0,ny)));
 G.position.set(mx+nx*.15,HT(mx,my),my+ny*.15);scene.add(G);
 const Wd=Math.min(l*.92,58),x0=-Wd/2,box=(w,h,d,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);G.add(o);return o};
 const tex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.anisotropy=R3.capabilities.getMaxAnisotropy();return t};
 const granite=new THREE.MeshLambertMaterial({map:tex(64,128,(q,w,h)=>{q.fillStyle='#a9a8a4';q.fillRect(0,0,w,h);for(let i=0;i<900;i++){q.fillStyle=['#8f8e8a','#c2c1bd','#9c9b97','#b6b5b1'][i%4];q.fillRect(Math.random()*w,Math.random()*h,1.5,1.5)}q.fillStyle='rgba(0,0,0,.18)';q.fillRect(0,40,w,1);q.fillRect(0,86,w,1)})});
 const cream=tex(256,128,(q,w,h)=>{q.fillStyle='#bcb2a3';q.fillRect(0,0,w,h);let y=0,r=0;while(y<h){const rh=10+Math.floor(Math.random()*10);let x=-(r%2)*14;while(x<w){const bw=18+Math.random()*26;q.fillStyle=['#e4ddd0','#d9d1c2','#e9e3d7','#d2c9b9','#ded6c8'][Math.floor(Math.random()*5)];q.fillRect(x+1,y+1,bw-2,rh-2);x+=bw}y+=rh;r++}});
 const wood=tex(128,128,(q,w,h)=>{q.fillStyle='#2b3138';q.fillRect(0,0,w,h);const g=q.createLinearGradient(0,0,w,h);g.addColorStop(0,'rgba(170,190,205,.35)');g.addColorStop(.5,'rgba(40,50,60,0)');g.addColorStop(1,'rgba(150,170,185,.25)');q.fillStyle=g;q.fillRect(0,0,w,h);
  q.fillStyle='#a2521f';q.fillRect(0,0,w,6);q.fillRect(0,h-6,w,6);q.fillRect(0,0,6,h);q.fillRect(w-6,0,6,h);for(const x of [32,64,96])q.fillRect(x-2,0,4,h);for(const y of [43,86])q.fillRect(0,y-2,w,4)});
 const corten=tex(256,32,(q,w,h)=>{q.fillStyle='#7a3a1c';q.fillRect(0,0,w,h);for(let i=0;i<500;i++){q.fillStyle=['#8c4421','#6a3018','#9a5228','#5e2b16'][i%4];q.fillRect(Math.random()*w,Math.random()*h,2+Math.random()*6,1+Math.random()*2)}});
 const louvre=tex(64,64,(q,w,h)=>{q.fillStyle='#3a3530';q.fillRect(0,0,w,h);for(let y=0;y<h;y+=5){q.fillStyle='#57504a';q.fillRect(0,y,w,2)}});
 const glassM=new THREE.MeshLambertMaterial({map:wood});const H0=12,Wstone=Wd*.36,xs=x0+Wd-Wstone,xDoor=xs-Wd*.09;
 const piers=[x0,x0+(xDoor-x0)/3,x0+2*(xDoor-x0)/3,xDoor];for(const x of piers)box(2.4,H0,1.4,granite,x+1.2,H0/2,.7);
 for(let i=0;i<3;i++){const a=piers[i]+2.4,b=piers[i+1],w=b-a;if(w>1){const t=glassM.clone();t.map=wood.clone();t.map.needsUpdate=true;t.map.wrapS=THREE.RepeatWrapping;t.map.repeat.set(Math.max(1,Math.round(w/7)),1);const o=new THREE.Mesh(new THREE.PlaneGeometry(w,H0-1.2),t);o.position.set((a+b)/2,(H0-1.2)/2,.25);G.add(o)}}
 box(xs-xDoor-2.4,H0-2,.6,new THREE.MeshLambertMaterial({color:'#1e1b19'}),(xDoor+2.4+xs)/2,(H0-2)/2,.1);
 {const t=wood.clone();t.needsUpdate=true;const d=new THREE.Mesh(new THREE.PlaneGeometry((xs-xDoor-2.4)*.62,H0-3.4),new THREE.MeshLambertMaterial({map:t,color:'#c98f5f'}));d.position.set((xDoor+2.4+xs)/2,(H0-3.4)/2,.45);G.add(d)}
 cream.wrapS=cream.wrapT=THREE.RepeatWrapping;cream.repeat.set(Wstone/14,H0/7);box(Wstone,H0,1,new THREE.MeshLambertMaterial({map:cream}),xs+Wstone/2,H0/2,.5);
 const band=new THREE.MeshLambertMaterial({map:corten});corten.wrapS=THREE.RepeatWrapping;corten.repeat.set(Wd/10,1);box(Wd+1,2.4,2.2,band,0,H0+1.2,1.1);
 louvre.wrapS=louvre.wrapT=THREE.RepeatWrapping;louvre.repeat.set(Wstone/4,1.5);box(Wstone*.92,5,.5,new THREE.MeshLambertMaterial({map:louvre}),xs+Wstone/2,H0+5.4,.35);
 const lampM=new THREE.MeshBasicMaterial({color:'#fff1c9'});for(let x=x0+4;x<x0+Wd;x+=7){const o=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.15,8),lampM);o.position.set(x,H0-.05,1.8);G.add(o)}
 /* letras de chapa oscura en relieve */
 const letters=document.createElement('canvas');letters.width=1024;letters.height=384;const lq=letters.getContext('2d');
 const drawL=()=>{lq.clearRect(0,0,1024,384);lq.fillStyle='#fff';lq.textBaseline='alphabetic';lq.font='500 150px Jost,"Century Gothic",Futura,Inter,sans-serif';lq.fillText('LA',24,165);lq.fillText('ALHONDIGA',24,345)};drawL();
 const lt=new THREE.CanvasTexture(letters);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{drawL();lt.needsUpdate=true});
 const lw=Wstone*.94,lh=lw*384/1024;for(let k=0;k<4;k++){const o=new THREE.Mesh(new THREE.PlaneGeometry(lw,lh),new THREE.MeshLambertMaterial({map:lt,alphaTest:.5,transparent:false,color:k===3?'#3a332d':'#141210'}));o.position.set(xs+lw/2+Wstone*.03,H0*.52,1.05+k*.12);G.add(o)}
 /* terraza: mesas y sillas de aluminio, maceta junto a la puerta */
 const alu=L('#b9bcbf'),top=L('#d8d6d0');
 for(const tz of [6.5,13])for(let i=0;i<3;i++){const tx=x0+6+i*((xDoor-x0-10)/2)+(tz>7?3:0);box(.3,3,.3,alu,tx,1.5,tz);const tb=new THREE.Mesh(new THREE.CylinderGeometry(1.4,1.4,.2,16),top);tb.position.set(tx,3.1,tz);G.add(tb);
  for(const s of [-1,1]){const cx2=tx+s*2.4;box(1.8,.2,1.8,alu,cx2,2,tz);box(.2,2.2,1.8,alu,cx2+s*.9,3,tz);for(const [a,b] of [[-.8,-.8],[-.8,.8],[.8,-.8],[.8,.8]])box(.12,2,.12,alu,cx2+a,1,tz+b)}}
/* toldos negros con el nombre sobre cada ventanal */
 const awT=tex(512,64,(q,w,h)=>{q.fillStyle='#141414';q.fillRect(0,0,w,h);q.strokeStyle='#e8e8e8';q.lineWidth=2;q.beginPath();q.moveTo(w/2-34,16);q.quadraticCurveTo(w/2,4,w/2+34,16);q.stroke();q.beginPath();q.arc(w/2,15,4,0,7);q.fillStyle='#e8e8e8';q.fill();
  q.font='800 25px Inter,Arial,sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText('LA ALHONDIGA',w/2,42)}),awM=L('#151515');
 for(let i=0;i<3;i++){const a=piers[i]+2.4,b=piers[i+1],w=b-a;if(w<2)continue;const top=new THREE.Mesh(new THREE.BoxGeometry(w+.6,.15,4.3),awM);top.position.set((a+b)/2,10.9,2.2);top.rotation.x=.3;G.add(top);
  const val=new THREE.Mesh(new THREE.PlaneGeometry(w+.6,1.5),new THREE.MeshLambertMaterial({map:awT}));val.position.set((a+b)/2,9.55,4.28);G.add(val)}
 /* local de Limpsa a la izquierda del bar (cristal esmerilado, muro de piedra beige con el logo, banda de cristal oscuro) y, a continuación, el edificio contiguo */
 let xB=-1e9;{const XA=(ax-mx)*ex+(ay-my)*ey,XB=(ax+dx-mx)*ex+(ay+dy-my)*ey,xL=Math.min(XA,XB),black=L('#16181a');
  if(x0-xL>10){const xa=Math.max(xL+.4,x0-36),wl=x0-xa,wg=Math.min(wl*.34,12),xw=xa+wg,ww=x0-xw-.3;xB=xa-.4;
   box(wg,H0-1,.2,new THREE.MeshLambertMaterial({color:'#c3d4d6'}),xa+wg/2,(H0-1)/2,.25);for(let i=0;i<=3;i++)box(.6,H0-1,.5,black,xa+wg*i/3,(H0-1)/2,.35);box(wg+.6,.6,.5,black,xa+wg/2,H0-1,.35);
   box(ww,H0-7.6,.2,L('#2b3237'),xw+ww/2,7+(H0-7.6)/2,.2);for(let x=xw;x<=xw+ww+.01;x+=ww/Math.max(1,Math.round(ww/6)))box(.4,H0-7.6,.4,black,x,7+(H0-7.6)/2,.3);
   const st=tex(256,128,(q,w,h)=>{q.fillStyle='#d2c7b2';q.fillRect(0,0,w,h);for(let i=0;i<700;i++){q.fillStyle=['#c8bca6','#dad0bd','#cbc1ad'][i%3];q.fillRect(Math.random()*w,Math.random()*h,2,2)}q.fillStyle='rgba(0,0,0,.07)';q.fillRect(0,63,w,1);for(const x of [85,170])q.fillRect(x,0,1,h)});st.wrapS=THREE.RepeatWrapping;st.repeat.set(Math.max(1,ww/14),1);
   box(ww,7,1.2,new THREE.MeshLambertMaterial({map:st}),xw+ww/2,3.5,.6);box(ww+.3,.3,1.4,L('#bdb29d'),xw+ww/2,7.1,.6);
   const lg=tex(256,128,(q,w,h)=>{q.clearRect(0,0,w,h);q.fillStyle='#2a2826';q.fillRect(112,4,11,52);q.beginPath();q.moveTo(112,56);q.lineTo(150,56);q.quadraticCurveTo(140,44,123,44);q.lineTo(123,56);q.fill();q.font='600 44px Inter,Arial,sans-serif';q.textAlign='center';q.textBaseline='alphabetic';q.fillText('limpsa',w/2,108)});
   const lo=new THREE.Mesh(new THREE.PlaneGeometry(6,3),new THREE.MeshLambertMaterial({map:lg,transparent:true,alphaTest:.3}));lo.position.set(xw+Math.min(ww*.15,5)+3,4.3,1.22);G.add(lo)}
  /* edificio contiguo: paños beige y gris, balcones curvos de plaqueta con barandilla de vidrio, bajo con celosía y portón negro de garaje */
  if(ALB&&NB&&xB-xL>30){const yb=ALB.hb-.5+ALB.ex-HT(mx,my),NW=Math.min(85,xB-xL),xn=xB-NW,FH=ALB.h-12,y0=Math.min(0,yb),cx=xn+NW/2;
   const mt=(m,ru,rv)=>{const t=m.clone();t.needsUpdate=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(ru,rv);t.anisotropy=R3.capabilities.getMaxAnisotropy();return new THREE.MeshLambertMaterial({map:t})};
   box(NW,FH,.3,mt(NB.f,NW/48,FH/21),cx,yb+12+FH/2,.3);box(NW,yb+12-y0,.3,mt(NB.b,NW/48,1),cx,(y0+yb+12)/2,.3);box(NW+.6,1.2,1.6,L('#9aa0a5'),cx,yb+ALB.h+.3,.6);
   box(1,ALB.h+yb-y0,1,L('#b7bcc0'),xB-.2,(y0+yb+ALB.h)/2,.6);
   const gt=tex(64,64,(q,w,h)=>{q.fillStyle='#1b1d1f';q.fillRect(0,0,w,h);q.fillStyle='#3a3d40';for(let x=2;x<w;x+=5)q.fillRect(x,0,2,h);q.fillStyle='#0d0e0f';q.fillRect(0,0,w,3);q.fillRect(0,h-3,w,3)});
   box(9,8.5,.4,new THREE.MeshLambertMaterial({map:gt}),xB-7,4.25,.5);box(1.6,9.5,.8,L('#cfc8ba'),xB-1.8,4.75,.5);box(1.6,9.5,.8,L('#cfc8ba'),xB-12.2,4.75,.5);
   const xs2=[];for(let x=xn+10;x<xn+NW*.62;x+=17)xs2.push(x);const nf=Math.max(0,Math.round(FH/10.5)-1),n=xs2.length*nf;
   if(n){const bm=L('#cdb58e'),gm=new THREE.MeshLambertMaterial({color:'#bcd3dc',transparent:true,opacity:.45}),sl=new THREE.InstancedMesh(new THREE.BoxGeometry(14,3.2,4.4),bm,n),cp=new THREE.InstancedMesh(new THREE.CylinderGeometry(2.2,2.2,3.2,16,1,false,0,Math.PI),bm,n),rl=new THREE.InstancedMesh(new THREE.BoxGeometry(14,3,.25),gm,n),M4=new THREE.Matrix4();let i=0;
    for(const x of xs2)for(let f=0;f<nf;f++){const y=yb+12+f*10.5+1.6;M4.makeTranslation(x,y,2.6);sl.setMatrixAt(i,M4);M4.makeTranslation(x+7,y,2.6);cp.setMatrixAt(i,M4);M4.makeTranslation(x,y+3.1,4.7);rl.setMatrixAt(i,M4);i++}
    G.add(sl,cp,rl)}}}
 /* balcones volados de ladrillo en la mitad izquierda, planta a planta */
 if(ALB){const yb=ALB.hb-.5+ALB.ex-HT(mx,my),bw=Wd*.46,bx=x0+bw/2+1,AN=R3.capabilities.getMaxAnisotropy();
  /* ladrillo caravista de alta resolución: piezas de tonos distintos y llaga clara poco marcada */
  const bc=document.createElement('canvas');bc.width=bc.height=512;{const q=bc.getContext('2d');q.fillStyle='#e6bba0';q.fillRect(0,0,512,512);const tones=['#d98458','#cf7a50','#e08d62','#d47f55','#c9744b','#e39468','#d27c52','#dc895d'];let r=0;
   for(let y=0;y<512;y+=16){const off=(r++%2)*28;for(let x=-off;x<512;x+=56){q.fillStyle=tones[Math.floor(Math.random()*tones.length)];q.fillRect(x+1,y+1,54,14);q.fillStyle='rgba(255,255,255,.06)';q.fillRect(x+1,y+1,54,3);q.fillStyle='rgba(0,0,0,.07)';q.fillRect(x+1,y+12,54,3)}}}
  const brick=(w,h)=>{const t=new THREE.CanvasTexture(bc);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(w/12,h/12);t.anisotropy=AN;return new THREE.MeshLambertMaterial({map:t})};
  const XA=(ax-mx)*ex+(ay-my)*ey,XB=(ax+dx-mx)*ex+(ay+dy-my)*ey,xL=Math.max(Math.min(XA,XB),xB),xR=Math.max(XA,XB),FW=xR-xL,FH=ALB.h-12;
  box(FW,FH,.3,brick(FW,FH),(xL+xR)/2,yb+12+FH/2,.15);box(FW+.6,1.2,1.4,L('#e3d8c8'),(xL+xR)/2,yb+ALB.h+.3,.5);
  /* ventanas en relieve: marco blanco, cristal, persiana de lamas y vierteaguas */
  const wins=[];for(let f=1;f<10;f++)for(let x=xL+6;x<=xR-6;x+=11.5){if(f===1&&x>xs-3)continue;wins.push([x,yb+12+(f-1)*10.5+5.6,f])}
  const n=wins.length,IM=(geo,mat)=>{const m=new THREE.InstancedMesh(geo,mat,n);G.add(m);return m};
  const fr=L('#f3f1ec'),frT=IM(new THREE.BoxGeometry(7.8,.6,.8),fr),frB=IM(new THREE.BoxGeometry(7.8,.6,.8),fr),frL=IM(new THREE.BoxGeometry(.6,7.4,.8),fr),frR=IM(new THREE.BoxGeometry(.6,7.4,.8),fr),mul=IM(new THREE.BoxGeometry(.35,6.8,.5),fr);
  const gT=document.createElement('canvas');gT.width=gT.height=64;{const q=gT.getContext('2d'),g=q.createLinearGradient(0,0,64,64);g.addColorStop(0,'#5f7486');g.addColorStop(.45,'#28323b');g.addColorStop(1,'#46586a');q.fillStyle=g;q.fillRect(0,0,64,64)}
  const glass=IM(new THREE.PlaneGeometry(6.8,6.8),new THREE.MeshLambertMaterial({map:new THREE.CanvasTexture(gT)})),lit=IM(new THREE.PlaneGeometry(6.8,6.8),new THREE.MeshBasicMaterial({color:'#f2c37a'}));
  const shT=document.createElement('canvas');shT.width=16;shT.height=64;{const q=shT.getContext('2d');q.fillStyle='#e2dacd';q.fillRect(0,0,16,64);q.fillStyle='rgba(0,0,0,.16)';for(let y=0;y<64;y+=4)q.fillRect(0,y,16,1)}
  const sTex=new THREE.CanvasTexture(shT);sTex.wrapT=THREE.RepeatWrapping;sTex.repeat.set(1,3);const shut=IM(new THREE.BoxGeometry(6.8,1,.3),new THREE.MeshLambertMaterial({map:sTex})),sill=IM(new THREE.BoxGeometry(8.6,.45,1.4),L('#ddd3c4'));
  const M4=new THREE.Matrix4(),put=(im,i,x,y,z,sy)=>{M4.makeScale(1,sy||1,1);M4.setPosition(x,y,z);im.setMatrixAt(i,M4)},hide=(im,i)=>{M4.makeScale(0,0,0);im.setMatrixAt(i,M4)};
  wins.forEach(([x,y],i)=>{put(frT,i,x,y+3.7,.55);put(frB,i,x,y-3.7,.55);put(frL,i,x-3.6,y,.55);put(frR,i,x+3.6,y,.55);put(mul,i,x,y,.45);
   const on=Math.random()<.16;if(on){put(lit,i,x,y,.38);hide(glass,i)}else{put(glass,i,x,y,.38);hide(lit,i)}
   const sh=1.2+Math.random()*4.6;put(shut,i,x,y+3.4-sh/2,.42,sh);put(sill,i,x,y-4.2,.8)});
  /* balcones volados con el mismo ladrillo y remate de piedra */
  const bm=brick(bw,3.4),bs=brick(4.4,3.4),slab=L('#d8cfc2'),cap=L('#e6dccd');
  for(let f=1;f<10;f++){const y=yb+12+(f-1)*10.5;box(bw,3.4,.7,bm,bx,y+1.9,4.4);box(.7,3.4,4.4,bs,bx-bw/2+.35,y+1.9,2.2);box(.7,3.4,4.4,bs,bx+bw/2-.35,y+1.9,2.2);box(bw+.3,.35,1,cap,bx,y+3.75,4.4);box(bw,.55,4.6,slab,bx,y+.2,2.3)}}
 {/* jardín elevado con rejería negra a la entrada del pasaje hacia General Salazar */
  const XA2=(ax-mx)*ex+(ay-my)*ey,XB2=(ax+dx-mx)*ex+(ay+dy-my)*ey,xR=Math.max(XA2,XB2),W2=(X,Z)=>[mx+ex*X+nx*Z,my+ey*X+ny*Z],free=(X,Z)=>walkable(cellAt(...W2(X,Z)));
  let gap=0;for(let k=2;k<90;k+=2){if(!free(xR+k,-6)){gap=k;break}}
  if(gap>=12){const gx1=xR+gap,gx0=Math.max(xR+gap*.45,gx1-12);let dz=0;for(let k=2;k<60;k+=2){if(!free((gx0+gx1)/2,-k))break;dz=k}
   const z0=1,z1=-Math.max(10,Math.min(dz,32)),cxg=(gx0+gx1)/2,czg=(z0+z1)/2,wg=gx1-gx0,dg=z0-z1;
   if(dz>=8){const stone=L('#b8b4ab'),capM=L('#d4d0c7'),soil=L('#5b4a39'),iron=L('#151515');
    box(wg,1.8,.8,stone,cxg,.9,z0);box(.8,1.8,dg,stone,gx0,.9,czg);box(wg+.8,.3,1,capM,cxg,1.95,z0);box(1,.3,dg,capM,gx0,1.95,czg);box(wg-.8,1.5,dg-.8,soil,cxg,.75,czg);
    for(let k=0;k<5;k++){const b=new THREE.Mesh(new THREE.IcosahedronGeometry(1.6+Math.random()*1.2,1),L(['#4c8a3a','#5a9a44','#3f7a33'][k%3]));b.position.set(gx0+2+Math.random()*(wg-4),2.4,z1+2+Math.random()*(dg-4));b.scale.y=.8;G.add(b)}
    const bars=[],run=(xa,za,xb,zb,diag)=>{const L2=Math.hypot(xb-xa,zb-za),n2=Math.floor(L2/.55);for(let k=0;k<=n2;k++){const t=k/n2;bars.push([xa+(xb-xa)*t,za+(zb-za)*t])}
      const a=Math.atan2(zb-za,xb-xa);for(const yy of [2.4,5.8,6.2]){const r=new THREE.Mesh(new THREE.BoxGeometry(L2,.14,.14),iron);r.position.set((xa+xb)/2,yy,(za+zb)/2);r.rotation.y=-a;G.add(r)}
      for(let k=0;k<=Math.ceil(L2/6);k++){const t=Math.min(1,k*6/L2),post=new THREE.Mesh(new THREE.BoxGeometry(.3,4.6,.3),iron);post.position.set(xa+(xb-xa)*t,4.3,za+(zb-za)*t);G.add(post);const ball=new THREE.Mesh(new THREE.SphereGeometry(.28,8,6),iron);ball.position.set(post.position.x,6.75,post.position.z);G.add(ball)}
      if(diag)for(let k=0;k<L2-1.7;k+=1.7)for(const sgn of [1,-1]){const d=new THREE.Mesh(new THREE.BoxGeometry(2.4,.1,.1),iron),t=(k+.85)/L2;d.position.set(xa+(xb-xa)*t,4.1,za+(zb-za)*t);d.rotation.order='YZX';d.rotation.y=-a;d.rotation.z=sgn*.95;G.add(d)}};
    run(gx0,z0,gx1,z0,true);run(gx0,z0,gx0,z1,false);
    const im=new THREE.InstancedMesh(new THREE.BoxGeometry(.09,3.4,.09),iron,bars.length),M5=new THREE.Matrix4();bars.forEach((b,k)=>{M5.makeTranslation(b[0],4.1,b[1]);im.setMatrixAt(k,M5)});G.add(im);
    for(let gx=Math.floor(gx0);gx<=gx1;gx+=2)for(let gz=Math.floor(z1);gz<=z0;gz+=2){const [wx,wy]=W2(gx,gz);if(wx>=X0&&wy>=Y0&&wx<X0+WX&&wy<Y0+WY)mask[((wy-Y0)/MC|0)*MW+((wx-X0)/MC|0)]=0}}}
  /* armario de servicios verde con grafitis junto al muro de piedra */
  const cab=tex(128,96,(q,w,h)=>{q.fillStyle='#3f6b4a';q.fillRect(0,0,w,h);q.fillStyle='rgba(0,0,0,.25)';q.fillRect(w/2-1,4,2,h-8);q.strokeStyle='#e9e2cf';q.lineWidth=3;q.beginPath();q.moveTo(14,60);q.bezierCurveTo(30,20,50,80,70,40);q.bezierCurveTo(80,25,100,70,116,38);q.stroke();q.fillStyle='#e9e2cf';q.font='italic 900 22px Impact,Arial Black,sans-serif';q.fillText('ZK',70,82)});
  box(5,4.4,2.2,new THREE.MeshLambertMaterial({map:cab}),xR-3.5,2.2,2.4)}
 const pot=new THREE.Mesh(new THREE.CylinderGeometry(1.5,1.1,3,12),L('#3c3f42'));pot.position.set(xDoor+1.2,1.5,3.4);G.add(pot);const bush=new THREE.Mesh(new THREE.IcosahedronGeometry(2.4,1),L('#4f8f3a'));bush.position.set(xDoor+1.2,4.6,3.4);bush.scale.y=1.3;G.add(bush);
 return [mx+nx*9,my+ny*9]}
/* ---------- minimapa y mapa completo ---------- */
const mm=document.getElementById('mm'),mmx=mm.getContext('2d'),fm=document.getElementById('fullmap'),fmc=document.getElementById('fmc'),fmx=fmc.getContext('2d');
let mapC=null,mapOpen=false,fz=.4,fpx=0,fpy=0,fdrag=null;const MS=.5,MDPR=Math.min(2,devicePixelRatio||1);
function buildMap(){mapC=document.createElement('canvas');mapC.width=Math.ceil(WX*MS);mapC.height=Math.ceil(WY*MS);const c=mapC.getContext('2d');c.scale(MS,MS);c.translate(-X0,-Y0);c.lineJoin=c.lineCap='round';
 c.fillStyle='#dcd6ca';c.fillRect(X0,Y0,WX,WY);const col={g:'#a3c98f',pitch:'#8fbf7c',ped:'#efe8da',w:'#86bde3'};
 for(const p of D.polys)if(col[p.k]){c.fillStyle=col[p.k];poly(c,p.p);c.fill()}
 c.strokeStyle='#efe8da';for(const p of D.paths){c.lineWidth=p.w;line(c,p.p);c.stroke()}
 c.strokeStyle='#aaa293';for(const r of D.roads){c.lineWidth=r.w+8;line(c,rpts(r));c.stroke()}
 c.strokeStyle='#ffffff';for(const r of D.roads){c.lineWidth=r.w;line(c,rpts(r));c.stroke()}
 c.fillStyle='#968d7e';for(const p of D.polys)if(p.k==='b'||p.k==='st'){poly(c,p.p);c.fill()}
 c.textAlign='center';c.textBaseline='middle';c.font='700 26px Inter,system-ui,sans-serif';c.lineWidth=6;c.strokeStyle='rgba(255,255,255,.9)';c.fillStyle='#2b2b2b';
 for(const r of D.roads){if(!r.n)continue;let best=null,bl=0;for(let j=0;j<r.i.length-1;j++){const a=r.i[j],b=r.i[j+1],l=Math.hypot(NX(b)-NX(a),NY(b)-NY(a));if(l>bl){bl=l;best=[a,b]}}
  if(!best||bl<c.measureText(r.n).width+20)continue;let an=Math.atan2(NY(best[1])-NY(best[0]),NX(best[1])-NX(best[0]));if(an>Math.PI/2)an-=Math.PI;if(an<-Math.PI/2)an+=Math.PI;
  c.save();c.translate((NX(best[0])+NX(best[1]))/2,(NY(best[0])+NY(best[1]))/2);c.rotate(an);c.strokeText(r.n,0,0);c.fillText(r.n,0,0);c.restore()}}
function blit(c,x0,y0,x1,y1){x0=Math.max(X0,x0);y0=Math.max(Y0,y0);x1=Math.min(X0+WX,x1);y1=Math.min(Y0+WY,y1);if(x1>x0&&y1>y0)c.drawImage(mapC,(x0-X0)*MS,(y0-Y0)*MS,(x1-x0)*MS,(y1-y0)*MS,x0,y0,x1-x0,y1-y0)}
function drawMarks(c,u){const t=P.car||P,w=ROUTE[ri];
 if(w){c.setLineDash([7*u,6*u]);c.strokeStyle='#d99a00';c.lineWidth=3*u;c.beginPath();c.moveTo(t.x,t.y);c.lineTo(w.x,w.y);c.stroke();c.setLineDash([]);
  c.fillStyle='#ffd400';c.strokeStyle='#111';c.lineWidth=2*u;c.beginPath();c.arc(w.x,w.y,8*u,0,7);c.fill();c.stroke()}
 if(cop){c.fillStyle=Math.floor(performance.now()/250)%2?'#ff2b2b':'#2b6bff';c.strokeStyle='#fff';c.lineWidth=1.5*u;c.beginPath();c.arc(cop.x,cop.y,6*u,0,7);c.fill();c.stroke()}}
function arrowAt(c,x,y,a,sz){c.save();c.translate(x,y);c.rotate(a+Math.PI/2);c.fillStyle='#ffd400';c.strokeStyle='#111';c.lineWidth=sz*.22;c.lineJoin='round';
 c.beginPath();c.moveTo(0,-sz);c.lineTo(sz*.75,sz*.75);c.lineTo(0,sz*.3);c.lineTo(-sz*.75,sz*.75);c.closePath();c.fill();c.stroke();c.restore()}
function drawMini(){if(!mapC)return;const sz=mm.width,R=sz/2,t=P.car||P,k=R/300;
 mmx.setTransform(1,0,0,1,0,0);mmx.fillStyle='#dcd6ca';mmx.fillRect(0,0,sz,sz);mmx.save();mmx.beginPath();mmx.arc(R,R,R,0,7);mmx.clip();
 mmx.translate(R,R);mmx.rotate(-Math.PI/2-yaw);mmx.scale(k,k);mmx.translate(-t.x,-t.y);blit(mmx,t.x-440,t.y-440,t.x+440,t.y+440);drawMarks(mmx,1/k*MDPR);mmx.restore();
 arrowAt(mmx,R,R,-Math.PI/2,9*MDPR);const na=-Math.PI-yaw,nr=R-11*MDPR;mmx.font='700 '+(11*MDPR)+'px Inter,system-ui,sans-serif';mmx.textAlign='center';mmx.textBaseline='middle';
 mmx.fillStyle='#111';mmx.beginPath();mmx.arc(R+Math.cos(na)*nr,R+Math.sin(na)*nr,8*MDPR,0,7);mmx.fill();mmx.fillStyle='#fff';mmx.fillText('N',R+Math.cos(na)*nr,R+Math.sin(na)*nr+.5)}
function fitZ(){return Math.min(fmc.clientWidth/WX,fmc.clientHeight/WY)}
function drawFull(){if(!mapC)return;const cw=fmc.clientWidth,ch=fmc.clientHeight;if(fmc.width!==Math.round(cw*MDPR)){fmc.width=Math.round(cw*MDPR);fmc.height=Math.round(ch*MDPR)}
 fmx.setTransform(MDPR,0,0,MDPR,0,0);fmx.fillStyle='#cfc9bd';fmx.fillRect(0,0,cw,ch);fmx.save();fmx.translate(cw/2,ch/2);fmx.scale(fz,fz);fmx.translate(-fpx,-fpy);
 blit(fmx,fpx-cw/2/fz,fpy-ch/2/fz,fpx+cw/2/fz,fpy+ch/2/fz);drawMarks(fmx,1/fz);const t=P.car||P;arrowAt(fmx,t.x,t.y,yaw,12/fz);fmx.restore()}
function clampPan(){fpx=Math.max(X0,Math.min(X0+WX,fpx));fpy=Math.max(Y0,Math.min(Y0+WY,fpy))}
function zoomBy(f){fz=Math.max(fitZ()*.9,Math.min(2,fz*f))}
function openMap(){if(!ready||mapOpen)return;mapOpen=true;joy=null;showJoy();fm.hidden=false;const t=P.car||P;fpx=t.x;fpy=t.y;fz=Math.max(fitZ(),.45);document.getElementById('fmclose').focus()}
function closeMap(){mapOpen=false;fm.hidden=true;fdrag=null;CLK.getDelta()}
mm.addEventListener('click',openMap);mm.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openMap()}});
document.getElementById('fmclose').addEventListener('click',closeMap);
document.getElementById('zin').addEventListener('click',()=>zoomBy(1.5));document.getElementById('zout').addEventListener('click',()=>zoomBy(1/1.5));
fmc.addEventListener('pointerdown',e=>{fdrag={id:e.pointerId,x:e.clientX,y:e.clientY};try{fmc.setPointerCapture(e.pointerId)}catch(_){}});
fmc.addEventListener('pointermove',e=>{if(!fdrag||e.pointerId!==fdrag.id)return;fpx-=(e.clientX-fdrag.x)/fz;fpy-=(e.clientY-fdrag.y)/fz;fdrag.x=e.clientX;fdrag.y=e.clientY;clampPan()});
const endDrag=e=>{if(fdrag&&e.pointerId===fdrag.id)fdrag=null};fmc.addEventListener('pointerup',endDrag);fmc.addEventListener('pointercancel',endDrag);
fmc.addEventListener('wheel',e=>{e.preventDefault();zoomBy(e.deltaY<0?1.2:1/1.2)},{passive:false});
/* paseo del vídeo: Dolores Ibarruri → hacia Zabalburu → General Salazar → Doctores Carmelo Gil → Autonomía */
let ROUTE=[],ri=0,marker=null;
function placeMarker(){const w=ROUTE[ri];if(marker){marker.visible=!!w;if(w)marker.position.set(w.x,HT(w.x,w.y)+13,w.y)}routeEl.hidden=!w;if(w)routeTxt.textContent='Paseo '+(ri+1)+'/'+ROUTE.length+' · '+w.n}
function buildRoute(){if(!AMZ){ROUTE=[];routeEl.hidden=true;setTimeout(()=>{if(marker)marker.visible=false},0);return}let e=null;for(const p of D.paths)if(p.n.startsWith('Dolores Ibarruri')&&p.t==='pe')for(let i=0;i<p.p.length;i+=2)if(!e||p.p[i]>e[0])e=[p.p[i],p.p[i+1]];
 const pts=n=>D.roads.filter(r=>r.n.startsWith(n)).flatMap(r=>r.i.map(i=>[NX(i),NY(i)])),pick=(a,f)=>a.length?a.reduce(f):null;
 const sal=pick(pts('Salazar'),(a,b)=>b[0]>a[0]?b:a),cg=pts('Carmelo Gil'),cgS=pick(cg,(a,b)=>b[1]>a[1]?b:a),cgN=pick(cg,(a,b)=>b[1]<a[1]?b:a);
 ROUTE=[[e,'Por Dolores Ibarruri'],[sal,'Hacia Zabalburu'],[cgS,'Por General Salazar'],[cgN,'Por Doctores Carmelo Gil hasta Autonomía']].filter(w=>w[0]).map(w=>({x:w[0][0],y:w[0][1],n:w[1]}));
 marker=new THREE.Mesh(new THREE.CylinderGeometry(10,10,26,32,1,true),new THREE.MeshBasicMaterial({color:'#ffd400',transparent:true,opacity:.35,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));scene.add(marker);placeMarker()}
function extras(){
 const glass=new THREE.MeshLambertMaterial({color:'#a8cbe0',transparent:true,opacity:.8}),frame=L('#d9dde0'),dome=new THREE.MeshBasicMaterial({color:'#f6f8fa'}),dg=new THREE.SphereGeometry(1.6,10,6,0,Math.PI*2,0,Math.PI/2);
 for(const sk of D.sky)for(let i=0;i<sk.length-2;i+=2){const ax=sk[i],ay=sk[i+1],bx=sk[i+2],by=sk[i+3],l=Math.hypot(bx-ax,by-ay);if(l<4)continue;
  const mx=(ax+bx)/2,my=(ay+by)/2;if(cellAt(mx,my)===1||cellAt(mx,my)===0)continue;const a=Math.atan2(by-ay,bx-ax);
  const g=new THREE.Mesh(new THREE.BoxGeometry(l+.5,2.6,8),glass);g.position.set(mx,HT(mx,my)+1.3,my);g.rotation.y=-a;scene.add(g);
  const f=new THREE.Mesh(new THREE.BoxGeometry(l+.5,.5,9),frame);f.position.set(mx,HT(mx,my)+2.8,my);f.rotation.y=-a;scene.add(f);
  for(let d=6;d<l;d+=14){const o=new THREE.Mesh(dg,dome);o.position.set(ax+(bx-ax)*d/l,HT(ax+(bx-ax)*d/l,ay+(by-ay)*d/l)+3,ay+(by-ay)*d/l);scene.add(o)}}
 const cu=L('#b8724c'),blk=L('#1b1b1b'),stoneC=L('#bdb8ad'),WB=new Map(),wadd=o=>{o.updateMatrix();const g=o.geometry.clone().applyMatrix4(o.matrix);if(g.index)g.toNonIndexed&&0;const k=o.material.uuid+'|'+Math.floor(o.position.x/700)+'|'+Math.floor(o.position.z/700);if(!WB.has(k))WB.set(k,{m:o.material,gs:[]});WB.get(k).gs.push(g.index?g.toNonIndexed():g)};
 for(const p of D.polys){if(p.k!=='w')continue;let x0=1e9,x1=-1e9;for(let i=0;i<p.p.length;i+=2){x0=Math.min(x0,p.p[i]);x1=Math.max(x1,p.p[i])}if(x1-x0<60)continue;
  for(let i=0;i<p.p.length-2;i+=2){const ax=p.p[i],ay=p.p[i+1],bx=p.p[i+2],by=p.p[i+3],l=Math.hypot(bx-ax,by-ay);if(l<.5)continue;const a=Math.atan2(by-ay,bx-ax),mxp=(ax+bx)/2,myp=(ay+by)/2,hy=HT(mxp,myp);
   const cg=new THREE.CylinderGeometry(.38,.38,l+.8,10);cg.rotateZ(Math.PI/2);const rail=new THREE.Mesh(cg,cu);rail.position.set(mxp,hy+3.7,myp);rail.rotation.y=-a;wadd(rail);
   const curb=new THREE.Mesh(new THREE.BoxGeometry(l+1.4,1,1.8),stoneC);curb.position.set(mxp,hy+.5,myp);curb.rotation.y=-a;wadd(curb);
   for(let d=0;d<l;d+=6){const px=ax+(bx-ax)*d/l,py=ay+(by-ay)*d/l,ph=HT(px,py),po=new THREE.Mesh(new THREE.BoxGeometry(.5,2.6,.5),blk);po.position.set(px,ph+2.3,py);wadd(po);const ft=new THREE.Mesh(new THREE.BoxGeometry(1.3,.25,1.3),blk);ft.position.set(px,ph+1.1,py);wadd(ft)}}}
 for(const b of WB.values()){const mg=THREE.BufferGeometryUtils.mergeGeometries(b.gs,false);if(mg){const ms=new THREE.Mesh(mg,b.m);scene.add(ms);addCull(ms)}}}
/* modelos 3D: coches KayKit (CC0) y persona animada */
const MOD={car:{},person:null,clips:[]},CAR_YAW=Math.PI/2,CLK=new THREE.Clock();
function toLambert(o){o.traverse(m=>{if(m.isMesh&&!m.isSkinnedMesh){const old=m.material;m.material=new THREE.MeshLambertMaterial({map:old.map||null,color:old.map?0xffffff:old.color})}})}
function prepCar(sc){toLambert(sc);const b=new THREE.Box3().setFromObject(sc),sz=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3()),k=16/Math.max(sz.x,sz.z);
 sc.scale.setScalar(k);sc.position.set(-c.x*k,-b.min.y*k,-c.z*k);const w=new THREE.Group();w.add(sc);if(sz.z>sz.x)w.rotation.y=CAR_YAW;const o=new THREE.Group();o.add(w);return o}
function loadModels(){if(!THREE.GLTFLoader)return Promise.resolve();const ld=new THREE.GLTFLoader(),one=u=>new Promise(r=>ld.load(u,g=>r(g),undefined,()=>r(null)));
 return Promise.all([
  one('models/person.json').then(g=>{if(g&&THREE.SkeletonUtils){MOD.person=g.scene;MOD.clips=g.animations}}),
  one('models/hombre.glb').then(g=>{if(g&&THREE.SkeletonUtils)MOD.hero=g.scene}),
  one('models/anim_soldier.glb').then(g=>{if(g)MOD.heroClips=g.animations.filter(c=>/^(Idle|Walk|Run)$/.test(c.name)).map(c=>{const k=c.clone();k.name=c.name.toLowerCase();k.tracks=k.tracks.filter(t=>!/\.position$/.test(t.name)).map(t=>{t=t.clone();t.name=t.name.replace(/^mixamorig:?/,'');if(t.name==='Hips.quaternion'){const C=new THREE.Quaternion(-Math.SQRT1_2,0,0,Math.SQRT1_2),q=new THREE.Quaternion(),v=t.values;for(let i=0;i<v.length;i+=4){q.fromArray(v,i).premultiply(C).toArray(v,i)}}return t});return k})})])}
function setAct(u,n){if(u.cur===n)return;const a=u.act[n];if(!a)return;a.reset().fadeIn(.2).play();if(u.cur&&u.act[u.cur])u.act[u.cur].fadeOut(.2);u.cur=n}
/* modelos de coche y persona (cajas de reserva si no cargan los modelos) */
const gBody=new THREE.BoxGeometry(16,3.4,7.6),gCab=new THREE.BoxGeometry(8.5,2.8,7),gRoof=new THREE.BoxGeometry(7.6,.6,6.6),gWheel=new THREE.CylinderGeometry(1.5,1.5,1.2,10),gLamp=new THREE.BoxGeometry(.4,1,1.6),gBar=new THREE.BoxGeometry(1.6,1,2.4);
gWheel.rotateX(Math.PI/2);
const mGlass=L('#24313b'),mWheel=L('#151515'),mFront=new THREE.MeshBasicMaterial({color:'#fff6c0'}),mBack=new THREE.MeshBasicMaterial({color:'#c00000'}),mRed=new THREE.MeshBasicMaterial({color:'#ff2b2b'}),mBlue=new THREE.MeshBasicMaterial({color:'#2b6bff'}),mDark=new THREE.MeshBasicMaterial({color:'#333'});
/* colores reales del parque móvil: blanco, gris plata, gris oscuro, negro, azul marino, rojo, beige */
const CARTINT=[[1,1,1],[1,1,1],[.78,.8,.82],[.78,.8,.82],[.5,.52,.55],[.28,.29,.31],[.28,.29,.31],[.45,.5,.72],[.95,.5,.45],[.9,.85,.72]];
/* 15 modelos de coche propios (estilo europeo actual, sin marcas): perfil lateral extruido, lunas, ruedas con llanta, faros, pilotos y parrilla genérica */
const CARTYPES=[
 /* nombre, largo, alto, ancho, capó, techo del., techo tras., zaga(0 hatch,1 sedán,2 familiar,3 caja), altura cintura, radio rueda, baúl */
 ['urbano',12.6,5.2,5.9,2.2,2.6,-3.6,0,3.3,1.75,0],['compacto',14.6,5.1,6.2,3.1,2.0,-4.4,0,3.3,1.9,0],['berlina',16,5.0,6.4,3.9,1.6,-3.6,1,3.3,2.0,3.2],
 ['berlina_grande',17.6,5.1,6.6,4.4,1.5,-4.0,1,3.4,2.1,3.3],['familiar',16.4,5.2,6.4,3.8,1.9,-7.0,2,3.3,2.0,0],['coupe',15.4,4.5,6.4,4.4,0.6,-3.4,1,3.1,2.0,3.0],
 ['suv_compacto',15.2,5.9,6.4,3.3,1.9,-5.6,0,3.8,2.2,0],['suv_grande',17.2,6.3,6.8,3.9,2.0,-6.8,2,4.0,2.35,0],['monovolumen',16.0,6.2,6.4,2.6,3.6,-6.6,2,3.7,2.05,0],
 ['furgoneta',16.8,7.0,6.6,2.4,4.5,-8.0,3,3.9,2.05,0],['pickup',18.2,6.3,6.6,3.8,1.6,-2.2,1,4.1,2.35,4.2],['taxi',16,5.0,6.4,3.9,1.6,-3.6,1,3.3,2.0,3.2],
 ['policia',16.4,5.2,6.4,3.8,1.9,-7.0,2,3.3,2.0,0],['reparto',19.5,9.2,7.0,3.0,6.5,-9.6,3,4.6,2.2,0],['camion',23,10.5,7.4,3.4,8.2,-11,3,5.0,2.6,0]];
const CARGEO={};
function carGeo(ti){if(CARGEO[ti])return CARGEO[ti];const [nm,Lg,Hh,Wd,hood,rf,rb,rear,belt,wr,trunk]=CARTYPES[ti],L2=Lg/2,gc=.75,bump=belt-.9;
 const sh=new THREE.Shape(),fx=L2-hood;sh.moveTo(-L2,gc);sh.lineTo(L2-.3,gc);sh.lineTo(L2,bump*0.55);sh.quadraticCurveTo(L2,bump,L2-.6,belt-.2);sh.lineTo(fx,belt+.35);
 if(rear===3){sh.lineTo(fx+.2,belt+.5);sh.lineTo(rf+1.2,Hh-.4);sh.quadraticCurveTo(rf+.6,Hh,rf,Hh);sh.lineTo(-L2+.4,Hh);sh.quadraticCurveTo(-L2,Hh,-L2,Hh-.5)}
 else{sh.lineTo(rf,Hh-.15);sh.quadraticCurveTo(rf-.5,Hh,rf-1,Hh);sh.lineTo(rb+.8,Hh);sh.quadraticCurveTo(rb+.3,Hh,rb,Hh-.2);
  if(rear===0){sh.lineTo(-L2+.5,belt+.6);sh.lineTo(-L2,belt-.2)}else if(rear===2){sh.lineTo(-L2+.35,Hh-.35);sh.lineTo(-L2,belt-.2)}else{sh.lineTo(-L2+trunk,belt+.55);sh.lineTo(-L2+.3,belt+.45);sh.lineTo(-L2,belt-.3)}}
 sh.lineTo(-L2,gc);
 const body=new THREE.ExtrudeGeometry(sh,{depth:Wd,bevelEnabled:true,bevelThickness:.35,bevelSize:.3,bevelSegments:2,curveSegments:6});body.translate(0,0,-Wd/2);body.deleteAttribute('uv');
 /* piezas con color de vértice */
 const parts=[],C=new THREE.Color(),put=(g,col)=>{g=g.index?g.toNonIndexed():g;if(g.attributes.uv)g.deleteAttribute('uv');C.set(col);const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[3*i]=C.r;a[3*i+1]=C.g;a[3*i+2]=C.b}g.setAttribute('color',new THREE.BufferAttribute(a,3));parts.push(g)};
 /* lunas: perfil del habitáculo algo más ancho que la carrocería */
 const gl=new THREE.Shape(),gx0=fx+.15,gxr=rear===3?-L2+.6:rear===0?-L2+.9:rear===2?-L2+.6:rb-.2;
 if(rear===3){gl.moveTo(fx+.35,belt+.75);gl.lineTo(rf+1.1,Hh-.75);gl.lineTo(-L2+2.2,Hh-.75);gl.lineTo(-L2+2.2,belt+.75)}
 else{gl.moveTo(gx0+.2,belt+.6);gl.lineTo(rf-.15,Hh-.45);gl.lineTo(rb+.55,Hh-.45);gl.lineTo(rear===1?rb-1.6:gxr+.2,belt+.65)}
 const gg=new THREE.ExtrudeGeometry(gl,{depth:Wd+.9,bevelEnabled:false});gg.translate(0,0,-(Wd+.9)/2);put(gg,'#1d252c');
 /* pilar central */const bp=new THREE.BoxGeometry(.45,Hh-belt-1,Wd+1);bp.translate(rear===3?rf-2:(rf+rb)/2+.3,(Hh+belt)/2,0);put(bp,'#20262b');
 /* ruedas y llantas */const ax=[L2-hood+.2-wr*.2,-L2+2.6+wr*.4];if(ti===14)ax.push(-L2+2.6+wr*.4+5.6);
 for(const x of ax)for(const zs of [1,-1]){const w=new THREE.CylinderGeometry(wr,wr,1.3,12);w.rotateX(Math.PI/2);w.translate(x,wr,zs*(Wd/2-.35));put(w,'#151515');const r=new THREE.CylinderGeometry(wr*.58,wr*.58,1.36,10);r.rotateX(Math.PI/2);r.translate(x,wr,zs*(Wd/2-.33));put(r,'#a3a7ab')}
 /* paso de rueda oscuro */for(const x of ax)for(const zs of [1,-1]){const a=new THREE.BoxGeometry(wr*2.3,.5,.2);a.translate(x,wr*2.05,zs*(Wd/2+.28));put(a,'#1a1a1a')}
 /* faros, pilotos, parrilla, matrícula */
 for(const zs of [1,-1]){const h=new THREE.BoxGeometry(.3,.55,1.3);h.translate(L2+.2,belt-.55,zs*(Wd/2-1.1));put(h,'#f4f3ea');const t=new THREE.BoxGeometry(.3,.55,1.3);t.translate(-L2-.25,belt-.1,zs*(Wd/2-1.0));put(t,'#b3202a')}
 const gr=new THREE.BoxGeometry(.3,.65,Wd*.42);gr.translate(L2+.22,belt-.9,0);put(gr,'#15171a');const pl=new THREE.BoxGeometry(.2,.5,1.9);pl.translate(-L2-.3,belt-1.2,0);put(pl,'#f2f2f2');const pf=pl.clone();pf.translate(2*L2+.55,-.3,0);put(pf,'#f2f2f2');
 /* retrovisores */for(const zs of [1,-1]){const m=new THREE.BoxGeometry(.6,.5,.9);m.translate(fx-.2,belt+.9,zs*(Wd/2+.5));put(m,'#20262b')}
 if(nm==='taxi'){const t=new THREE.BoxGeometry(1.6,.6,.6);t.translate((rf+rb)/2,Hh+.55,0);put(t,'#2bb34a')}
 if(nm==='policia'){const s1=new THREE.BoxGeometry(Lg-1,.6,Wd+.75);s1.translate(0,belt-.2,0);put(s1,'#1e4fa8')}
 if(nm==='reparto'||nm==='camion'){const s1=new THREE.BoxGeometry(.3,.4,Wd);s1.translate(-L2-.2,gc+.3,0);put(s1,'#222')}
 const det=THREE.BufferGeometryUtils.mergeGeometries(parts,false);return CARGEO[ti]={body,det,nm}}
const carDetM=new THREE.MeshLambertMaterial({vertexColors:true});
function carGroup(ti,tint){const G=carGeo(ti),g=new THREE.Group();const b=new THREE.Mesh(G.body,new THREE.MeshLambertMaterial({color:tint}));const d=new THREE.Mesh(G.det,carDetM);b.castShadow=d.castShadow=true;g.add(b,d);return g}
const carTint=ti=>{const nm=CARTYPES[ti][0];if(nm==='taxi'||nm==='policia'||nm==='reparto')return new THREE.Color('#f4f4f2');if(nm==='camion')return new THREE.Color('#e8e6e0');return new THREE.Color().setRGB(...CARTINT[Math.floor(rnd()*CARTINT.length)])};
function carMesh(col,cop){
 {const W=[0,1,1,2,2,3,4,5,6,6,7,8,9,10,11,11,13,14],ti=cop?12:col==='#d62828'?2:W[Math.floor(rnd()*W.length)],g=carGroup(ti,col==='#d62828'?new THREE.Color('#d62828'):carTint(ti));if(cop){const bar=(m,z)=>{const o=new THREE.Mesh(gBar,m);o.position.set(0,CARTYPES[12][2]+.6,z);g.add(o);return o};g.userData.l=[bar(mRed,-1.4),bar(mBlue,1.4)]}scene.add(g);return g}
 const pick='';
 if(MOD.car[pick]){const g=MOD.car[pick].clone();if(!cop&&pick!=='car_taxi'){const tc=new THREE.Color().setRGB(...CARTINT[Math.floor(rnd()*CARTINT.length)]);g.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color.copy(tc)}})}if(cop){const bar=(m,z)=>{const o=new THREE.Mesh(gBar,m);o.position.set(0,6.6,z);g.add(o);return o};g.userData.l=[bar(mRed,-1.4),bar(mBlue,1.4)]}scene.add(g);return g}
 const g=new THREE.Group(),add=(geo,m,x,y,z)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o};
 const body=L(col);add(gBody,body,0,2.9,0);add(gCab,mGlass,-1.2,5.9,0);add(gRoof,cop?L('#f4f4f4'):body,-1.2,7.5,0);
 for(const [x,z] of [[5,3.9],[5,-3.9],[-5,3.9],[-5,-3.9]])add(gWheel,mWheel,x,1.5,z);
 add(gLamp,mFront,8,3.2,2.6);add(gLamp,mFront,8,3.2,-2.6);add(gLamp,mBack,-8,3.2,2.6);add(gLamp,mBack,-8,3.2,-2.6);
 if(cop){add(new THREE.BoxGeometry(16.1,1,7.7),L('#1a4fd6'),0,3.4,0);g.userData.l=[add(gBar,mRed,-1.2,8.3,-1.4),add(gBar,mBlue,-1.2,8.3,1.4)]}
 scene.add(g);return g}
const gLeg=new THREE.CylinderGeometry(.8,.8,2.6,6),gTorso=new THREE.CylinderGeometry(1.25,1,2.8,8),gHead=new THREE.SphereGeometry(1,10,8),gArrow=new THREE.ConeGeometry(1.4,2.8,4);gArrow.rotateX(Math.PI);
const mPants=L('#2a2f3a'),mSkin=L('#e0b48c'),mYellow=new THREE.MeshBasicMaterial({color:'#ffd400'});
function pedMesh(shirt,me){
 if(MOD.person){const hero=me&&MOD.hero&&MOD.heroClips&&MOD.heroClips.length,g=new THREE.Group();g.rotation.order='YXZ';const m=THREE.SkeletonUtils.clone(hero?MOD.hero:MOD.person),b=new THREE.Box3().setFromObject(m);let h=b.max.y-b.min.y;if(!(h>.1&&h<100))h=1.8;m.scale.multiplyScalar(7.2/h);
  m.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.material=o.material.clone();o.material.metalness=0;o.material.roughness=.85;if(hero){const mn=o.material.name;if(mn==='Wolf3D_Headwear'){o.visible=false}else if(mn==='Wolf3D_Outfit_Top'){o.material.map=null;o.material.color.set('#74797f')}else if(mn==='Wolf3D_Outfit_Bottom'){o.material.map=null;o.material.color.set('#2c3d5c')}else if(mn==='Wolf3D_Outfit_Footwear'){o.material.map=null;o.material.color.set('#e6e6e2')}else if(o.material.map)o.material.map.colorSpace=THREE.NoColorSpace;o.castShadow=true}else o.material.color.set(/joint/i.test(o.material.name)?'#2a2f3a':shirt)}});
  const w=new THREE.Group();w.rotation.y=hero?-Math.PI/2:Math.PI/2;w.add(m);g.add(w);const mixer=new THREE.AnimationMixer(m),act={};for(const c of (hero?MOD.heroClips:MOD.clips))if(['idle','walk','run','sneak_pose'].includes(c.name))act[c.name]=mixer.clipAction(c);if(!act.sneak_pose&&act.idle)act.sneak_pose=act.idle;
  g.userData={mixer,act,cur:null,w};if(me){const a=new THREE.Mesh(gArrow,mYellow);a.scale.setScalar(.7);a.position.y=11.5;g.add(a);g.userData.arrow=a;
   const bat=new THREE.Mesh(new THREE.CylinderGeometry(.22,.42,6,8),L('#8a5a2b'));bat.position.set(1.4,4.6,1.7);bat.rotation.z=-.9;bat.visible=false;g.add(bat);
   const gun=new THREE.Group(),gb=new THREE.Mesh(new THREE.BoxGeometry(1.7,.55,.35),L('#1d1d1d')),gh=new THREE.Mesh(new THREE.BoxGeometry(.45,1,.33),L('#1d1d1d'));gb.position.x=.4;gh.position.set(-.2,-.6,0);gun.add(gb,gh);gun.position.set(2.3,4.6,1.5);gun.visible=false;g.add(gun);g.userData.wpn=[null,bat,gun];attachWeapons(g,m)}
  if(act.walk)setAct(g.userData,'walk');if(act.walk)mixer.update(rnd()*1.2);scene.add(g);return g}
 const g=new THREE.Group();g.rotation.order='YXZ';const add=(geo,m,y)=>{const o=new THREE.Mesh(geo,m);o.position.y=y;g.add(o);return o};
 add(gLeg,mPants,1.3);add(gTorso,L(shirt),4);add(gHead,mSkin,6.1);if(me)g.userData.arrow=add(gArrow,mYellow,10);scene.add(g);return g}

/* ---------- tráfico ---------- */
const adj=[],edges=[];
function buildGraph(){const inside=i=>NX(i)>=X0&&NX(i)<=X0+WX&&NY(i)>=Y0&&NY(i)<=Y0+WY;
 const add=(a,b,r)=>{const dx=NX(b)-NX(a),dy=NY(b)-NY(a),l=Math.hypot(dx,dy);if(l<1)return;const e={a,b,r,L:l,ux:dx/l,uy:dy/l,off:r.o?0:r.w/4};(adj[a]||(adj[a]=[])).push(e);edges.push(e)};
 for(const r of D.roads)for(let k=0;k<r.i.length-1;k++){const a=r.i[k],b=r.i[k+1];if(!inside(a)||!inside(b))continue;if(r.o!==-1)add(a,b,r);if(r.o!==1)add(b,a,r)}}
function nextEdge(e){const all=adj[e.b]||[];let o=all.filter(n=>n.b!==e.a&&n.ux*e.ux+n.uy*e.uy>-.6);if(!o.length)o=all.filter(n=>n.b!==e.a);if(!o.length)o=all;return o.length?o[Math.floor(rnd()*o.length)]:null}

const P={x:0,y:0,a:0,car:null,mesh:null},START={x:0,y:0};
const cars=[],peds=[];
const carCols=['#2b6cb0','#e9e4d8','#222','#7a8b99','#2f855a','#c05621','#e0b100','#6b46c1','#e9e4d8'];
const shirts=['#e53e3e','#3182ce','#38a169','#dd6b20','#805ad5','#f6e05e','#ed64a6','#f0f0f0','#2d3748'];
const gTire=new THREE.TorusGeometry(1.6,.28,6,18),gTube=new THREE.CylinderGeometry(.2,.2,1,6);
function bikeMesh(col){const g=new THREE.Group(),fr=L(col),bk=L('#1b1b1b'),add=(geo,m,x,y,z)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z||0);g.add(o);return o};
 add(gTire,bk,-2.6,1.9);add(gTire,bk,2.6,1.9);
 const bar=(x1,y1,x2,y2,m)=>{const o=new THREE.Mesh(gTube,m||fr),dx=x2-x1,dy=y2-y1;o.scale.y=Math.hypot(dx,dy);o.position.set((x1+x2)/2,(y1+y2)/2,0);o.rotation.z=-Math.atan2(dx,dy);g.add(o)};
 bar(-2.6,1.9,-.8,4.3);bar(-.8,4.3,-.3,2);bar(-.3,2,-2.6,1.9);bar(-.8,4.3,1.8,4.5);bar(-.3,2,1.8,4.2);bar(1.9,4.8,2.6,1.9);bar(-.8,4.3,-.9,4.9,bk);bar(1.9,4.8,1.8,5.6,bk);
 add(new THREE.BoxGeometry(1.4,.35,.7),bk,-.95,5);add(new THREE.BoxGeometry(.3,.3,2.6),bk,1.8,5.6);addCrank(g);scene.add(g);return g}
function mkBike(x,y,a,col){const c={x,y,a,v:0,npc:false,bike:true,e:null,t:0,cop:false,wait:0,stuck:0,mesh:bikeMesh(col)};cars.push(c);return c}
function mkCar(x,y,a,col,npc,cop){const c={x,y,a,v:0,npc,e:null,t:0,cop:!!cop,wait:0,stuck:0,mesh:carMesh(col,cop)};cars.push(c);return c}
function placeNpc(c){for(let k=0;k<400;k++){const e=edges[Math.floor(rnd()*edges.length)];if(e.L<30)continue;const t=rnd()*e.L,x=NX(e.a)+e.ux*t-e.uy*e.off,y=NY(e.a)+e.uy*t+e.ux*e.off,o=P.car||P,dd=Math.hypot(x-o.x,y-o.y);
  if(dd<220||(dd>1000&&k<380)||cars.some(q=>q!==c&&Math.hypot(q.x-x,q.y-y)<30))continue;c.e=e;c.t=t;c.x=x;c.y=y;c.a=Math.atan2(e.uy,e.ux);c.v=.7;return true}return false}
function mkPed(x,y,flee){peds.push({x,y,a:rnd()*6.28,t:0,down:0,flee:flee||0,ph:rnd()*6,mesh:pedMesh(shirts[Math.floor(rnd()*shirts.length)],false)})}

let stars=0,calm=0,cop=null,bust=0,shake=0,frame=0,moved=false,enteredAt=-999,ready=false,yaw=0,camD=24;
function drawStars(){starsEl.innerHTML=[0,1,2,3,4].map(i=>'<span class="'+(i<stars?'on':'')+'">★</span>').join('')}
let toastT;function toast(t){toastEl.textContent=t;toastEl.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>toastEl.hidden=true,1700)}
function addStar(){stars=Math.min(5,stars+1);calm=0;drawStars()}
function nearestCar(){let best=null,bd=20;for(const c of cars){if(c.cop||(c.amb&&c.state!=='leave'))continue;const d=Math.hypot(c.x-P.x,c.y-P.y);if(d<bd){bd=d;best=c}}return best}
function act(){if(!ready||mapOpen)return;if(stAct())return;
 if(P.car){const c=P.car;let ok=false;
  for(const s of [-1,1]){const ex=c.x+Math.cos(c.a+s*Math.PI/2)*9,ey=c.y+Math.sin(c.a+s*Math.PI/2)*9;if(cellAt(ex,ey)!==0){P.x=ex;P.y=ey;ok=true;break}}
  if(!ok){P.x=c.x;P.y=c.y}P.a=c.a;P.car=null;actBtn.textContent='ENTRAR'}
 else{const c=nearestCar();if(!c){toast('No hay coche cerca');return}
  if(c.npc){c.npc=false;c.v=0;mkPed(c.x+Math.cos(c.a-Math.PI/2)*9,c.y+Math.sin(c.a-Math.PI/2)*9,150);addStar();toast('¡Coche robado!')}
  P.car=c;enteredAt=frame;actBtn.textContent='SALIR'}}
actBtn.addEventListener('click',act);
const WEAP=[{n:'Puños',b:'PUÑO',r:9,cd:20},{n:'Bate',b:'BATE',r:12,cd:26},{n:'Pistola',b:'DISPARA',r:190,cd:16}];let wi=0,cool=0,swing=0,RUN=false,jumpReq=false;const FX=[];
const bAtk=document.getElementById('bAtk'),bWpn=document.getElementById('bWpn'),bJump=document.getElementById('bJump'),bRun=document.getElementById('bRun');
let AC=null;function sfx(t){try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();const len=t==='shot'?.28:t==='jump'?.08:.14,b=AC.createBuffer(1,Math.floor(AC.sampleRate*len),AC.sampleRate),d=b.getChannelData(0);
 for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,t==='shot'?4:2);const n=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();n.buffer=b;f.type='lowpass';f.frequency.value=t==='shot'?3000:t==='jump'?900:420;g.gain.value=t==='shot'?.5:.7;n.connect(f);f.connect(g);g.connect(AC.destination);n.start()}catch(e){}}
const fxTex=glowTexFX();function glowTexFX(){const c=document.createElement('canvas');c.width=c.height=64;const q=c.getContext('2d'),gr=q.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,230,1)');gr.addColorStop(.35,'rgba(255,210,90,.8)');gr.addColorStop(1,'rgba(255,140,40,0)');q.fillStyle=gr;q.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)}
function flash(x,y,z,sz){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:fxTex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));s.position.set(x,z,y);s.scale.set(sz,sz,1);scene.add(s);FX.push({o:s,t:7})}
function tracer(x1,y1,z1,x2,y2,z2){const g=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x1,z1,y1),new THREE.Vector3(x2,z2,y2)]),l=new THREE.Line(g,new THREE.LineBasicMaterial({color:0xfff2a0}));scene.add(l);FX.push({o:l,t:4})}
function setWeapon(i){wi=i;bWpn.textContent='Arma: '+WEAP[wi].n;bAtk.textContent=WEAP[wi].b;const u=P.mesh&&P.mesh.userData;if(u&&u.wpn)u.wpn.forEach((m,k)=>{if(m)m.visible=k===wi})}
function attack(){if(!ready||mapOpen||P.car||cool>0)return;const w=WEAP[wi],ca=Math.cos(P.a),sa=Math.sin(P.a),hz=HT(P.x,P.y)+(P.z||0);cool=w.cd;swing=10;
 if(wi<2){sfx('punch');let hit=null,bd=w.r;for(const p of peds){if(p.dead)continue;const dx=p.x-P.x,dy=p.y-P.y,d=Math.hypot(dx,dy);if(d<bd&&(dx*ca+dy*sa)/(d||1)>.45){bd=d;hit=p}}
  if(hit){const r=hurtPed(hit,wi?30+rnd()*18:11+rnd()*8,P.a,'blunt');const px=hit.x+ca*2,py=hit.y+sa*2;if(cellAt(px,py)!==0){hit.x=px;hit.y=py}flash(hit.x,hit.y,HT(hit.x,hit.y)+5,4);addStar();toast(r==='dead'?'¡Lo has dejado seco!':r==='down'?'¡Al suelo!':wi?'¡Batazo!':'¡Puñetazo!')}
  for(const p of peds)if(!p.down&&!p.flee&&Math.hypot(p.x-P.x,p.y-P.y)<60&&hit){p.flee=120;p.a=Math.atan2(p.y-P.y,p.x-P.x)}return}
 sfx('shot');const ox=P.x+ca*3,oy=P.y+sa*3;let bd=w.r,hp=null,hc=null;
 for(const p of peds){if(p.dead)continue;const dx=p.x-ox,dy=p.y-oy,f=dx*ca+dy*sa,l=Math.abs(-dx*sa+dy*ca);if(f>0&&f<bd&&l<3.5){bd=f;hp=p}}
 for(const c of cars){const dx=c.x-ox,dy=c.y-oy,f=dx*ca+dy*sa,l=Math.abs(-dx*sa+dy*ca);if(f>0&&f<bd&&l<(c.bike?2.5:5)){bd=f;hp=null;hc=c}}
 for(let d=3;d<bd;d+=3)if(cellAt(ox+ca*d,oy+sa*d)===0){bd=d;hp=null;hc=null;break}
 const ex=ox+ca*bd,ey=oy+sa*bd;tracer(ox,oy,hz+4.6,ex,ey,HT(ex,ey)+4.6);flash(ox+ca*1.5,oy+sa*1.5,hz+4.6,3.5);flash(ex,ey,HT(ex,ey)+4.6,4);
 if(hp){const head=!hp.down&&rnd()<.15,r=hurtPed(hp,head?150:34+rnd()*24,P.a,'gun');addStar();toast(head?'¡Tiro en la cabeza!':r==='dead'?'Ha muerto':r==='down'?'Herido, cae al suelo':'Herido, huye')}
 if(hc&&hc.cop){hc.hp=(hc.hp??6)-1;if(hc.hp<=0){flash(hc.x,hc.y,HT(hc.x,hc.y)+6,26);removeCop();toast('¡Patrulla fuera de combate!')}}
 if(!stars)addStar();for(const p of peds)if(!p.down&&Math.hypot(p.x-ox,p.y-oy)<220){p.flee=180;p.a=Math.atan2(p.y-oy,p.x-ox)}}
const hold=(el,on,off)=>{el.addEventListener('pointerdown',e=>{e.preventDefault();on()});if(off){for(const ev of ['pointerup','pointercancel','pointerleave'])el.addEventListener(ev,off)}el.addEventListener('contextmenu',e=>e.preventDefault())};
hold(bAtk,attack);hold(bJump,()=>{jumpReq=true});hold(bRun,()=>{RUN=true;bRun.classList.add('on');bRun.setAttribute('aria-pressed','true')},()=>{RUN=false;bRun.classList.remove('on');bRun.setAttribute('aria-pressed','false')});
bWpn.addEventListener('click',()=>setWeapon((wi+1)%WEAP.length));

/* ---------- controles ---------- */
const keys={};
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();if(k==='m'&&!e.repeat){mapOpen?closeMap():openMap();return}if(k==='escape'&&mapOpen){closeMap();return}if(mapOpen)return;if((k==='e'||k==='enter')&&!e.repeat){act();return}if(k===' '){if(!e.repeat)jumpReq=true;return}if(k==='f'){attack();return}if(k==='q'&&!e.repeat){setWeapon((wi+1)%WEAP.length);return}keys[k]=true});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false});
let joy=null;const JR=55;
function showJoy(){if(!joy){jbEl.hidden=jkEl.hidden=true;return}jbEl.hidden=jkEl.hidden=false;jbEl.style.left=joy.sx+'px';jbEl.style.top=joy.sy+'px';jkEl.style.left=(joy.sx+joy.x)+'px';jkEl.style.top=(joy.sy+joy.y)+'px'}
cv.addEventListener('pointerdown',e=>{if(joy)return;joy={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:0,y:0};try{cv.setPointerCapture(e.pointerId)}catch(_){}showJoy()});
cv.addEventListener('pointermove',e=>{if(!joy||e.pointerId!==joy.id)return;let x=e.clientX-joy.sx,y=e.clientY-joy.sy;const m=Math.hypot(x,y);if(m>JR){x*=JR/m;y*=JR/m}joy.x=x;joy.y=y;showJoy()});
const endJoy=e=>{if(joy&&e.pointerId===joy.id){joy=null;showJoy()}};
cv.addEventListener('pointerup',endJoy);cv.addEventListener('pointercancel',endJoy);
addEventListener('contextmenu',e=>e.preventDefault());
function input(){if(joy)return [joy.x/JR,joy.y/JR];
 return [(keys.arrowright||keys.d?1:0)-(keys.arrowleft||keys.a?1:0),(keys.arrowdown||keys.s?1:0)-(keys.arrowup||keys.w?1:0)]}

/* ---------- física ---------- */
const CL=8,CW=4,CR=14;
function blocked(x,y,a,c){const ca=Math.cos(a),sa=Math.sin(a),l=c&&c.bike?4:CL,w=c&&c.bike?1.2:CW;
 for(const [u,v] of [[l,w],[l,-w],[-l,w],[-l,-w],[l,0],[-l,0]])if(cellAt(x+u*ca-v*sa,y+u*sa+v*ca)===0)return true;return false}
function moveCar(c){const nx=c.x+Math.cos(c.a)*c.v,ny=c.y+Math.sin(c.a)*c.v;
 if(blocked(nx,ny,c.a,c)){if(c===P.car&&Math.abs(c.v)>1.2)shake=12;c.v*=-.3}else{c.x=nx;c.y=ny}
 const s=cellAt(c.x,c.y);if(s===3||s===4)c.v*=.97}
function drivePlayer(c,jx,jy){const th=-jy,bk=!!c.bike;
 if(th>.1)c.v+=(bk?.035*(RUN||keys.shift?1.6:1):.045)*th;else if(th<-.1)c.v-=(c.v>0?.07:.03)*-th;else c.v*=.985;
 {const ca=Math.cos(c.a),sa=Math.sin(c.a);c.v-=(HT(c.x+ca*6,c.y+sa*6)-HT(c.x-ca*6,c.y-sa*6))/12*.04}
 c.v=Math.max(bk?-.3:-.8,Math.min(bk?(RUN||keys.shift?1.7:1.25):2.4,c.v));
 const na=c.a+jx*(bk?.055:.035)*Math.min(1,Math.abs(c.v)/(bk?.3:.6))*Math.sign(c.v||1);if(!blocked(c.x,c.y,na,c))c.a=na;moveCar(c)}
function driveTo(c,jx,jy,maxV){const ta=Math.atan2(jy,jx);let na=c.a;const d=ad(ta,c.a),k=Math.min(1,Math.abs(c.v)/.8+.25);
 if(Math.abs(d)<2.3||c.v>.6){c.v+=.06;na=c.a+Math.sign(d)*Math.min(Math.abs(d),.06)*k}else{c.v-=.04;const d2=ad(ta+Math.PI,c.a);na=c.a+Math.sign(d2)*Math.min(Math.abs(d2),.05)*k}
 if(!blocked(c.x,c.y,na))c.a=na;c.v*=.99;c.v=Math.max(-.8,Math.min(maxV,c.v));moveCar(c)}
function obstacleAhead(c,ux,uy){const chk=(x,y,r)=>{const dx=x-c.x,dy=y-c.y,f=dx*ux+dy*uy,l=Math.abs(dx*uy-dy*ux);return f>0&&f<r&&l<7};
 for(const o of cars)if(o!==c&&chk(o.x,o.y,24))return true;if(!P.car&&!P.inside&&chk(P.x,P.y,18))return true;
 for(const p of peds)if(!p.down&&chk(p.x,p.y,16))return true;return false}
function npcCar(c){if((frame+c.t*7|0)%90===0){const o=P.car||P;if(Math.hypot(c.x-o.x,c.y-o.y)>1300){placeNpc(c);return}}let target=c.e.r.w>=50?1:.75;{const e=c.e,wm=TLN.get(e.b);if(wm!==undefined){const rem=e.L-c.t,sd=wm/2+13;if(rem>sd-3&&rem<sd+70){const ang=Math.atan2(NY(e.a)-NY(e.b),NX(e.a)-NX(e.b)),st=tlState(Math.abs(Math.cos(ang))>.7071?0:1);if(st==='r'||(st==='a'&&rem>sd+12))target=Math.min(target,Math.max(0,(rem-sd)/60))}}}if(c.wait>150){if(++c.wait>230)c.wait=0}else if(obstacleAhead(c,c.e.ux,c.e.uy)){target=0;c.wait++}else c.wait=0;
 c.v+=(target-c.v)*.1;c.t+=c.v;while(c.t>=c.e.L){c.t-=c.e.L;const n=nextEdge(c.e);if(!n){placeNpc(c);return}c.e=n}
 const f=c.e,tx=NX(f.a)+f.ux*c.t-f.uy*f.off,ty=NY(f.a)+f.uy*c.t+f.ux*f.off;c.x+=(tx-c.x)*.3;c.y+=(ty-c.y)*.3;c.a+=ad(Math.atan2(f.uy,f.ux),c.a)*.15}
function spawnCop(){const t=P.car||P;for(let k=0;k<80;k++){const e=edges[Math.floor(rnd()*edges.length)],x=NX(e.a),y=NY(e.a),d=Math.hypot(x-t.x,y-t.y),a=Math.atan2(t.y-y,t.x-x);
  if(d>400&&d<800&&!blocked(x,y,a)){cop=mkCar(x,y,a,'#f4f4f4',false,true);return}}}
function removeCop(){if(cop){scene.remove(cop.mesh);cars.splice(cars.indexOf(cop),1);cop=null}}
function arrest(){toast('¡DETENIDO!');stars=0;drawStars();removeCop();if(P.car){P.car=null;actBtn.textContent='ENTRAR'}P.x=START.x;P.y=START.y;bust=0}
function placeName(x,y){let best='',bd=10;const seg=(ax,ay,bx,by)=>{const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/l));return Math.hypot(x-ax-dx*t,y-ay-dy*t)};
 for(const r of D.roads){if(!r.n)continue;for(let j=0;j<r.i.length-1;j++){const d=seg(NX(r.i[j]),NY(r.i[j]),NX(r.i[j+1]),NY(r.i[j+1]))-r.w/2;if(d<bd){bd=d;best=r.n}}}
 if(best)return best;bd=10;for(const p of D.paths){if(!p.n)continue;for(let j=0;j<p.p.length-2;j+=2){const d=seg(p.p[j],p.p[j+1],p.p[j+2],p.p[j+3]);if(d<bd){bd=d;best=p.n}}}
 return best||(cellAt(x,y)===3?'Parque':BARRIO)}

function update(){frame++;if(cool>0)cool--;if(swing>0)swing--;const [jx,jy]=input();if(jx||jy)moved=true;
 if(P.car)drivePlayer(P.car,jx,jy);
 else{const m=Math.min(1,Math.hypot(jx,jy)),run=RUN||keys.shift;P.mv=m>.1?(run?1:.4):0;
  if(jumpReq&&!P.z){P.vz=1.15;sfx('jump')}jumpReq=false;if(P.z||P.vz){P.z=(P.z||0)+P.vz;P.vz-=.09;if(P.z<=0){P.z=0;P.vz=0}}
  if(m>.1){P.a=yaw+Math.atan2(jx,-jy);const sp=(run?.42:.2)*m,nx=P.x+Math.cos(P.a)*sp,ny=P.y+Math.sin(P.a)*sp;if(P.inside){if(stWalk(nx,P.y))P.x=nx;if(stWalk(P.x,ny))P.y=ny}else{if(cellAt(nx,P.y)!==0)P.x=nx;if(cellAt(P.x,ny)!==0)P.y=ny}
   yaw+=ad(P.a,yaw)*.04*Math.max(0,-jy/m)}
  for(const c of cars){if(P.inside)break;const d=Math.hypot(P.x-c.x,P.y-c.y);if(d<8&&d>0){const q=(8-d)/d;if(cellAt(P.x+(P.x-c.x)*q,P.y+(P.y-c.y)*q)!==0){P.x+=(P.x-c.x)*q;P.y+=(P.y-c.y)*q}}}}
 for(const c of cars){if(c.npc)npcCar(c);else if(c!==P.car&&c!==cop&&!(c.amb&&c.state!=='leave')){c.v*=.95;moveCar(c)}}
 if(stars>0&&P.inside){if(cop)removeCop();if(++calm>600){stars--;calm=0;drawStars();if(!stars)toast('Has despistado a la policía en el metro')}}
 else if(stars>0){if(!cop)spawnCop();
  if(cop){const t=P.car||P,dx=t.x-cop.x,dy=t.y-cop.y,d=Math.hypot(dx,dy)||1,ox=cop.x,oy=cop.y;driveTo(cop,dx/d,dy/d,1.9+stars*.12);
   if(Math.hypot(cop.x-ox,cop.y-oy)<.1&&d>40){if(++cop.stuck>90)removeCop()}else cop.stuck=0;
   if(cop){if(d>330)calm+=2;else calm=0;if(!P.car&&d<12)arrest();else if(P.car&&d<20&&Math.abs(P.car.v)<.2){if(++bust>100)arrest()}else bust=0}}
  else calm++;
  if(calm>600){stars--;calm=0;drawStars();if(!stars){toast('Has despistado a la policía');removeCop()}}}
 else if(cop)removeCop();
 for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){const A=cars[i],B=cars[j],dx=B.x-A.x,dy=B.y-A.y,d=Math.hypot(dx,dy)||1;
  const cr=(A.bike?4:7)+(B.bike?4:7);if(d<cr){const p=(cr-d)/2,nx=dx/d,ny=dy/d;if(!A.npc&&!blocked(A.x-nx*p,A.y-ny*p,A.a,A)){A.x-=nx*p;A.y-=ny*p}if(!B.npc&&!blocked(B.x+nx*p,B.y+ny*p,B.a,B)){B.x+=nx*p;B.y+=ny*p}
   if((A===P.car||B===P.car)&&Math.abs(P.car.v)>1)shake=9;if(!A.npc)A.v*=.7;if(!B.npc)B.v*=.7}}
 for(const p of peds){if(pedTick(p))continue;
  for(const c of [P.car,cop]){if(!c)continue;const d=Math.hypot(p.x-c.x,p.y-c.y);
   if(d<8&&Math.abs(c.v)>.6){const r=hurtPed(p,Math.abs(c.v)*42,c.a,'blunt');if(r==='hit'){p.down=150;p.fall=0;p.stag=0}p.a=c.a;const px=p.x+Math.cos(c.a)*6,py=p.y+Math.sin(c.a)*6;if(cellAt(px,py)!==0){p.x=px;p.y=py}if(c===P.car)addStar()}
   else if(d<30&&Math.abs(c.v)>.8&&!p.flee){p.flee=90;p.a=Math.atan2(p.y-c.y,p.x-c.x)}}
  if(p.down)continue;if(p.flee)p.flee--;if(--p.t<=0){p.a+=(rnd()-.5)*2;p.t=60+rnd()*140}
  const sp=p.flee?.28:.08,nx=p.x+Math.cos(p.a)*sp,ny=p.y+Math.sin(p.a)*sp,v=cellAt(nx,ny);
  if(walkable(v)||(p.flee&&v===1)){p.x=nx;p.y=ny;p.ph+=sp*1.4}else{p.a+=Math.PI*.5+rnd();p.t=40}}
 ambTick();stTick();
 if(ROUTE[ri]){const t=P.car||P;if(Math.hypot(t.x-ROUTE[ri].x,t.y-ROUTE[ri].y)<20){ri++;toast(ri<ROUTE.length?'¡Bien! Sigue el paseo':'¡Paseo completado!');placeMarker()}}
 if(frame%12===0){const t=P.car||P;streetEl.textContent=P.inside?'Estación de Ametzola':placeName(t.x,t.y);
  document.body.classList.toggle('incar',!!(P.car&&!P.car.bike)||!!(P.car&&P.car.bike));
  let h='';if(!moved)h='Arrastra el dedo para moverte · CORRER, SALTAR y PUÑO a la derecha · ordenador: flechas, Mayús, espacio, F, Q y E';
  else if(P.inside)h='Estación de Ametzola · baja al andén por las escaleras · para salir vuelve junto a la entrada y pulsa SALIR';
  else if(stNear())h='Pulsa ENTRAR para bajar a la estación de Ametzola';
  else if(!P.car&&nearestCar()&&nearestCar().bike)h='Pulsa ENTRAR para montar en la bici';
  else if(!P.car&&nearestCar())h='Pulsa ENTRAR para subir al coche';
  else if(P.car&&frame-enteredAt<300)h='Arriba acelera, abajo frena, a los lados giras · SALIR para bajarte';
  else if(stars&&frame%400<200)h='¡Te busca la policía! Aléjate para despistarla';
  hintEl.textContent=h;hintEl.hidden=!h}}

/* ---------- v31: pose en bici, arma en la mano, heridos, ambulancias y paradas reales ---------- */
const tTex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t};
const TUNE={hipX:-.95,kneeX:1.15,legAmp:.45,kneeAmp:.45,spineX:.6,armX:0,armY:-1.45,armZ:.38,foreX:0,foreY:-.25,gunArmX:0,gunArmY:1.5,gunArmZ:.05,gunFore:0};
function boneMap(m){const b={};m.traverse(o=>{if(o.isBone)b[o.name.replace(/^mixamorig:?/,'')]=o});return b}
function poseBike(u,ph){const b=u.b;if(!b||!b.Hips)return;const T=TUNE,s=Math.sin(ph),c=Math.cos(ph);
 b.Spine.rotation.set(T.spineX*.5,0,0);if(b.Spine1)b.Spine1.rotation.set(T.spineX*.5,0,0);
 b.LeftUpLeg.rotation.set(T.hipX+s*T.legAmp,0,0);b.RightUpLeg.rotation.set(T.hipX-s*T.legAmp,0,0);
 b.LeftLeg.rotation.set(T.kneeX+c*T.kneeAmp,0,0);b.RightLeg.rotation.set(T.kneeX-c*T.kneeAmp,0,0);
 if(b.LeftFoot){b.LeftFoot.rotation.set(.2,0,0);b.RightFoot.rotation.set(.2,0,0)}
 b.LeftArm.rotation.set(T.armX,T.armY||0,-T.armZ);b.RightArm.rotation.set(T.armX,-(T.armY||0),T.armZ);b.LeftForeArm.rotation.set(T.foreX,T.foreY||0,0);b.RightForeArm.rotation.set(T.foreX,-(T.foreY||0),0)}
function poseGun(u){const b=u.b;if(!b||!b.RightArm)return;b.RightArm.rotation.set(TUNE.gunArmX,TUNE.gunArmY,TUNE.gunArmZ);b.RightForeArm.rotation.set(TUNE.gunFore,0,0);if(b.RightHand)b.RightHand.rotation.set(0,0,0)}
function attachWeapons(g,m){const u=g.userData,b=u.b=boneMap(m),hand=b.RightHand;if(!hand||!u.wpn)return;m.updateMatrixWorld(true);const ws=new THREE.Vector3();hand.getWorldScale(ws);const k=1/(ws.x||1);
 const [,bat,gun]=u.wpn;
 for(const o of [bat,gun]){if(!o)continue;g.remove(o);o.rotation.set(0,0,0);hand.add(o);o.scale.setScalar(k)}
 bat.position.set(0,1.0*k,.15*k);bat.rotation.set(0,0,0);bat.userData.base=bat.position.y;
 gun.position.set(-.38*k,.3*k,0);gun.scale.setScalar(k*.6);gun.rotation.set(0,0,Math.PI);u.gunM=gun}
/* daño */
const BLOOD=new THREE.MeshBasicMaterial({color:'#5a0b0b',transparent:true,opacity:.85,depthWrite:false});
function bloodPool(p,r){const m=new THREE.Mesh(new THREE.CircleGeometry(1,20),BLOOD);m.rotation.x=-Math.PI/2;const ox=p.x+Math.cos(p.a)*3,oy=p.y+Math.sin(p.a)*3;m.position.set(ox,HT(ox,oy)+.15,oy);m.scale.setScalar(.3);scene.add(m);p.pool={m,r}}
function spray(x,y,z){for(let i=0;i<6;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({color:'#8a0000',transparent:true,opacity:.85,depthWrite:false}));s.position.set(x+(rnd()-.5)*2.4,z+(rnd()-.5)*2,y+(rnd()-.5)*2.4);s.scale.set(.9,.9,1);scene.add(s);FX.push({o:s,t:5+i})}}
const VICT=[];
function hurtPed(p,dmg,a,kind){if(p.dead)return 'dead';p.hp=(p.hp??100)-dmg;
 if(kind!=='blunt')spray(p.x,p.y,HT(p.x,p.y)+5.5);
 if(p.hp<=0){p.dead=true;p.down=1e9;p.fall=p.fall||0;p.a=a;if(!p.pool)bloodPool(p,3.2);if(!VICT.includes(p))VICT.push(p);p.vt=frame;return 'dead'}
 if(p.hp<45){if(!p.wounded){p.wounded=true;p.down=1100+rnd()*600;p.fall=p.fall||0;p.a=a;if(kind!=='blunt'&&!p.pool)bloodPool(p,2.6);if(!VICT.includes(p))VICT.push(p);p.vt=frame}return 'down'}
 p.stag=24;p.flee=280;p.fleeA=a;return 'hit'}
function pedTick(p){/* devuelve true si el peatón no debe moverse este fotograma */
 if(p.pool&&p.pool.m.scale.x<p.pool.r)p.pool.m.scale.multiplyScalar(1.012);
 if(p.dead||p.medic)return true;
 if(p.down>0){if(p.wounded&&p.fall>=1&&frame%2===0){const ca=Math.cos(p.a),sa=Math.sin(p.a),nx=p.x+ca*.035,ny=p.y+sa*.035;if(walkable(cellAt(nx,ny))){p.x=nx;p.y=ny}}
  if(!--p.down){p.flee=200;p.fall=0;if(p.wounded){p.wounded=false;p.limp=true;p.hp=Math.max(p.hp,50)}}return true}
 if(p.stag>0){p.stag--;const nx=p.x+Math.cos(p.fleeA)*.12,ny=p.y+Math.sin(p.fleeA)*.12;if(cellAt(nx,ny)!==0){p.x=nx;p.y=ny}if(!p.stag)p.a=p.fleeA+(rnd()-.5)*.6;return true}
 return false}
/* ambulancias */
const AMBS=[],MEDS=[];let sirenOsc=null,sirenGain=null;
function ambMesh(){const g=new THREE.Group(),add=(geo,m,x,y,z)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z||0);g.add(o);return o};
 const W=L('#f6f6f2');add(new THREE.BoxGeometry(11,8.4,7.8),W,-2.8,5.8);add(new THREE.BoxGeometry(5.6,5,7.4),W,5.5,4.1);add(new THREE.BoxGeometry(2.4,2.6,7),mGlass,7.4,5.5);add(new THREE.BoxGeometry(.3,2.2,6.6),mGlass,8.35,5.2);
 const chk=tTex(256,32,q=>{for(let i=0;i<16;i++)for(let r=0;r<2;r++){q.fillStyle=(i+r)%2?'#f2d400':'#1e8a3c';q.fillRect(i*16,r*16,16,16)}});chk.wrapS=THREE.RepeatWrapping;chk.repeat.set(2,1);
 add(new THREE.BoxGeometry(16.6,1.8,7.95),new THREE.MeshLambertMaterial({map:chk}),0,3.9);
 const tx=tTex(512,96,q=>{q.fillStyle='rgba(0,0,0,0)';q.fillRect(0,0,512,96);q.fillStyle='#1e8a3c';q.font='900 64px Inter,sans-serif';q.textAlign='center';q.fillText('ANBULANTZIA',256,70)});
 for(const sd of [1,-1]){const pl=new THREE.Mesh(new THREE.PlaneGeometry(9,1.7),new THREE.MeshBasicMaterial({map:tx,transparent:true}));pl.position.set(-2.8,7.6,sd*3.95);pl.rotation.y=sd>0?0:Math.PI;g.add(pl)}
 const cr=tTex(64,64,q=>{q.fillStyle='#d01818';q.fillRect(24,6,16,52);q.fillRect(6,24,52,16)});const back=new THREE.Mesh(new THREE.PlaneGeometry(3,3),new THREE.MeshBasicMaterial({map:cr,transparent:true}));back.position.set(-8.35,6.4,0);back.rotation.y=-Math.PI/2;g.add(back);
 for(const [x,z] of [[5,3.9],[5,-3.9],[-6,3.9],[-6,-3.9]])add(gWheel,mWheel,x,1.5,z);
 add(gLamp,mFront,8.4,3.2,2.6);add(gLamp,mFront,8.4,3.2,-2.6);add(gLamp,mBack,-8.35,3.4,3);add(gLamp,mBack,-8.35,3.4,-3);
 g.userData.l=[add(gBar,mBlue,5.2,7,-1.6),add(gBar,mBlue,5.2,7,1.6),add(new THREE.BoxGeometry(.8,.8,.8),mBlue,-8,10.2,-3.4),add(new THREE.BoxGeometry(.8,.8,.8),mBlue,-8,10.2,3.4)];scene.add(g);return g}
function nodeNear(x,y){let best=null,bd=1e9;for(const e of edges){const d=Math.hypot(NX(e.b)-x,NY(e.b)-y);if(d<bd){bd=d;best=e.b}}return best}
function pathTo(s,t){const dist={[s]:0},prev={},Q=[[0,s]];let n=0;while(Q.length&&n++<6000){let bi=0;for(let i=1;i<Q.length;i++)if(Q[i][0]<Q[bi][0])bi=i;const [d,u]=Q.splice(bi,1)[0];if(u==t)break;if(d>dist[u])continue;
  for(const e of adj[u]||[]){const nd=d+e.L;if(nd<(dist[e.b]??1e18)){dist[e.b]=nd;prev[e.b]=e;Q.push([nd,e.b])}}}
 if(dist[t]==null)return null;const path=[];let u=t,g=0;while(u!=s&&g++<5000){const e=prev[u];path.unshift(e);u=e.a}return path}
function spawnAmb(v){const t=nodeNear(v.x,v.y);if(t==null)return false;
 for(let k=0;k<40;k++){const e=edges[Math.floor(rnd()*edges.length)],d=Math.hypot(NX(e.a)-v.x,NY(e.a)-v.y);if(d<300||d>800)continue;const path=pathTo(e.a,t);if(!path||!path.length)continue;
  const c={x:NX(e.a),y:NY(e.a),a:Math.atan2(path[0].uy,path[0].ux),v:0,npc:false,amb:true,e:null,t:0,cop:false,wait:0,stuck:0,mesh:ambMesh(),path,pi:0,pt:0,state:'go',vic:v,meds:[]};cars.push(c);AMBS.push(c);v.amb=c;return true}return false}
function siren(on,d){if(!AC)return;try{if(!sirenOsc){sirenOsc=AC.createOscillator();sirenOsc.type='triangle';sirenGain=AC.createGain();sirenGain.gain.value=0;sirenOsc.connect(sirenGain);sirenGain.connect(AC.destination);sirenOsc.start()}
  sirenOsc.frequency.value=Math.floor(frame/30)%2?660:880;sirenGain.gain.value=on?Math.max(0,1-d/600)*.06:0}catch(e){}}
function ambTick(){if(frame%30===0)for(const v of VICT)if(!v.amb&&!v.gone&&frame-v.vt>240&&AMBS.filter(a=>a.state!=='leave').length<2)if(spawnAmb(v))toast('Se oye una sirena…');
 let loud=1e9;const me=P.car||P;
 for(let i=AMBS.length-1;i>=0;i--){const c=AMBS[i];if(P.car===c){AMBS.splice(i,1);c.amb=false;continue}
  const on=c.state!=='leave'||frame-c.left<200,f=Math.floor(frame/6)%2;c.mesh.userData.l.forEach((o,j)=>o.material=on&&((j+f)%2)?mBlue:mDark);
  const d=Math.hypot(c.x-me.x,c.y-me.y);if(c.state==='go')loud=Math.min(loud,d);
  if(c.state==='go'){const e=c.path[c.pi];if(!e){c.state='park';continue}let tv=1.7;if(obstacleAhead(c,e.ux,e.uy))tv=.25;const vd=Math.hypot(c.vic.x-c.x,c.vic.y-c.y);if(vd<80)tv=Math.min(tv,.6);c.v+=(tv-c.v)*.08;c.pt+=c.v;
   while(c.pt>=e.L&&c.pi<c.path.length){c.pt-=c.path[c.pi].L;c.pi++}const f2=c.path[Math.min(c.pi,c.path.length-1)],tt=Math.min(c.pt,f2.L),tx=NX(f2.a)+f2.ux*tt-f2.uy*f2.off,ty=NY(f2.a)+f2.uy*tt+f2.ux*f2.off;
   c.x+=(tx-c.x)*.3;c.y+=(ty-c.y)*.3;c.a+=ad(Math.atan2(f2.uy,f2.ux),c.a)*.15;
   if(c.pi>=c.path.length||vd<45){c.state='park';c.v=0;c.e=f2;c.t=tt;
    for(const s of [-1,1]){const x=c.x-Math.cos(c.a)*9+Math.cos(c.a+s*Math.PI/2)*5,y=c.y-Math.sin(c.a)*9+Math.sin(c.a+s*Math.PI/2)*5;const m={x,y,a:c.a,t:0,down:0,flee:1,ph:0,medic:true,st:'go',k:0,amb:c,mesh:pedMesh('#cfe23a',false)};MEDS.push(m);c.meds.push(m)}}}
  else if(c.state==='park'){let done=0;for(const m of c.meds){const v=c.vic;
    if(m.st==='go'){const dx=v.x-m.x,dy=v.y-m.y,dd=Math.hypot(dx,dy);m.a=Math.atan2(dy,dx);if(dd>4.5){m.x+=dx/dd*.3;m.y+=dy/dd*.3;m.ph+=.4}else{m.st='kneel';m.k=0;m.flee=0}}
    else if(m.st==='kneel'){if(++m.k>260)m.st='back'}
    else if(m.st==='back'){const dx=c.x-m.x,dy=c.y-m.y,dd=Math.hypot(dx,dy);m.a=Math.atan2(dy,dx);m.flee=1;if(dd>5){m.x+=dx/dd*.3;m.y+=dy/dd*.3;m.ph+=.4}else m.st='in'}
    if(m.st==='in')done++;if(m.st==='back'&&!c.vic.gone){const v=c.vic;v.gone=true;v.mesh.visible=false;scene.remove(v.mesh);if(v.pool){scene.remove(v.pool.m)}const ix=peds.indexOf(v);if(ix>=0)peds.splice(ix,1);const vi=VICT.indexOf(v);if(vi>=0)VICT.splice(vi,1);toast(v.dead?'La ambulancia se lleva el cuerpo':'Se llevan al herido al hospital');
     for(let t=0;t<400;t++){const x=X0+rnd()*WX,y=Y0+rnd()*WY;if(walkable(cellAt(x,y))&&Math.hypot(x-me.x,y-me.y)>300){mkPed(x,y);break}}}}
   if(done===c.meds.length){for(const m of c.meds){scene.remove(m.mesh);MEDS.splice(MEDS.indexOf(m),1)}c.meds=[];c.state='leave';c.left=frame;c.npc=true;c.e=c.e||edges[0];if(!c.e)c.e=edges[0]}}
  else if(c.state==='leave'&&frame-c.left>400&&d>700){scene.remove(c.mesh);cars.splice(cars.indexOf(c),1);AMBS.splice(i,1)}}
 siren(loud<1e9,loud)}
/* pedales que giran en las bicis */
function addCrank(g){const cr=new THREE.Group(),bk=L('#1b1b1b'),arm=new THREE.BoxGeometry(.25,1.6,.25),ped=new THREE.BoxGeometry(.9,.25,.6);for(const s of [1,-1]){const a=new THREE.Mesh(arm,bk);a.position.set(0,s*.8,s*.7);cr.add(a);const p=new THREE.Mesh(ped,bk);p.position.set(0,s*1.6,s*1.05);cr.add(p)}cr.position.set(-.3,2,0);g.add(cr);g.userData.crank=cr}
/* paradas de autobús reales (OpenStreetMap) */
const BUSSTOPS=[[500,1322,'Gordóniz 49A',1],[1147,449,'Gordóniz 39',1],[1069,99,'Autonomía 43',1],[969,18,'Autonomia 50',1],[867,16,'Etxetxua - Autonomia',1],[2392,122,'Autonomía 22',1],[2434,190,'Autonomía 13',1],[1826,89,'Autonomía',1],[2469,740,'Vista Alegre',1],[840,1319,'Ametzola',1],[2457,1759,'Irala 28',0],[883,1931,'Jaén 7',0],[2819,1128,'Irala 19',0],[1080,1482,'Burdinbide',0]];
function busStops(){if(!AMZ)return;const sh=(x,y,a,name)=>{const grp=new THREE.Group(),dk=L('#2b2f33');const rf=new THREE.Mesh(new THREE.BoxGeometry(14,.5,4.6),dk);rf.position.y=9.2;grp.add(rf);
  for(const px of [-6,6]){const p=new THREE.Mesh(new THREE.BoxGeometry(.4,9,.4),dk);p.position.set(px,4.5,-1.6);grp.add(p)}const gl=new THREE.Mesh(new THREE.BoxGeometry(12,6.5,.2),new THREE.MeshLambertMaterial({color:'#bcd3df',transparent:true,opacity:.35}));gl.position.set(0,4.6,-1.7);grp.add(gl);
  const bd=new THREE.Mesh(new THREE.BoxGeometry(12,1,.25),L('#c8202f'));bd.position.set(0,2.6,-1.6);grp.add(bd);const seat=new THREE.Mesh(new THREE.BoxGeometry(6,.4,1.2),L('#8c9298'));seat.position.set(1,2,-1);grp.add(seat);
  const ad=new THREE.Mesh(new THREE.BoxGeometry(.4,7,4),L('#d9d4c4'));ad.position.set(-6.6,4.5,0);grp.add(ad);addSign(grp,name,3,10.9);grp.position.set(x,HT(x,y),y);grp.rotation.y=a;scene.add(grp)};
 const addSign=(grp,name,px,py)=>{const lt=tTex(256,128,q=>{q.fillStyle='#fff';q.fillRect(0,0,256,128);q.fillStyle='#c8202f';q.fillRect(0,0,256,34);q.fillStyle='#fff';q.font='700 24px Inter,sans-serif';q.textAlign='center';q.fillText('Bilbobus',128,26);q.fillStyle='#111';q.font='700 '+(name.length>16?18:24)+'px Inter,sans-serif';q.fillText(name.toUpperCase(),128,80)});
  const sg=new THREE.Mesh(new THREE.BoxGeometry(6,3,.3),[L('#2b2f33'),L('#2b2f33'),L('#2b2f33'),L('#2b2f33'),new THREE.MeshLambertMaterial({map:lt}),new THREE.MeshLambertMaterial({map:lt})]);sg.position.set(px,py,0);grp.add(sg)};
 const w=g2;w.save();
 for(const [sx,sy,name,hasSh] of BUSSTOPS){let best=null,bd=1e9;for(const r of D.roads){const P2=rpts(r);for(let j=0;j<P2.length-2;j+=2){const ax=P2[j],ay=P2[j+1],dx=P2[j+2]-ax,dy=P2[j+3]-ay,l2=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((sx-ax)*dx+(sy-ay)*dy)/l2)),px=ax+dx*t,py=ay+dy*t,d=Math.hypot(sx-px,sy-py)-r.w/2;if(d<bd){bd=d;best={px,py,dx,dy,r}}}}
  if(!best)continue;const l=Math.hypot(best.dx,best.dy),ux=best.dx/l,uy=best.dy/l;let nx=-uy,ny=ux;if((sx-best.px)*nx+(sy-best.py)*ny<0){nx=-nx;ny=-ny}
  const ex=best.px+nx*(best.r.w/2),ey=best.py+ny*(best.r.w/2),x=ex-nx*1.5,y=ey-ny*1.5,a=Math.atan2(-nx,-ny);
  if(hasSh)sh(x,y,a,name);else{const grp=new THREE.Group(),po=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,11,8),L('#2b2f33'));po.position.y=5.5;grp.add(po);addSign(grp,name,0,11.5);grp.position.set(ex-nx*.5,HT(x,y),ey-ny*.5);grp.rotation.y=a;scene.add(grp)}
  /* zona amarilla de parada pintada en la calzada */
  w.save();w.translate(ex-nx*8,ey-ny*8);w.rotate(Math.atan2(uy,ux));w.strokeStyle='#f2c200';w.lineWidth=1.6;w.beginPath();w.moveTo(-30,-3);for(let i=-30;i<=30;i+=6)w.lineTo(i+3,(i/6)%2?3:-3);w.lineTo(30,-3);w.stroke();w.strokeRect(-30,-3.5,60,7);w.fillStyle='#f2c200';w.font='700 5px Inter,sans-serif';w.textAlign='center';w.fillText('BUS',0,1.8);w.restore()}
 w.restore();if(gTex)gTex.needsUpdate=true}

/* rotonda de Trenbideko etorbidea al final de Gordóniz y pérgola de la estación de Ametzola (Street View mayo 2026) */
function rotonda(){if(!AMZ)return;const LR=D.roads.filter(r=>r.i.length>=15&&!r.n).map(r=>r.i.map(i=>[NX(i),NY(i)])).find(L=>{const cx=L.reduce((a,p)=>a+p[0],0)/L.length,cy=L.reduce((a,p)=>a+p[1],0)/L.length;return Math.hypot(cx-1522,cy-1545)<60});if(!LR)return;
 const cx=LR.reduce((a,p)=>a+p[0],0)/LR.length,cy=LR.reduce((a,p)=>a+p[1],0)/LR.length,R=LR.reduce((a,p)=>a+Math.hypot(p[0]-cx,p[1]-cy),0)/LR.length,ri=R-20,g=HT(cx,cy);
 const w=g2;w.save();w.fillStyle='#5c9a45';w.beginPath();w.arc(cx,cy,ri,0,7);w.fill();w.strokeStyle='#cfcac0';w.lineWidth=2.5;w.beginPath();w.arc(cx,cy,ri+1,0,7);w.stroke();
 w.strokeStyle='rgba(240,240,236,.9)';w.lineWidth=1.8;w.setLineDash([12,12]);w.beginPath();w.arc(cx,cy,R,0,7);w.stroke();w.setLineDash([]);w.restore();if(gTex)gTex.needsUpdate=true;
 const curb=new THREE.Mesh(new THREE.CylinderGeometry(ri+.6,ri+.6,1.1,64,1,true),L('#bdb8ae'));curb.position.set(cx,g+.4,cy);scene.add(curb);
 const mound=new THREE.Mesh(new THREE.SphereGeometry(ri,40,12,0,Math.PI*2,0,Math.PI/2),new THREE.MeshLambertMaterial({color:'#5e9640'}));mound.scale.y=5/ri;mound.position.set(cx,g+.6,cy);scene.add(mound);
 const trunk=L('#6b5a48'),dark=new THREE.MeshLambertMaterial({color:'#3f6b2c'}),mid=new THREE.MeshLambertMaterial({color:'#5f8f3a'}),con=new THREE.MeshLambertMaterial({color:'#2f5a2a'});
 for(let k=0;k<11;k++){const a=k*2.4+.3,r=ri*(.25+.55*((k*7)%10)/10),x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r,h=g+.6+5*Math.sqrt(Math.max(0,1-(r/ri)**2));
  const t=new THREE.Mesh(new THREE.CylinderGeometry(.7,1,12,6),trunk);t.position.set(x,h+6,y);scene.add(t);
  if(k%3===0){const c=new THREE.Mesh(new THREE.ConeGeometry(7,22,8),con);c.position.set(x,h+16,y);scene.add(c)}else{for(const [dx,dy,dz,s] of [[0,15,0,8.5],[3,12,2,6],[-3,13,-2,6.5]]){const c=new THREE.Mesh(new THREE.IcosahedronGeometry(s,1),k%2?dark:mid);c.position.set(x+dx,h+dy,y+dz);scene.add(c)}}}
 for(let k=0;k<16;k++){const a=k*.39,r=ri-4,x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;const s=new THREE.Mesh(new THREE.IcosahedronGeometry(2.6,0),mid);s.scale.y=.7;s.position.set(x,g+1.8,y);scene.add(s)}
 const sg=tTex(128,128,q=>{q.fillStyle='#fff';q.beginPath();q.moveTo(64,118);q.lineTo(6,14);q.lineTo(122,14);q.closePath();q.fill();q.strokeStyle='#d01818';q.lineWidth=12;q.stroke()});
 for(const r of D.roads){if(LR.length&&r.i.length>=15&&!r.n)continue;const P2=rpts(r);for(const end of [0,1]){const i0=end?P2.length-2:0,x=P2[i0],y=P2[i0+1];const d=Math.hypot(x-cx,y-cy);if(d<R-8||d>R+14)continue;
  const ux=(x-cx)/d,uy=(y-cy)/d,sx=x+ux*22-uy*(r.w/2+3),sy=y+uy*22+ux*(r.w/2+3);const po=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,8,6),L('#8c9298'));po.position.set(sx,HT(sx,sy)+4,sy);scene.add(po);
  const pl=new THREE.Mesh(new THREE.PlaneGeometry(3.2,3.2),new THREE.MeshLambertMaterial({map:sg,transparent:true,side:THREE.DoubleSide}));pl.position.set(sx,HT(sx,sy)+8.6,sy);pl.rotation.y=Math.atan2(ux,uy);scene.add(pl)}}}
function pergola(){if(!AMZ)return;/* pilares cilíndricos de hormigón con remates metálicos y viga de celosía azul sobre la estación soterrada */
 const RD=D.roads.filter(r=>/Trenbideko/.test(r.n)).map(r=>r.i.map(i=>[NX(i),NY(i)])).find(L=>L.some(p=>Math.abs(p[0]-1190)<30&&Math.abs(p[1]-1464)<30));if(!RD)return;
 const pts=[];for(let j=0;j<RD.length-1;j++){const [ax,ay]=RD[j],[bx,by]=RD[j+1];const l=Math.hypot(bx-ax,by-ay);for(let t=0;t<l;t+=5)pts.push([ax+(bx-ax)*t/l,ay+(by-ay)*t/l,Math.atan2(by-ay,bx-ax)])}
 const sel=pts.filter(p=>p[0]>880&&p[0]<1440);const conc=L('#a9a49b'),hood=new THREE.MeshLambertMaterial({color:'#e9ecef'}),navy=L('#1f2a5c'),red=L('#7a1f2b');let last=null;
 for(let k=0;k<sel.length;k+=11){const [x0,y0,a]=sel[k],nx=Math.sin(a),ny=-Math.cos(a),x=x0-nx*34,y=y0-ny*34,g=HT(x,y);
  const c=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.2,15,20),conc);c.position.set(x,g+7.5,y);scene.add(c);
  const h1=new THREE.Mesh(new THREE.CylinderGeometry(3.5,3.5,3.4,20),hood);h1.position.set(x,g+16.7,y);scene.add(h1);const h2=new THREE.Mesh(new THREE.SphereGeometry(3.5,20,10,0,Math.PI*2,0,Math.PI/2),hood);h2.position.set(x,g+18.4,y);scene.add(h2);
  if(last){const [lx,ly,lg]=last,dx=x-lx,dy=y-ly,l=Math.hypot(dx,dy),mx=(x+lx)/2,my=(y+ly)/2,ang=-Math.atan2(dy,dx),hy=Math.max(g,lg)+13.2;
   for(const off of [-3.6,3.6]){const b=new THREE.Mesh(new THREE.BoxGeometry(l,.7,.7),navy);b.position.set(mx+Math.sin(-ang)*0+(-dy/l)*off,hy,my+(dx/l)*off);b.rotation.y=ang;scene.add(b);
    const b2=new THREE.Mesh(new THREE.BoxGeometry(l,.5,.5),navy);b2.position.set(mx+(-dy/l)*off,hy+2.2,my+(dx/l)*off);b2.rotation.y=ang;scene.add(b2);
    const n=Math.floor(l/4);for(let i=0;i<n;i++){const t=(i+.5)/n-.5,d=new THREE.Mesh(new THREE.BoxGeometry(.35,2.9,.35),navy);d.position.set(mx+dx*t+(-dy/l)*off,hy+1.1,my+dy*t+(dx/l)*off);d.rotation.order='YXZ';d.rotation.y=ang;d.rotation.z=i%2?.7:-.7;scene.add(d)}}
   const top=new THREE.Mesh(new THREE.BoxGeometry(l,.3,8),red);top.position.set(mx,hy+2.6,my);top.rotation.y=ang;scene.add(top)}
  last=[x,y,g]}
 /* tótem de Cercanías en la entrada de la estación */
 const tx=901,ty=1274,tg=HT(tx,ty),to=tTex(128,384,q=>{q.fillStyle='#f4f4f4';q.fillRect(0,0,128,384);q.fillStyle='#d4001a';q.fillRect(14,14,100,100);q.fillStyle='#fff';q.font='900 84px Inter,sans-serif';q.textAlign='center';q.fillText('C',64,96);q.fillStyle='#222';q.font='700 18px Inter,sans-serif';q.fillText('Cercanías',64,150);q.fillText('Aldiriak',64,174);q.font='900 20px Inter,sans-serif';q.save();q.translate(64,270);q.rotate(-Math.PI/2);q.fillText('AMETZOLA',0,8);q.restore()});
 const tm=new THREE.Mesh(new THREE.BoxGeometry(3.2,10,1.2),[L('#ddd'),L('#ddd'),L('#ddd'),L('#ddd'),new THREE.MeshLambertMaterial({map:to}),new THREE.MeshLambertMaterial({map:to})]);tm.position.set(tx,tg+5,ty);scene.add(tm)}

/* ---------- estación de Cercanías de Ametzola por dentro (soterrada, típica): vestíbulo, tornos, escaleras mecánicas y andén con trenes ---------- */
const ST={sx:0,sy:0,Yh:0,Yp:0,built:false,trains:[],t:0};
function stInit(){const p=D.polys.find(q=>q.k==='st');if(p){let x=0,y=0,n=0;for(let i=0;i<p.p.length-2;i+=2){x+=p.p[i];y+=p.p[i+1];n++}ST.sx=x/n;ST.sy=y/n}else{if(!AMZ)return;ST.sx=760;ST.sy=1230}ST.Yh=HT(ST.sx,ST.sy)-120;ST.Yp=ST.Yh-28;
 /* entrada: puerta del pabellón en el lado de la plaza (Trenbideko etorbidea), según la foto del vestíbulo */
 let BX=ST.sx,BY=ST.sy+16;{const pv=ST.pav,ok=(x,y)=>{for(const [dx,dy] of [[0,0],[5,0],[-5,0],[0,5],[0,-5]]){const c=cellAt(x+dx,y+dy);if(c!==2&&c!==4&&c!==3)return false}return true};
  const tx0=pv?pv.ox+pv.ux*(pv.L/2)*(pv.ux*(824-pv.ox)+pv.uy*(1225-pv.oy)>0?1:-1):824,ty0=pv?pv.oy+pv.uy*(pv.L/2)*(pv.ux*(824-pv.ox)+pv.uy*(1225-pv.oy)>0?1:-1):1225;let bd=1e9;
  for(let r=0;r<160;r+=3)for(let a=0;a<6.283;a+=.15){const x=tx0+Math.cos(a)*r,y=ty0+Math.sin(a)*r;if(ok(x,y)){const d=Math.hypot(x-tx0,y-ty0);if(d<bd){bd=d;BX=x;BY=y}}}
  const g=HT(BX,BY),sg=tTex(512,96,q=>{q.fillStyle='#d4001a';q.fillRect(0,0,96,96);q.fillStyle='#fff';q.font='900 70px Inter,sans-serif';q.textAlign='center';q.fillText('C',48,74);q.fillStyle='#f4f4f4';q.fillRect(96,0,416,96);q.fillStyle='#222';q.font='800 46px Inter,sans-serif';q.fillText('AMETZOLA',304,64)});
  const pl=new THREE.Mesh(new THREE.PlaneGeometry(16,3),new THREE.MeshBasicMaterial({map:sg,side:THREE.DoubleSide}));const ax=Math.atan2(BX-tx0,BY-ty0);pl.position.set(tx0+(BX-tx0)*.15,g+11,ty0+(BY-ty0)*.15);pl.rotation.y=ax;scene.add(pl);
  const dr=new THREE.Mesh(new THREE.PlaneGeometry(10,8),new THREE.MeshLambertMaterial({color:'#1c2228',side:THREE.DoubleSide}));dr.position.set(tx0+(BX-tx0)*.1,g+4,ty0+(BY-ty0)*.1);dr.rotation.y=ax;scene.add(dr)}
 ST.ex=BX;ST.ey=BY}
function stNear(){return !P.inside&&!P.car&&Math.hypot(P.x-ST.ex,P.y-ST.ey)<14}
function stLocal(x,y){return [x-ST.sx,y-ST.sy]}
function stWalk(x,y){const [lx,lz]=stLocal(x,y);return (lx>-28&&lx<28&&lz>-18&&lz<20)||(lx>-5&&lx<5&&lz>=19&&lz<=61)||(lx>-108&&lx<108&&lz>60&&lz<76)}
function stFloor(x,y){const [lx,lz]=stLocal(x,y);if(lz<=20)return ST.Yh;if(lz>=60)return ST.Yp;return ST.Yh+(ST.Yp-ST.Yh)*(lz-20)/40}
function stBuild(){if(ST.built)return;ST.built=true;const G=new THREE.Group();G.position.set(ST.sx,0,ST.sy);scene.add(G);
 const M=(c,e)=>new THREE.MeshLambertMaterial({color:c,emissive:e||c,emissiveIntensity:.22});
 const box=(w,h,d,m,x,y,z,ry)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);if(ry)o.rotation.y=ry;G.add(o);return o};
 const terr=tTex(128,128,q=>{q.fillStyle='#c9c6c0';q.fillRect(0,0,128,128);for(let i=0;i<500;i++){q.fillStyle=['#b5b1aa','#d8d5cf','#9f9a92'][i%3];q.fillRect(Math.random()*128,Math.random()*128,2,2)}q.fillStyle='rgba(0,0,0,.15)';q.fillRect(0,0,128,1);q.fillRect(0,0,1,128)});terr.wrapS=terr.wrapT=THREE.RepeatWrapping;terr.repeat.set(8,6);
 const floorM=new THREE.MeshLambertMaterial({map:terr,emissive:'#888',emissiveMap:terr,emissiveIntensity:.35}),wallM=M('#e2dfd8'),ceilM=M('#ecebe7'),dark=M('#3a3f45'),red=M('#c8102e'),glass=new THREE.MeshLambertMaterial({color:'#9fc3d6',transparent:true,opacity:.45,emissive:'#4d6f80',emissiveIntensity:.4}),lightM=new THREE.MeshBasicMaterial({color:'#fffbe8'});
 const Yh=ST.Yh,Yp=ST.Yp;
 /* vestíbulo */
 const slat=tTex(256,64,q=>{q.fillStyle='#51565c';q.fillRect(0,0,256,64);for(let y=0;y<64;y+=8){q.fillStyle='#b9bec3';q.fillRect(0,y,256,4.5)}});slat.wrapS=slat.wrapT=THREE.RepeatWrapping;slat.repeat.set(3,10);
 const stoneT=tTex(256,128,q=>{q.fillStyle='#6f6b64';q.fillRect(0,0,256,128);for(let i=0;i<260;i++){const x=Math.random()*256,y=Math.random()*128,w=10+Math.random()*22,h=6+Math.random()*12;q.fillStyle=['#a7a196','#958f84','#b6b0a5','#8c867b','#c2bdb2'][i%5];q.beginPath();q.ellipse(x,y,w/2,h/2,Math.random(),0,7);q.fill()}});stoneT.wrapS=stoneT.wrapT=THREE.RepeatWrapping;stoneT.repeat.set(18,2);
 const stoneM=new THREE.MeshLambertMaterial({map:stoneT,emissive:'#555',emissiveMap:stoneT,emissiveIntensity:.35});
 box(60,1,40,floorM,0,Yh-.5,0);box(60,1,40,new THREE.MeshLambertMaterial({map:slat,emissive:'#666',emissiveMap:slat,emissiveIntensity:.3}),0,Yh+18,0);
 /* pantallas de salidas colgadas y columna de señalización con reloj */
 const scrT=tTex(256,128,q=>{q.fillStyle='#0d1320';q.fillRect(0,0,256,128);q.fillStyle='#3b5bdb';q.fillRect(0,0,256,18);q.fillStyle='#fff';q.font='700 12px Inter';q.fillText('SALIDAS · IRTEERAK',8,13);for(let i=0;i<5;i++){q.fillStyle=i%2?'#f2c200':'#e9eef5';q.font='600 12px monospace';q.fillText(['C-1 Santurtzi   10:12','C-2 Muskiz      10:18','C-3 Orduña      10:21','C-1 Santurtzi   10:32','C-2 Muskiz      10:38'][i],8,38+i*18)}});
 for(const x of [6,14]){box(7,3.6,.4,new THREE.MeshBasicMaterial({map:scrT}),x,Yh+12.5,4);box(.15,5.5,.15,dark,x-2.5,Yh+16,4);box(.15,5.5,.15,dark,x+2.5,Yh+16,4)}
 const colT=tTex(128,512,q=>{q.fillStyle='#4f555c';q.fillRect(0,0,128,512);q.fillStyle='#f4f4f2';q.beginPath();q.arc(64,60,40,0,7);q.fill();q.strokeStyle='#111';q.lineWidth=4;q.beginPath();q.moveTo(64,60);q.lineTo(64,32);q.moveTo(64,60);q.lineTo(86,66);q.stroke();
  q.fillStyle='#fff';q.font='800 22px Inter';q.textAlign='center';q.fillText('AMETZOLA',64,140);q.fillStyle='#e9e9e6';q.fillRect(8,160,112,200);q.fillStyle='#222';q.font='700 15px Inter';['C-1 Santurtzi','C-2 Muskiz','C-3 Orduña','→ Andenes'].forEach((t,i)=>{q.fillStyle=['#d4001a','#e86a10','#7a1f8a','#222'][i];q.fillRect(14,176+i*44,10,26);q.fillStyle='#222';q.textAlign='left';q.fillText(t,30,196+i*44)})});
 box(4,15,1.6,new THREE.MeshLambertMaterial({map:colT,emissive:'#555',emissiveMap:colT,emissiveIntensity:.4}),-8,Yh+7.5,12);box(60,18,1,wallM,0,Yh+9,-20.5);box(1,18,40,wallM,-30.5,Yh+9,0);box(1,18,40,wallM,30.5,Yh+9,0);
 box(25,18,1,wallM,-17.5,Yh+9,20.5);box(25,18,1,wallM,17.5,Yh+9,20.5);box(10,8,1,wallM,0,Yh+14,20.5);
 for(let x=-24;x<=24;x+=12)box(2,.2,34,lightM,x,Yh+17.4,0);
 box(60,1.4,.3,red,0,Yh+15,-20.2);
 const wall=tTex(1024,128,q=>{q.fillStyle='#fff';q.fillRect(0,0,1024,128);q.fillStyle='#d4001a';q.fillRect(16,16,96,96);q.fillStyle='#fff';q.font='900 80px Inter,sans-serif';q.textAlign='center';q.fillText('C',64,95);q.fillStyle='#222';q.font='800 64px Inter,sans-serif';q.textAlign='left';q.fillText('AMETZOLA',140,72);q.font='500 30px Inter,sans-serif';q.fillStyle='#555';q.fillText('Cercanías Bilbao · Bilboko Aldiriak',140,112)});
 const wp=new THREE.Mesh(new THREE.PlaneGeometry(36,4.5),new THREE.MeshBasicMaterial({map:wall}));wp.position.set(0,Yh+11,-19.9);G.add(wp);
 /* máquinas de billetes y tornos */
 const scr=tTex(64,96,q=>{q.fillStyle='#c8102e';q.fillRect(0,0,64,96);q.fillStyle='#16324f';q.fillRect(8,10,48,34);q.fillStyle='#9fd0ff';q.fillRect(11,13,42,28);q.fillStyle='#222';q.fillRect(20,56,24,6);q.fillStyle='#fff';q.font='700 9px Inter';q.fillText('BILLETES',12,80)});
 for(const x of [-24,-19,-14]){const tm=box(4,9,2.5,[M('#a40d26'),M('#a40d26'),M('#a40d26'),M('#a40d26'),new THREE.MeshBasicMaterial({map:scr}),M('#a40d26')],x,Yh+4.5,-18.4)}
 for(let x=-26;x<=26;x+=4.4){if(Math.abs(x)<1)continue;box(.9,4.2,4,M('#9aa1a7'),x,Yh+2.1,8);const fl=box(1.6,2.4,.15,glass,x+1.2,Yh+2.8,8);const led=box(.4,.4,.4,new THREE.MeshBasicMaterial({color:x>0?'#22c55e':'#ef4444'}),x,Yh+4.5,6.2)}
 const dir=tTex(512,96,q=>{q.fillStyle='#1f2a5c';q.fillRect(0,0,512,96);q.fillStyle='#fff';q.font='700 38px Inter,sans-serif';q.textAlign='center';q.fillText('↓  Andenes · Nasak  ↓',256,62)});
 const ds=new THREE.Mesh(new THREE.BoxGeometry(14,2.6,.3),[dark,dark,dark,dark,new THREE.MeshBasicMaterial({map:dir}),new THREE.MeshBasicMaterial({map:dir})]);ds.position.set(0,Yh+13,16);G.add(ds);
 const map=tTex(512,256,q=>{q.fillStyle='#fff';q.fillRect(0,0,512,256);q.fillStyle='#222';q.font='700 22px Inter';q.fillText('Líneas · Lineak',20,34);for(const [i,c,n] of [[0,'#d4001a','C-1  Santurtzi – Bilbao Abando'],[1,'#e86a10','C-2  Muskiz – Bilbao Abando'],[2,'#7a1f8a','C-3  Orduña – Bilbao Abando']]){q.fillStyle=c;q.fillRect(20,60+i*62,470,10);q.fillStyle='#222';q.font='600 20px Inter';q.fillText(n,20,100+i*62)}});
 const mp=new THREE.Mesh(new THREE.PlaneGeometry(14,7),new THREE.MeshBasicMaterial({map:map}));mp.position.set(29.9,Yh+8,-4);mp.rotation.y=-Math.PI/2;G.add(mp);
 /* escaleras mecánicas y fija hasta el andén */
 const len=Math.hypot(40,Yh-Yp),ang=Math.atan2(Yh-Yp,40);const steps=tTex(64,256,q=>{q.fillStyle='#4a4f55';q.fillRect(0,0,64,256);for(let y=0;y<256;y+=8){q.fillStyle='#6b7178';q.fillRect(0,y,64,2)}});steps.wrapT=THREE.RepeatWrapping;steps.repeat.set(1,6);
 for(const x of [-3,0,3]){const r=box(2.8,.6,len,new THREE.MeshLambertMaterial({map:steps,emissive:'#333'}),x,(Yh+Yp)/2,40);r.rotation.x=ang}
 for(const x of [-4.6,-1.5,1.5,4.6]){const h=box(.4,1.2,len,M('#15171a'),x,(Yh+Yp)/2+3.6,40);h.rotation.x=ang;const s=box(.25,3.4,len,glass,x,(Yh+Yp)/2+1.8,40);s.rotation.x=ang}
 for(const s of [-1,1]){const w=box(1,26,44,wallM,s*6,(Yh+Yp)/2+6,40);}
 const tun=box(12,1,44,ceilM,0,(Yh+Yp)/2+20,40);tun.rotation.x=ang;for(let z=24;z<58;z+=8){box(8,.2,1.4,lightM,0,Yh+(Yp-Yh)*(z-20)/40+16.6,z)}
 /* andén central y vías */
 const tile=tTex(128,128,q=>{q.fillStyle='#b9b6ae';q.fillRect(0,0,128,128);q.strokeStyle='rgba(0,0,0,.18)';for(let i=0;i<=128;i+=32){q.beginPath();q.moveTo(i,0);q.lineTo(i,128);q.moveTo(0,i);q.lineTo(128,i);q.stroke()}});tile.wrapS=tile.wrapT=THREE.RepeatWrapping;tile.repeat.set(24,2);
 box(220,1,16,new THREE.MeshLambertMaterial({map:tile,emissive:'#777',emissiveMap:tile,emissiveIntensity:.5}),0,Yp-.5,68);
 for(const z of [60.6,75.4]){box(220,.12,1.2,new THREE.MeshBasicMaterial({color:'#f2c200'}),0,Yp+.06,z);box(220,.1,.6,M('#e9e9e9'),0,Yp+.05,z+(z<68?.9:-.9))}
 const ball=M('#4b4640');for(const z of [53,83]){box(260,1,14,ball,0,Yp-5,z);for(const o of [-2.4,2.4])box(260,.5,.4,M('#8d9298'),0,Yp-4.2,z+o);for(let x=-128;x<128;x+=3)box(.8,.3,6,M('#5a4a3c'),x,Yp-4.4,z)}
 box(260,1,1,M('#7d7a73'),0,Yp-2.5,60.5);box(260,1,1,M('#7d7a73'),0,Yp-2.5,75.5);box(260,4,.6,M('#6e6a62'),0,Yp-2.5,60.2);box(260,4,.6,M('#6e6a62'),0,Yp-2.5,75.8);
  box(260,1,58,M('#55595e'),0,Yp+24,68);box(260,30,1,stoneM,0,Yp+9,39.5);box(260,30,1,stoneM,0,Yp+9,96.5);
 /* lucernarios abiertos entre vigas y tira continua de fluorescentes sobre el andén */
 for(let x=-110;x<=110;x+=22){box(12,.4,10,new THREE.MeshBasicMaterial({color:'#9cc6ec'}),x,Yp+23.4,54);box(12,.4,10,new THREE.MeshBasicMaterial({color:'#9cc6ec'}),x,Yp+23.4,82);box(1.2,2.5,58,M('#3f4347'),x+11,Yp+22.5,68)}
 for(const z of [62,74])box(250,.35,.9,lightM,0,Yp+22.8,z);box(1,30,58,wallM,-130.5,Yp+9,68);box(1,30,58,wallM,130.5,Yp+9,68);
 for(const z of [40,96]){box(260,2,.4,red,0,Yp+12,z===40?40.2:95.8);const nm=new THREE.Mesh(new THREE.PlaneGeometry(260,6),new THREE.MeshBasicMaterial({map:(()=>{const t=wall.clone();t.needsUpdate=true;t.wrapS=THREE.RepeatWrapping;t.repeat.set(5,1);return t})()}));nm.position.set(0,Yp+16,z===40?40.2:95.8);if(z===96)nm.rotation.y=Math.PI;G.add(nm)}
 for(let x=-100;x<=100;x+=25){const c=new THREE.Mesh(new THREE.CylinderGeometry(1.3,1.3,24,16),wallM);c.position.set(x,Yp+12,68);G.add(c);box(1.6,.2,14,lightM,x+12,Yp+23.4,68)}
 for(const x of [-80,-30,30,80]){box(7,.5,2,M('#7a5232'),x,Yp+2,64);box(7,.5,2,M('#7a5232'),x,Yp+2,72);for(const z of [64,72])box(.4,2,.4,dark,x,Yp+1,z)}
 ST.info=tTex(512,128,q=>{q.fillStyle='#0b0f14';q.fillRect(0,0,512,128)});
 for(const x of [-50,50]){const b=new THREE.Mesh(new THREE.BoxGeometry(12,3.2,.6),[dark,dark,dark,dark,new THREE.MeshBasicMaterial({map:ST.info}),new THREE.MeshBasicMaterial({map:ST.info})]);b.position.set(x,Yp+13,68);G.add(b)}
 for(const [x,z] of [[0,0],[0,68],[-70,68],[70,68]]){const l=new THREE.PointLight(0xfff4dd,.75*Math.PI,140,0);l.position.set(x,(z?Yp:Yh)+16,z);G.add(l)}
 /* tren de Cercanías: blanco con franja roja */
 const mkTrain=z=>{const t=new THREE.Group(),body=M('#f2f2ef'),win=M('#1b232b','#0a0e12');for(let c=0;c<3;c++){const x=c*54-54;const b=new THREE.Mesh(new THREE.BoxGeometry(52,13,9.6),body);b.position.set(x,7.5,0);t.add(b);
   for(const s of [-1,1]){const w=new THREE.Mesh(new THREE.BoxGeometry(46,3.6,.2),win);w.position.set(x,9.5,s*4.85);t.add(w);const r=new THREE.Mesh(new THREE.BoxGeometry(52,1.4,.2),red);r.position.set(x,5.2,s*4.86);t.add(r);for(const dx of [-14,14]){const d=new THREE.Mesh(new THREE.BoxGeometry(4.4,9,.25),M('#d8d8d4'));d.position.set(x+dx,6.5,s*4.9);t.add(d)}}}
  for(const s of [-1,1]){const n=new THREE.Mesh(new THREE.BoxGeometry(4,12,9.4),red);n.position.set(s*82,7.2,0);t.add(n);const hl=new THREE.Mesh(new THREE.BoxGeometry(.3,1.2,2),new THREE.MeshBasicMaterial({color:'#fff6c0'}));hl.position.set(s*84.1,4,3);t.add(hl);const hl2=hl.clone();hl2.position.z=-3;t.add(hl2)}
  t.position.set(-900,Yp-4,z);G.add(t);return {g:t,z,x:-900,st:'off',k:0,dir:1}};
 ST.trains=[mkTrain(53),mkTrain(83)];ST.trains[1].k=500;ST.G=G}
function stInfo(txt){const c=ST.info.image,q=c.getContext('2d');q.fillStyle='#0b0f14';q.fillRect(0,0,512,128);q.fillStyle='#ffb020';q.font='700 34px monospace';q.fillText(txt[0],14,50);q.font='600 28px monospace';q.fillText(txt[1],14,100);ST.info.needsUpdate=true}
function stTick(){if(!ST.built)return;ST.t++;let next=1e9,nxt='';
 for(const tr of ST.trains){if(tr.st==='off'){if(++tr.k>900){tr.st='in';tr.x=-700;tr.v=3.2}}
  else if(tr.st==='in'){tr.v=Math.max(.15,Math.min(3.2,(0-tr.x)*.012));tr.x+=tr.v;if(tr.x>-.5){tr.x=0;tr.st='stop';tr.k=0;if(P.inside)sfx('punch')}}
  else if(tr.st==='stop'){if(++tr.k>420){tr.st='out';tr.v=.05}}
  else if(tr.st==='out'){tr.v=Math.min(3.4,tr.v+.03);tr.x+=tr.v;if(tr.x>800){tr.st='off';tr.k=0;tr.x=-900}}
  tr.g.position.x=tr.x;const eta=tr.st==='off'?(900-tr.k)/60+12:tr.st==='in'?Math.max(0,-tr.x/180):0;if(eta<next){next=eta;nxt=tr.z<68?'C-1 Santurtzi':'C-2 Muskiz'}}
 if(P.inside&&ST.t%30===0)stInfo([nxt,next<1?'Efectuando parada':'Próximo tren: '+Math.ceil(next/60)+' min'])}
function stAct(){if(!ST.sx)return false;
 if(!P.inside&&stNear()){stBuild();P.inside=true;P.x=ST.sx;P.y=ST.sy-6;P.a=Math.PI/2;yaw=P.a;P.z=0;actBtn.textContent='SALIR';toast('Estación de Ametzola');return true}
 if(P.inside){const [lx,lz]=stLocal(P.x,P.y);if(lz<20&&Math.hypot(lx,lz+6)<16){P.inside=false;P.x=ST.ex;P.y=ST.ey;P.a=Math.PI/2;yaw=P.a;actBtn.textContent='ENTRAR';toast('De vuelta a la calle');return true}toast('La salida está junto a los tornos, al fondo del vestíbulo');return true}
 return false}
function stCam(){const t=P,fy=stFloor(t.x,t.y);let d=18;for(let s=3;s<=18;s+=1.5)if(!stWalk(t.x-Math.cos(yaw)*s,t.y-Math.sin(yaw)*s)){d=Math.max(3,s-1.5);break}
 cam.position.set(t.x-Math.cos(yaw)*d,fy+7.5,t.y-Math.sin(yaw)*d);cam.lookAt(t.x+Math.cos(yaw)*14,fy+5,t.y+Math.sin(yaw)*14)}

/* ---------- dibujo ---------- */
function syncPerson(p,me,dt){const g=p.mesh,u=g.userData,dc=Math.hypot(p.x-cam.position.x,p.y-cam.position.z),bike=me&&P.car&&P.car.bike;g.visible=!(me&&P.car&&!bike)&&(me||dc<420);if(!g.visible)return;
 if(bike){const b=P.car;p.x=b.x;p.y=b.y;p.a=b.a;g.position.set(b.x-Math.cos(b.a)*1.1,HT(b.x,b.y)+1.7,b.y-Math.sin(b.a)*1.1);g.rotation.set(0,-b.a,0);if(u.mixer){setAct(u,'idle');u.mixer.update(dt)}poseBike(u,b.ph||0);if(u.arrow)u.arrow.position.y=11.5+Math.sin(frame*.08)*.8;return}
 if(p.down){p.fall=Math.min(1,(p.fall||0)+.06);const f=p.fall;g.position.set(p.x,HT(p.x,p.y)+(u.mixer?.55:1)*f,p.y);g.rotation.set(p.wounded&&f>=1?Math.sin(frame*.12)*.06:0,-p.a,-f*Math.PI/2);if(u.mixer)setAct(u,p.dead?'idle':'idle')}
 else{g.position.set(p.x,(me&&P.inside?stFloor(p.x,p.y):HT(p.x,p.y))+(u.mixer?0:Math.abs(Math.sin(p.ph))*.5)+(me?P.z||0:0),p.y);if(me&&u.w){u.w.position.x=0}g.rotation.set(p.stag>0?-.4*Math.sin((24-p.stag)/24*Math.PI):0,-p.a,0);if(u.mixer)setAct(u,me?(p.mv>.6?'run':p.mv>.1?'walk':'idle'):p.st==='kneel'?(u.act.sneak_pose?'sneak_pose':'idle'):(p.flee?'run':p.limp?'sneak_pose':'walk'))}
 if(u.mixer&&dc<300&&!(p.dead&&p.fall>=1))u.mixer.update(dt);
 if(me&&!P.car&&u.b&&u.b.RightArm){if(wi===2)poseGun(u);else if(swing>0){const k=Math.sin((10-swing)/10*Math.PI);u.b.RightArm.rotation.set(-1.2-k*.9,0,.2+k*.6);u.b.RightForeArm.rotation.set(-.4,0,0)}}
 if(g.userData.arrow)g.userData.arrow.position.y=(u.mixer?11.5:10)+Math.sin(frame*.08)*.8}
/* coches aparcados en los cordones, semáforos y pasos de cebra en los cruces */
let TLIGHT=null;
function streetKit(){const rr=(()=>{let s=4242;return()=>(s=s*16807%2147483647)/2147483647})(),M=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),S=new THREE.Vector3(1,1,1),UP=new THREE.Vector3(0,1,0);
 /* brazos de cada cruce */
 const arms=new Map();for(const r of D.roads){const I=r.i;for(let k=0;k<I.length;k++){const n=I[k];if(!arms.has(n))arms.set(n,[]);const A=arms.get(n);if(k>0)A.push({r,to:I[k-1]});if(k<I.length-1)A.push({r,to:I[k+1]})}}
 const X=[];for(const [n,A] of arms){if(A.length<3)continue;const x=NX(n),y=NY(n);if(x<X0||y<Y0||x>X0+WX||y>Y0+WY)continue;const wmax=Math.max(...A.map(a=>a.r.w));X.push({n,x,y,A,wmax})}
 /* pasos de cebra */
 const zeb=[];for(const c of X){if(c.wmax<24)continue;for(const a of c.A){let dx=NX(a.to)-c.x,dy=NY(a.to)-c.y;const L=Math.hypot(dx,dy);if(L<30)continue;dx/=L;dy/=L;const d=c.wmax/2+9,w=a.r.w-2,ns=Math.max(2,Math.floor(w/4.4));for(let j=0;j<ns;j++){const o=(j-(ns-1)/2)*4.4,x=c.x+dx*d-dy*o,y=c.y+dy*d+dx*o;zeb.push([x,y,Math.atan2(dy,dx)])}}}
 if(zeb.length){const zm=new THREE.MeshLambertMaterial({color:'#f4f4f0',polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),zg=new THREE.BoxGeometry(11,.12,2.3),zi=new THREE.InstancedMesh(zg,zm,zeb.length);zeb.forEach((z,i)=>{Q.setFromAxisAngle(UP,-z[2]);M.compose(V.set(z[0],HT(z[0],z[1])+.12,z[1]),Q,S);zi.setMatrixAt(i,M)});zi.receiveShadow=true;zi.userData.far=600;scene.add(zi)}
 /* semáforos: poste, cabeza y tres luces; dos fases según la orientación de la calle */
 const tl=[];for(const c of X){if(c.wmax<26)continue;for(const a of c.A){let dx=NX(a.to)-c.x,dy=NY(a.to)-c.y;const L=Math.hypot(dx,dy);if(L<30)continue;dx/=L;dy/=L;const d=c.wmax/2+6,side=a.r.w/2+3,x=c.x+dx*d+dy*side,y=c.y+dy*d-dx*side;if(!walkable(cellAt(x,y)))continue;const ang=Math.atan2(dy,dx),ph=Math.abs(Math.cos(ang))>.7071?0:1;tl.push([x,y,ang,ph]);TLN.set(c.n,c.wmax)}}
 if(tl.length){const poleG=new THREE.CylinderGeometry(.28,.34,13,6),headG=new THREE.BoxGeometry(1.5,4.2,1.5),litG=new THREE.CircleGeometry(.5,8),poleM=L('#2a2d30'),headM=L('#1b1d1f');
  const mk=(g,m,n)=>new THREE.InstancedMesh(g,m,n),hg=headG.clone().translate(0,5,0),ph_=THREE.BufferGeometryUtils.mergeGeometries([poleG.clone().deleteAttribute('uv')&&poleG.clone(),hg],false)||poleG,pole=mk(ph_,headM,tl.length),LM={};pole.userData.far=650;
  const cols={r:'#ff2a1a',a:'#ffb000',g:'#2bff6a'};for(const ph of [0,1])for(const k of ['r','a','g'])LM[ph+k]={m:new THREE.MeshBasicMaterial({color:cols[k]}),ids:[]};
  tl.forEach((t,i)=>{const g=HT(t[0],t[1]);Q.setFromAxisAngle(UP,-t[2]);M.compose(V.set(t[0],g+6.5,t[1]),Q,S);pole.setMatrixAt(i,M);LM[t[3]+'r'].ids.push(i);LM[t[3]+'a'].ids.push(i);LM[t[3]+'g'].ids.push(i)});
  scene.add(pole);const lights=[];for(const key in LM){const o=LM[key],k=key[1],dy={r:1.3,a:0,g:-1.3}[k],im=mk(litG,o.m,o.ids.length);im.userData.ch=true;o.ids.forEach((i,j)=>{const t=tl[i],g=HT(t[0],t[1]),fx=Math.cos(t[2])*.78,fy=Math.sin(t[2])*.78;Q.setFromAxisAngle(UP,-t[2]+Math.PI/2);M.compose(V.set(t[0]+fx,g+11.5+dy,t[1]+fy),Q,S);im.setMatrixAt(j,M)});scene.add(im);lights.push(im)}
  TLIGHT={LM,cols};}
 /* coches aparcados: mallas de los modelos instanciadas, con colores reales */
 const PT=[0,1,1,2,2,3,4,4,5,6,6,7,8,9,10,11],models=PT;
 const park=models.map(()=>[]),BST=[];if(D.bus)for(const l of D.bus)for(const q of l.stops)BST.push(q);
 for(const r of D.roads){if(r.w<26||r.w>52||r.br)continue;const I=r.i;if(I[0]===I[I.length-1])continue;
  /* sitio real: el coche aparcado no puede invadir el carril; doble sentido solo si caben dos carriles y aparcamiento; calles justas, un solo lado */
  const SIDES=r.o?(r.w>=30?[1,-1]:[1]):(r.w>=50?[1,-1]:[]);if(!SIDES.length)continue;for(let k=0;k<I.length-1;k++){const ax=NX(I[k]),ay=NY(I[k]),bx=NX(I[k+1]),by=NY(I[k+1]);let dx=bx-ax,dy=by-ay;const L=Math.hypot(dx,dy);if(L<60)continue;dx/=L;dy/=L;
  for(const sd of SIDES){for(let t=28;t<L-28;t+=17.5){if(rr()<.22)continue;const off=r.w/2-3.6,x=ax+dx*t-dy*off*sd,y=ay+dy*t+dx*off*sd;if(cellAt(x,y)!==1)continue;if(BST.some(q=>Math.abs(q[0]-x)<30&&Math.abs(q[1]-y)<30))continue;if(X.some(c=>Math.abs(c.x-x)<40&&Math.abs(c.y-y)<40&&Math.hypot(c.x-x,c.y-y)<c.wmax/2+24))continue;park[Math.floor(rr()*models.length)].push([x,y,Math.atan2(dy,dx)+(sd<0?Math.PI:0)])}}}}
 const TC=new THREE.Color();models.forEach((ti,mi)=>{const P=park[mi];if(!P.length)return;const G=carGeo(ti);
  const bi=new THREE.InstancedMesh(G.body,new THREE.MeshLambertMaterial({color:'#ffffff'}),P.length),di=new THREE.InstancedMesh(G.det,carDetM,P.length);
  P.forEach((p,i)=>{Q.setFromAxisAngle(UP,-p[2]);M.compose(V.set(p[0],HT(p[0],p[1]),p[1]),Q,S);bi.setMatrixAt(i,M);di.setMatrixAt(i,M);bi.setColorAt(i,carTint(ti))});
  for(const im of [bi,di]){im.receiveShadow=true;im.userData.far=420;scene.add(im)}});
 console.log('cruces',X.length,'cebras',zeb.length,'semáforos',tl.length,'aparcados',park.reduce((a,b)=>a+b.length,0))}
/* ciclo de 70 s como en un cruce urbano: 30 s verde, 3 s ámbar y 2 s de todo rojo para cada fase */
const TLN=new Map();function tlState(ph){const T=(performance.now()/1000)%70;return ph===0?(T<30?'g':T<33?'a':'r'):(T<35?'r':T<65?'g':T<68?'a':'r')}
function tlTick(){if(!TLIGHT)return;const st=[tlState(0),tlState(1)];for(const ph of [0,1])for(const k of ['r','a','g'])TLIGHT.LM[ph+k].m.color.set(st[ph]===k?TLIGHT.cols[k]:'#2a2a2a')}
/* Bilbobus: líneas reales de OpenStreetMap, marquesinas en cada parada y autobuses con su número que paran en ellas */
let BUSES=[];
function bilbobus(){if(!D.bus||!D.bus.length)return;const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),S=new THREE.Vector3(1,1,1),UP=new THREE.Vector3(0,1,0);
 /* paradas (sin repetir) */
 const st=[];for(const l of D.bus)for(const [x,y,n] of l.stops){let s=st.find(q=>Math.hypot(q.x-x,q.y-y)<14);if(!s){s={x,y,n,refs:new Set()};st.push(s)}s.refs.add(l.ref)}
 for(const s of st){let best=null;if(walkable(cellAt(s.x,s.y)))best=[s.x,s.y];else for(let r=4;r<=28&&!best;r+=4)for(let k=0;k<12;k++){const a=k*Math.PI/6,x=s.x+Math.cos(a)*r,y=s.y+Math.sin(a)*r;if(walkable(cellAt(x,y))){best=[x,y];s.a=a;break}}if(best){s.x=best[0];s.y=best[1]}if(s.a===undefined)s.a=0}
 const glass=new THREE.MeshLambertMaterial({color:'#bcd3dc',transparent:true,opacity:.35,side:THREE.DoubleSide}),frame=L('#3a3f44'),red=L('#d7262b');
 const roofG=new THREE.BoxGeometry(12,.5,5),backG=new THREE.BoxGeometry(12,7,.2),postG=new THREE.BoxGeometry(.35,8,.35),signG=new THREE.BoxGeometry(2.4,3,.3),poleG=new THREE.CylinderGeometry(.18,.18,10,6);
 const mk=(g,m,n)=>new THREE.InstancedMesh(g,m,n),roof=mk(roofG,frame,st.length),back=mk(backG,glass,st.length),post=mk(postG,frame,st.length*2),sign=mk(signG,red,st.length),pole=mk(poleG,frame,st.length);
 st.forEach((s,i)=>{const g=HT(s.x,s.y),rot=-(s.a+Math.PI/2);Q.setFromAxisAngle(UP,rot);const c=Math.cos(rot),sn=Math.sin(rot),P=(dx,dy,dz)=>V.set(s.x+dx*c+dz*sn,g+dy,s.y-dx*sn+dz*c);
  M.compose(P(0,8,0),Q,S);roof.setMatrixAt(i,M);M.compose(P(0,4,-2.3),Q,S);back.setMatrixAt(i,M);M.compose(P(-5.8,4,-2.3),Q,S);post.setMatrixAt(2*i,M);M.compose(P(5.8,4,-2.3),Q,S);post.setMatrixAt(2*i+1,M);M.compose(P(8.5,5,1.5),Q,S);pole.setMatrixAt(i,M);M.compose(P(8.5,9,1.5),Q,S);sign.setMatrixAt(i,M)});
 for(const o of [roof,back,post,sign,pole]){o.userData.far=700;scene.add(o)}
 /* autobuses */
 const sg=new THREE.BoxGeometry(42,8.2,9),wg=new THREE.BoxGeometry(40,3.2,9.15),rg=new THREE.BoxGeometry(41,.8,8.6),whG=new THREE.CylinderGeometry(1.7,1.7,1.3,10);whG.rotateX(Math.PI/2);const wm=L('#151515'),win=L('#1d252c'),white=L('#f2f2f2');
 for(const l of D.bus){const p=l.path,cum=[0];for(let i=2;i<p.length;i+=2)cum.push(cum[cum.length-1]+Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1]));const Ltot=cum[cum.length-1];if(Ltot<300)continue;
  const stopS=l.stops.map(([x,y])=>{let bd=1e9,bs=0;for(let i=0;i<p.length-2;i+=2){const ax=p[i],ay=p[i+1],dx=p[i+2]-ax,dy=p[i+3]-ay,ll=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/ll)),d=Math.hypot(x-ax-dx*t,y-ay-dy*t);if(d<bd){bd=d;bs=cum[i/2]+t*Math.sqrt(ll)}}return bd<40?bs:-1}).filter(v=>v>=0).sort((a,b)=>a-b);
  const g=new THREE.Group(),col=new THREE.Color(l.colour||'#d7262b'),add=(geo,m,x,y,z)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o};
  add(sg,red,0,5.6,0);add(wg,win,0,7.4,0);add(rg,white,0,10.1,0);const stripe=add(new THREE.BoxGeometry(42.1,1,9.1),new THREE.MeshLambertMaterial({color:col}),0,3.2,0);
  for(const [x,z] of [[-13,4.6],[-13,-4.6],[13,4.6],[13,-4.6]])add(whG,wm,x,1.7,z);
  const cv=document.createElement('canvas');cv.width=256;cv.height=64;const q=cv.getContext('2d');q.fillStyle='#111';q.fillRect(0,0,256,64);q.fillStyle=l.colour||'#d7262b';q.fillRect(4,6,64,52);q.fillStyle='#fff';q.font='bold 34px sans-serif';q.textAlign='center';q.fillText(l.ref,36,45);q.fillStyle='#ffb000';q.font='bold 20px sans-serif';q.textAlign='left';const dest=(l.name.split(/[:\-–>]/).pop()||'').trim().slice(0,16);q.fillText(dest,76,40);
  const tx=new THREE.CanvasTexture(cv),sm=new THREE.MeshBasicMaterial({map:tx});const sf=add(new THREE.PlaneGeometry(8.4,2.1),sm,21.05,8.2,0);sf.rotation.y=Math.PI/2;const ss=add(new THREE.PlaneGeometry(8.4,2.1),sm,-21.05,8.2,0);ss.rotation.y=-Math.PI/2;
  g.visible=false;scene.add(g);BUSES.push({l,p,cum,L:Ltot,stopS,g,s:Math.random()*Ltot,v:0,wait:0,next:0})}
 for(const b of BUSES){b.next=b.stopS.findIndex(v=>v>b.s);if(b.next<0)b.next=b.stopS.length}
 console.log('Bilbobus: paradas',st.length,'autobuses',BUSES.length)}
function busTick(dt){if(!BUSES.length)return;const o=P.car||P;for(const b of BUSES){
  if(b.wait>0){b.wait-=dt;b.v=0}else{const tgt=b.next<b.stopS.length?b.stopS[b.next]:1e12,dist=tgt-b.s,vmax=dist<60?Math.max(8,dist*.9):34;b.v+=(vmax-b.v)*Math.min(1,dt*1.5);
   let blocked=false;if(Math.hypot(o.x-b.x,o.y-b.y)<30){const f=(o.x-b.x)*Math.cos(b.a)+(o.y-b.y)*Math.sin(b.a);if(f>0&&f<30)blocked=true}if(blocked)b.v=0;b.s+=b.v*dt;if(b.s>=tgt-1){b.s=Math.min(b.s,tgt);b.wait=5;b.next++}if(b.s>=b.L){b.s=0;b.next=0}}
  const cum=b.cum,p=b.p;let lo=0,hi=cum.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(cum[m]<=b.s)lo=m;else hi=m}const t=(b.s-cum[lo])/((cum[hi]-cum[lo])||1),ax=p[2*lo],ay=p[2*lo+1],bx=p[2*hi],by=p[2*hi+1];b.x=ax+(bx-ax)*t;b.y=ay+(by-ay)*t;const a=Math.atan2(by-ay,bx-ax);
  if(b.a===undefined)b.a=a;let da=a-b.a;while(da>Math.PI)da-=2*Math.PI;while(da<-Math.PI)da+=2*Math.PI;b.a+=da*Math.min(1,dt*3);
  const vis=Math.hypot(b.x-o.x,b.y-o.y)<1100;b.g.visible=vis;if(vis){b.g.position.set(b.x,HT(b.x,b.y),b.y);b.g.rotation.y=-b.a}}}
/* Museo Guggenheim Bilbao: base de caliza, volúmenes curvos de titanio que se abultan y giran, atrio de vidrio y torre junto al puente de La Salve */
let GUGDONE=0,LITDONE=0,SMDONE=0;const BSIG=[];const GHI={};
/* cuerpo central de la Literaria: saliente hacia la ría, planta baja ocre con tres arcos, dos plantas blancas y frontón */
function litCentral(pp,gy,h){const edgeOut=GHI.edgeOut,W=D.polys.filter(q=>q.k==='w');let best=null;for(let i=0;i<pp.length-2;i+=2){const e=Object.assign({},edgeOut(pp,i));if(e.l<120)continue;const mx=e.ax+e.ux*e.l/2,my=e.ay+e.uy*e.l/2;if(inPoly(mx+e.nx*4,my+e.ny*4,pp)){e.nx=-e.nx;e.ny=-e.ny}let d=1e9;for(let r=40;r<900;r+=40)if(W.some(q=>inPoly(mx+e.nx*r,my+e.ny*r,q.p))){d=r;break}if(!best||d<best.d||(d===best.d&&e.l>best.e.l))best={e,d,mx,my}}if(!best)return;
 const {e,mx,my}=best,ang=Math.atan2(e.uy,e.ux),bw=95,dep=14,H=h+12,g=new THREE.Group();g.position.set(mx+e.nx*dep/2,gy,my+e.ny*dep/2);g.rotation.y=-ang+((e.nx*-Math.sin(ang)+e.ny*Math.cos(ang))<0?Math.PI:0);
 const hiTex=GHI.hiTex,facades=GHI.facades;const ochre=hiTex(q=>{q.scale(2,2);q.fillStyle='#d9a94a';q.fillRect(0,0,512,256);q.fillStyle='rgba(120,80,20,.3)';for(let y=0;y<256;y+=20)q.fillRect(0,y,512,2);for(let i=0;i<3;i++){const cx=85+i*171;q.fillStyle='#c79535';q.beginPath();q.moveTo(cx-52,256);q.lineTo(cx-52,120);q.arc(cx,120,52,Math.PI,0);q.lineTo(cx+52,256);q.fill();q.fillStyle='#262b2f';q.beginPath();q.moveTo(cx-42,256);q.lineTo(cx-42,122);q.arc(cx,122,42,Math.PI,0);q.lineTo(cx+42,256);q.fill();q.strokeStyle='#4a4f52';q.lineWidth=2;for(let x=cx-40;x<cx+42;x+=9){q.beginPath();q.moveTo(x,256);q.lineTo(x,100);q.stroke()}}},1,1,1024,512);
 const low=new THREE.Mesh(new THREE.BoxGeometry(bw,16,dep),[L('#d2a044'),L('#d2a044'),L('#d2a044'),L('#d2a044'),ochre,L('#d2a044')]);low.position.y=8;g.add(low);
 const up=new THREE.Mesh(new THREE.BoxGeometry(bw,H-16,dep),[facades.lit,facades.lit,L('#ebe8e1'),L('#ebe8e1'),facades.lit,facades.lit]);up.position.y=16+(H-16)/2;g.add(up);
 const co=new THREE.Mesh(new THREE.BoxGeometry(bw+4,2,dep+3),L('#e3ded2'));co.position.y=H+1;g.add(co);
 const ts=new THREE.Shape();ts.moveTo(-bw/2-2,0);ts.lineTo(bw/2+2,0);ts.lineTo(0,17);ts.lineTo(-bw/2-2,0);const pg=new THREE.ExtrudeGeometry(ts,{depth:dep+1,bevelEnabled:false});pg.translate(0,H+2,-(dep+1)/2);g.add(new THREE.Mesh(pg,L('#efece5')));
 const rl=new THREE.Mesh(new THREE.BoxGeometry(bw+20,3,6),L('#cfc9bb'));rl.position.set(0,1.5,dep/2+6);g.add(rl);scene.add(g)}
function guggenheim(pp){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,gl=1e9;for(let i=0;i<pp.length;i+=2){x0=Math.min(x0,pp[i]);x1=Math.max(x1,pp[i]);y0=Math.min(y0,pp[i+1]);y1=Math.max(y1,pp[i+1]);gl=Math.min(gl,HT(pp[i],pp[i+1]))}
 const tiT=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const q=c.getContext('2d');const g=q.createLinearGradient(0,0,256,256);g.addColorStop(0,'#c9ccd0');g.addColorStop(.5,'#aeb3b8');g.addColorStop(1,'#d6d8da');q.fillStyle=g;q.fillRect(0,0,256,256);
  for(let y=0;y<256;y+=16)for(let x=(y/16%2)*20;x<256;x+=40){q.fillStyle='rgba('+(150+Math.random()*60|0)+','+(155+Math.random()*60|0)+','+(165+Math.random()*60|0)+',.35)';q.fillRect(x,y,39,15);q.strokeStyle='rgba(90,95,100,.35)';q.strokeRect(x+.5,y+.5,39,15)}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,3);return t})();
 const ti=new THREE.MeshPhongMaterial({map:tiT,color:new THREE.Color(1.25,1.27,1.3),shininess:60,specular:new THREE.Color('#b8c0c8'),side:THREE.DoubleSide}),lime=L('#d9c49c'),glass=new THREE.MeshPhongMaterial({color:'#7fa4b4',shininess:90,specular:new THREE.Color('#c8dde6'),transparent:true,opacity:.85,side:THREE.DoubleSide});
 /* base */const sh=new THREE.Shape();for(let i=0;i<pp.length;i+=2)i?sh.lineTo(pp[i],-pp[i+1]):sh.moveTo(pp[i],-pp[i+1]);const bg=new THREE.ExtrudeGeometry(sh,{depth:26,bevelEnabled:false});bg.rotateX(-Math.PI/2);bg.translate(0,gl-1,0);scene.add(new THREE.Mesh(bg,lime));
 /* volumen curvo: anillos elípticos que se abultan, se inclinan y giran con la altura */
 const petal=(cx,cy,rx,ry,H,rot,lean,tw,mat,z0)=>{const NS=28,NR=14,P=[],I=[],U=[];for(let j=0;j<=NR;j++){const t=j/NR,bul=1+.32*Math.sin(Math.PI*t)-.25*t,a0=rot+tw*t,lx=lean*t*t*H*.35;for(let k=0;k<=NS;k++){const a=k/NS*Math.PI*2,ex=Math.cos(a)*rx*bul,ey=Math.sin(a)*ry*bul*(1-.35*t),x=cx+ex*Math.cos(a0)-ey*Math.sin(a0)+lx*Math.cos(rot),y=cy+ex*Math.sin(a0)+ey*Math.cos(a0)+lx*Math.sin(rot);P.push(x,z0+t*H,y);U.push(k/NS*4,t*3)}}
  for(let j=0;j<NR;j++)for(let k=0;k<NS;k++){const a=j*(NS+1)+k,b=a+NS+1;I.push(a,b,a+1,a+1,b,b+1)}const c0=P.length/3;let sx=0,sy=0,sz=0;const top=NR*(NS+1);for(let k=0;k<=NS;k++){sx+=P[3*(top+k)];sy+=P[3*(top+k)+1];sz+=P[3*(top+k)+2]}P.push(sx/(NS+1),sy/(NS+1)+H*.06,sz/(NS+1));U.push(0,0);for(let k=0;k<NS;k++)I.push(top+k,c0,top+k+1);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();const m=new THREE.Mesh(g,mat);m.castShadow=m.receiveShadow=true;scene.add(m)};
 const W=x1-x0,Hh=y1-y0,cy=(y0+y1)/2,base=gl+24;let s=91;const r=()=>(s=s*16807%2147483647)/2147483647;
 /* galerías de titanio a lo largo de la ría */
 for(let i=0;i<11;i++){const t=.08+i*.075,cx=x0+W*t,yy=cy+(r()-.5)*Hh*.45;petal(cx,yy,30+r()*40,20+r()*26,70+r()*70,r()*3,(r()-.5)*1.2,(r()-.5)*1.4,ti,base)}
 /* gran galería alargada hacia el puente */petal(x0+W*.86,cy+Hh*.1,90,34,70,.15,.6,.3,ti,base);
 /* atrio central de vidrio y titanio */petal(x0+W*.38,cy-Hh*.05,46,40,185,.4,.5,1.6,glass,base);petal(x0+W*.38,cy-Hh*.05,34,30,200,1.2,-.6,-1.2,ti,base);
 /* torre junto al puente de La Salve */petal(x1-W*.04,cy-Hh*.18,22,18,190,.2,.2,.5,lime,base);petal(x1-W*.04,cy-Hh*.18,18,14,200,.9,.3,1,ti,base);
 /* bloques de caliza */for(const [t,w,d,h] of [[.2,70,40,60],[.55,90,46,48],[.7,60,50,70]]){const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),lime);b.position.set(x0+W*t,base+h/2,cy+Hh*.22);b.castShadow=true;scene.add(b)}
 console.log('Guggenheim')}
/* parterres de plazas y rotondas: jardineras elevadas con bordillo de piedra y césped (los parques grandes siguen a ras de suelo) */
/* San Mamés: fachada blanca de lamas, cubierta anular blanca abierta sobre el campo, gradas rojas y césped con las líneas */
function sanMames(pp){const S=3.5,AN=8,hiTex=GHI.hiTex,n=pp.length/2-1;let cx=0,cy=0;for(let i=0;i<n;i++){cx+=pp[2*i];cy+=pp[2*i+1]}cx/=n;cy/=n;
 const pit=D.polys.find(q=>q.k==='pitch'&&inPoly(cx,cy,q.p))||D.polys.find(q=>q.k==='pitch'&&Math.hypot(q.p[0]-cx,q.p[1]-cy)<300);
 let ux=1,uy=0,PL=105*3.5,PW=68*3.5,pcx=cx,pcy=cy;if(pit){const q=pit.p,e1=[q[2]-q[0],q[3]-q[1]],e2=[q[4]-q[2],q[5]-q[3]],l1=Math.hypot(...e1),l2=Math.hypot(...e2);pcx=(q[0]+q[4])/2;pcy=(q[1]+q[5])/2;
  if(l1>l2){ux=e1[0]/l1;uy=e1[1]/l1;PL=l1;PW=l2}else{ux=e2[0]/l2;uy=e2[1]/l2;PL=l2;PW=l1}}
 const vx=-uy,vy=ux,N=144,H=46*S;let gy=1e9;for(let i=0;i<n;i++)gy=Math.min(gy,HT(pp[2*i],pp[2*i+1]));gy-=.5;
 const ray=(dx,dy)=>{let best=0;for(let i=0;i<n;i++){const ax=pp[2*i]-pcx,ay=pp[2*i+1]-pcy,bx=pp[2*i+2]-pcx,by=pp[2*i+3]-pcy,ex=bx-ax,ey=by-ay,den=dx*ey-dy*ex;if(Math.abs(den)<1e-9)continue;const t=(ax*ey-ay*ex)/den,u=(ax*dy-ay*dx)/den;if(t>0&&u>=0&&u<=1)best=Math.max(best,t)}return best};
 const sup=(dx,dy,A,B,pw)=>{const a=dx*ux+dy*uy,b=dx*vx+dy*vy;return 1/Math.pow(Math.pow(Math.abs(a/A),pw)+Math.pow(Math.abs(b/B),pw),1/pw)};
 const O=[],I=[],Bt=[],T=[];for(let i=0;i<=N;i++){const t=i/N*Math.PI*2,dx=Math.cos(t),dy=Math.sin(t),ro=ray(dx,dy)||PL*.9,ri=Math.min(ro*.62,sup(dx,dy,PL*.47,PW*.62,2)),rb=sup(dx,dy,PL/2+6*S,PW/2+6*S,4),rt=rb+(ro-rb)*.86;
  O.push([pcx+dx*ro,pcy+dy*ro]);I.push([pcx+dx*ri,pcy+dy*ri]);Bt.push([pcx+dx*rb,pcy+dy*rb]);T.push([pcx+dx*rt,pcy+dy*rt])}
 const strip=(A,ya,Bb,yb,vs)=>{const P=[],U=[],X=[];let acc=0;for(let i=0;i<=N;i++){if(i)acc+=Math.hypot(A[i][0]-A[i-1][0],A[i][1]-A[i-1][1]);const l=Math.hypot(A[i][0]-Bb[i][0],A[i][1]-Bb[i][1],ya-yb);P.push(A[i][0],ya,A[i][1],Bb[i][0],yb,Bb[i][1]);U.push(acc/vs,0,acc/vs,l/vs);if(i<N){const k=2*i;X.push(k,k+1,k+2,k+1,k+3,k+2)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(X);g.computeVertexNormals();return g};
 const DS=THREE.DoubleSide,add=(g,m)=>{m.side=DS;const ms=new THREE.Mesh(g,m);scene.add(ms);addCull(ms,1600)};
 const fins=hiTex(q=>{q.fillStyle='#e9ecee';q.fillRect(0,0,256,256);for(let x=0;x<256;x+=16){const g=q.createLinearGradient(x,0,x+16,0);g.addColorStop(0,'#fbfcfd');g.addColorStop(.55,'#d9dee2');g.addColorStop(1,'#a9b1b7');q.fillStyle=g;q.fillRect(x,0,14,256);q.fillStyle='#5d666d';q.fillRect(x+14,0,2,256)}
  q.fillStyle='rgba(60,70,78,.35)';for(let y=0;y<256;y+=64)q.fillRect(0,y,256,3)},1,1,256,256);
 const roofM=hiTex(q=>{q.fillStyle='#eef0f1';q.fillRect(0,0,256,256);q.fillStyle='rgba(120,130,140,.35)';for(let x=0;x<256;x+=32)q.fillRect(x,0,3,256);q.fillStyle='rgba(255,255,255,.6)';for(let x=12;x<256;x+=32)q.fillRect(x,0,6,256)},1,1,256,256);
 const seats=hiTex(q=>{q.fillStyle='#b3101b';q.fillRect(0,0,256,256);for(let y=0;y<256;y+=16){q.fillStyle='#7d0a12';q.fillRect(0,y+11,256,5)}q.fillStyle='#e8e8e8';q.fillRect(0,120,256,10);q.fillStyle='#3a3f44';for(let x=0;x<256;x+=128)q.fillRect(x,0,6,256)},1,1,256,256);
 add(strip(O,gy,O,gy+H,8*S),fins);add(strip(O,gy+H,I,gy+H-5*S,12*S),roofM);add(strip(Bt,gy+1.5,T,gy+33*S,10*S),seats);
 add(strip(T,gy+33*S,T,gy+H-4*S,8*S),new THREE.MeshLambertMaterial({color:'#4a5158'}));add(strip(T,gy+H-4*S,O,gy+H,10*S),new THREE.MeshLambertMaterial({color:'#c9cdd1'}));
 /* césped con franjas y líneas blancas */
 const cv=document.createElement('canvas');cv.width=1024;cv.height=664;const q=cv.getContext('2d');for(let i=0;i<16;i++){q.fillStyle=i%2?'#3f8a3a':'#4a9a42';q.fillRect(i*64,0,64,664)}
 q.strokeStyle='#f4f4f0';q.lineWidth=5;const m=30,w=1024-2*m,h=664-2*m;q.strokeRect(m,m,w,h);q.beginPath();q.moveTo(512,m);q.lineTo(512,664-m);q.stroke();q.beginPath();q.arc(512,332,88,0,7);q.stroke();
 for(const sd of [0,1]){const x=sd?1024-m:m,dir=sd?-1:1;q.strokeRect(Math.min(x,x+dir*160),332-196,160,392);q.strokeRect(Math.min(x,x+dir*54),332-90,54,180);q.beginPath();q.arc(x+dir*106,332,88,sd?Math.PI*.7:-Math.PI*.3,sd?Math.PI*1.3:Math.PI*.3);q.stroke()}
 const tx=new THREE.CanvasTexture(cv);tx.anisotropy=AN;const EL2=PL/2+6*S,EW2=PW/2+6*S,pg=new THREE.PlaneGeometry(EL2*2,EW2*2);const uvs=pg.attributes.uv;for(let i=0;i<uvs.count;i++){uvs.setXY(i,.5+(uvs.getX(i)-.5)*EL2*2/PL*1.0,.5+(uvs.getY(i)-.5)*EW2*2/PW)}
 tx.wrapS=tx.wrapT=THREE.ClampToEdgeWrapping;pg.rotateX(-Math.PI/2);const pm=new THREE.Mesh(pg,new THREE.MeshLambertMaterial({map:tx}));pm.rotation.y=-Math.atan2(uy,ux);pm.position.set(pcx,gy+1.2,pcy);scene.add(pm);addCull(pm,1600);
 const fan=[],fi=[];fan.push(pcx,gy+1,pcy);for(let i=0;i<=N;i++)fan.push(Bt[i][0],gy+1,Bt[i][1]);for(let i=1;i<=N;i++)fi.push(0,i,i+1);const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.Float32BufferAttribute(fan,3));fg.setIndex(fi);fg.computeVertexNormals();add(fg,new THREE.MeshLambertMaterial({color:'#3f8a3a'}));
 console.log('San Mamés listo')}

/* rótulos reales de tiendas, bares y oficinas (nombres de OpenStreetMap) en la planta baja de cada edificio */
function rotulos(){const AN=8;if(!BSIG.length||!(D.pois&&D.pois.length))return;const edgeOut=GHI.edgeOut,G=new Map(),C=60;
 for(const [pp,top0] of BSIG)for(let i=0;i<pp.length-2;i+=2){const e=edgeOut(pp,i);if(!(e.l>=14))continue;const E={e,top0,occ:[]};const x0=Math.min(e.ax,e.ax+e.ux*e.l),x1=Math.max(e.ax,e.ax+e.ux*e.l),y0=Math.min(e.ay,e.ay+e.uy*e.l),y1=Math.max(e.ay,e.ay+e.uy*e.l);
  for(let gx=Math.floor((x0-30)/C);gx<=Math.floor((x1+30)/C);gx++)for(let gy=Math.floor((y0-30)/C);gy<=Math.floor((y1+30)/C);gy++){const k=gx+'|'+gy;if(!G.has(k))G.set(k,[]);G.get(k).push(E)}}
 const NO=/metro|geltoki|estaci[oó]n|parking|aparcamiento|instituto|ikastetxe|colegio|parroquia|iglesia|eliza|plaza|parque|torre iberdrola|azkuna|hospital|ospitale|universi|unibertsit|museo|palacio|jauregi|monumento|homenaje|escultura|fuente|iturri|kiosko|parada|geltokia|^\d/i,seen=new Map(),SG=[];
 for(const p of D.pois){let nm=(p.n||'').split(' ').slice(0,5).join(' ').trim();if(!nm||nm.length<3||NO.test(nm))continue;if(nm.length>26)nm=nm.slice(0,25)+'.';
  const sk=nm.toLowerCase(),prev=seen.get(sk);if(prev&&prev.some(([x,y])=>Math.hypot(x-p.x,y-p.y)<40))continue;
  let best=null,bd=30;for(const E of G.get(Math.floor(p.x/C)+'|'+Math.floor(p.y/C))||[]){const e=E.e,t=Math.max(0,Math.min(e.l,(p.x-e.ax)*e.ux+(p.y-e.ay)*e.uy)),d=Math.hypot(p.x-e.ax-e.ux*t,p.y-e.ay-e.uy*t);if(d<bd){bd=d;best=[E,t]}}
  if(!best)continue;const [E,t0]=best,e=E.e;if(!walkable(cellAt(e.ax+e.ux*t0+e.nx*14,e.ay+e.uy*t0+e.ny*14)))continue;
  const hS=2.4,w=Math.max(7,Math.min(20,hS*(1.2+nm.length*.42)));if(e.l<w+2)continue;let t=Math.max(w/2+1,Math.min(e.l-w/2-1,t0)),ok=false;
  for(const dt of [0,w+1,-(w+1),2*(w+1),-2*(w+1)]){const tt=t+dt;if(tt<w/2+1||tt>e.l-w/2-1)continue;if(E.occ.some(([a,b])=>tt+w/2>a&&tt-w/2<b))continue;t=tt;ok=true;break}
  if(!ok)continue;E.occ.push([t-w/2-1,t+w/2+1]);if(!prev)seen.set(sk,[[p.x,p.y]]);else prev.push([p.x,p.y]);SG.push({nm,E,t,w,hS});if(SG.length>=1536)break}
 if(!SG.length)return;const PER=512,NA=Math.ceil(SG.length/PER),atl=[],ctx=[];
 for(let a=0;a<NA;a++){const c=document.createElement('canvas');c.width=2048;c.height=2048;atl.push(c);ctx.push(c.getContext('2d'))}
 const PAL=[['#1d3b2a','#f2e9d0'],['#8e1b1b','#ffffff'],['#10233f','#ffffff'],['#151515','#f5c542'],['#f4f1ea','#1a1a1a'],['#0f5c5a','#ffffff'],['#4a2a6e','#ffffff'],['#c4561a','#ffffff'],['#2b2b2b','#ffffff'],['#e9e4d8','#8e1b1b'],['#1f4e8c','#ffffff'],['#000000','#ffffff']];
 const hash=s=>{let h=7;for(const ch of s)h=(h*31+ch.charCodeAt(0))>>>0;return h};const B=new Map();
 SG.forEach((g,i)=>{const a=i/PER|0,j=i%PER,cx=(j%8)*256,cy=(j/8|0)*32,q=ctx[a],[bg,fg]=PAL[hash(g.nm)%PAL.length],asp=g.w/g.hS,cw=Math.min(256,32*asp),x0=cx+(256-cw)/2;
  q.fillStyle=bg;q.fillRect(cx,cy,256,32);q.fillStyle='rgba(255,255,255,.18)';q.fillRect(x0+2,cy+2,cw-4,2);q.fillStyle=fg;let fs=22;q.font=`bold ${fs}px Arial, sans-serif`;let tw=q.measureText(g.nm).width;if(tw>cw-12){fs=Math.max(10,fs*(cw-12)/tw|0);q.font=`bold ${fs}px Arial, sans-serif`;tw=q.measureText(g.nm).width}
  q.textBaseline='middle';q.fillText(g.nm,x0+(cw-tw)/2,cy+17);
  const e=g.E.e,mx=e.ax+e.ux*g.t,my=e.ay+e.uy*g.t,yb=Math.min(HT(mx,my)+9.2,g.E.top0-1.2)-g.hS/2,ox=e.nx*.35,oy=e.ny*.35,k=a+'|'+Math.floor(mx/700)+'|'+Math.floor(my/700);let b=B.get(k);if(!b){b={a,P:[],U:[],N:[],X:[],AW:[],AWC:[]};B.set(k,b)}
  const ax=mx-e.ux*g.w/2+ox,ay=my-e.uy*g.w/2+oy,bx=mx+e.ux*g.w/2+ox,by=my+e.uy*g.w/2+oy,u0=x0/2048,u1=(x0+cw)/2048,v0=1-(cy+32)/2048,v1=1-cy/2048,n0=b.P.length/3;
  b.P.push(ax,yb,ay,bx,yb,by,bx,yb+g.hS,by,ax,yb+g.hS,ay);b.U.push(u1,v0,u0,v0,u0,v1,u1,v1);for(let r=0;r<4;r++)b.N.push(e.nx,0,e.ny);b.X.push(n0,n0+1,n0+2,n0,n0+2,n0+3);
  if(hash(g.nm)%3===0){const d=2.6,yt=yb-.2,yl=yt-1.8,col=new THREE.Color(bg),AW=b.AW,AWC=b.AWC;AW.push(ax,yt,ay,bx,yt,by,bx+e.nx*d,yl,by+e.ny*d,ax,yt,ay,bx+e.nx*d,yl,by+e.ny*d,ax+e.nx*d,yl,ay+e.ny*d);for(let r=0;r<6;r++)AWC.push(col.r,col.g,col.b)}});
 const mats=atl.map(c=>{const t=new THREE.CanvasTexture(c);t.anisotropy=AN;t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshLambertMaterial({map:t,side:THREE.DoubleSide})});
 for(const b of B.values()){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.U,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.N,3));g.setIndex(b.X);const ms=new THREE.Mesh(g,mats[b.a]);scene.add(ms);addCull(ms,520)}
 const awM=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});let naw=0;for(const b of B.values())if(b.AW.length){naw+=b.AW.length/18;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.AW,3));g.setAttribute('color',new THREE.Float32BufferAttribute(b.AWC,3));g.computeVertexNormals();const ms=new THREE.Mesh(g,awM);scene.add(ms);addCull(ms,520)}
 console.log('rótulos',SG.length,'toldos',naw)}
/* aviones: reactores de pasillo único que cruzan el cielo, la mayoría rumbo al aeropuerto de Loiu (al norte), con luces de navegación y estela */
const PLANES=[];let PLREADY=0;
function planeMesh(k){const S=3.5,g=new THREE.Group(),M=(c,e)=>new THREE.MeshLambertMaterial({color:c,fog:false,emissive:e||0x000000}),white=M('#f1f3f5'),grey=M('#9aa3ab'),dark=M('#2f353b');
 const TAIL=['#c8102e','#0b3d91','#f2b705','#1a7f5a','#5b2a86','#e35205'][k%6],tail=M(TAIL);
 const L=37*S,R=2*S,fus=new THREE.Mesh(new THREE.CylinderGeometry(R,R,L*.78,12),white);fus.rotation.z=Math.PI/2;g.add(fus);
 const nose=new THREE.Mesh(new THREE.SphereGeometry(R,12,8,0,Math.PI*2,0,Math.PI/2),white);nose.rotation.z=-Math.PI/2;nose.scale.set(1,1.6,1);nose.position.x=L*.39;g.add(nose);
 const tc=new THREE.Mesh(new THREE.ConeGeometry(R,L*.22,12),white);tc.rotation.z=Math.PI/2;tc.position.x=-L*.5;g.add(tc);
 const wingShape=(span,root,tip,sweep)=>{const sh=new THREE.Shape();sh.moveTo(0,0);sh.lineTo(-sweep,span);sh.lineTo(-sweep-tip,span);sh.lineTo(-root,0);sh.lineTo(0,0);const ge=new THREE.ExtrudeGeometry(sh,{depth:.35*S,bevelEnabled:false});ge.rotateX(Math.PI/2);return ge};
 for(const sd of [1,-1]){const w=new THREE.Mesh(wingShape(17*S,7*S,2*S,6*S),grey);w.position.set(L*.08,-R*.5,0);w.scale.z=sd;g.add(w);
  const hs=new THREE.Mesh(wingShape(6*S,3.5*S,1.4*S,3*S),grey);hs.position.set(-L*.4,R*.2,0);hs.scale.z=sd;g.add(hs);
  const en=new THREE.Mesh(new THREE.CylinderGeometry(1*S,.9*S,4.2*S,10),dark);en.rotation.z=Math.PI/2;en.position.set(L*.12,-R*1.3,sd*5.8*S);g.add(en);
  const nl=new THREE.Mesh(new THREE.SphereGeometry(.6*S,6,4),new THREE.MeshBasicMaterial({color:sd>0?'#ff2a2a':'#2aff5a',fog:false}));nl.position.set(L*.08-6*S-1*S,-R*.5,sd*17*S);g.add(nl)}
 const vs=new THREE.Shape();vs.moveTo(0,0);vs.lineTo(-5*S,7.5*S);vs.lineTo(-7.5*S,7.5*S);vs.lineTo(-7*S,0);vs.lineTo(0,0);const vg=new THREE.ExtrudeGeometry(vs,{depth:.4*S,bevelEnabled:false});const vt=new THREE.Mesh(vg,tail);vt.position.set(-L*.36,R*.6,-.2*S);g.add(vt);
 const belly=new THREE.Mesh(new THREE.CylinderGeometry(R*1.01,R*1.01,L*.6,12,1,true,Math.PI*.15,Math.PI*.7),tail);belly.rotation.z=Math.PI/2;belly.rotation.x=Math.PI;g.add(belly);
 const strobe=new THREE.Mesh(new THREE.SphereGeometry(.9*S,6,4),new THREE.MeshBasicMaterial({color:'#ffffff',fog:false}));strobe.position.set(0,-R*1.05,0);g.add(strobe);g.userData.strobe=strobe;
 /* estelas de condensación detrás de los motores (solo en los que van altos) */
 const tr=new THREE.Mesh(new THREE.PlaneGeometry(260*S,1.6*S),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.55,fog:false,side:THREE.DoubleSide,depthWrite:false}));tr.rotation.x=Math.PI/2;tr.position.set(-L*.5-130*S,-R*1.3,0);g.add(tr);g.userData.trail=tr;
 g.traverse(o=>{o.castShadow=false;o.frustumCulled=false});return g}
function planeSpawn(p,first){const o=P.car||P,S=3.5,toLoiu=Math.random()<.65;let a=toLoiu?Math.atan2(-16700-o.y,10000-o.x)+(Math.random()-.5)*.5:Math.random()*Math.PI*2;
 const side=(Math.random()-.5)*2*900,far=first?(Math.random()-.5)*3000:-1900,dx=Math.cos(a),dy=Math.sin(a);
 p.x=o.x+dx*far-dy*side;p.y=o.y+dy*far+dx*side;p.a=a;p.hi=!toLoiu&&Math.random()<.6;p.alt=HT(o.x,o.y)+(p.hi?(280+Math.random()*80)*S:(140+Math.random()*90)*S);
 p.v=(p.hi?230:85)*S;p.vz=toLoiu?-2.2*S:(p.hi?0:1.5*S);p.m.rotation.set(0,-a,0);p.m.rotateZ(p.vz<0?-.05:p.vz>0?.06:0);p.m.userData.trail.visible=p.hi}
function planes(){for(let i=0;i<4;i++){const m=planeMesh(i+Math.floor(Math.random()*6)),p={m};m.scale.setScalar(1);scene.add(m);planeSpawn(p,true);PLANES.push(p)}PLREADY=1}
function planeTick(dt){if(!PLREADY)return;const o=P.car||P,t=performance.now();for(const p of PLANES){p.x+=Math.cos(p.a)*p.v*dt;p.y+=Math.sin(p.a)*p.v*dt;p.alt+=p.vz*dt;
  p.m.position.set(p.x,p.alt,p.y);p.m.userData.strobe.visible=(t/1000%1.2)<.08;const d=Math.hypot(p.x-o.x,p.y-o.y);if(d>1950&&((p.x-o.x)*Math.cos(p.a)+(p.y-o.y)*Math.sin(p.a))>0)planeSpawn(p,false)}}
function raisedGardens(){const hiTex=GHI.hiTex;const grass=hiTex(q=>{const p=photoPat(q,'leaf',.25);q.fillStyle='#4f7a34';q.fillRect(0,0,512,512);if(p){q.fillStyle=p;q.fillRect(0,0,512,512)}},1/40,1/40,512,512),curb=L('#c9c4b8'),B=new Map();let n=0;
 for(const q of D.polys){if(q.k!=='g')continue;const P=q.p,xs=[],ys=[];let A=0;for(let i=0;i<P.length-2;i+=2){A+=P[i]*P[i+3]-P[i+2]*P[i+1]}A=Math.abs(A)/2/((D.S||3.5)**2);if(A>3000||A<6)continue;
  let gl=1e9,gx=0,gy=0;const m=P.length/2;for(let i=0;i<P.length;i+=2){gl=Math.min(gl,HT(P[i],P[i+1]));gx+=P[i];gy+=P[i+1]}gx/=m;gy/=m;
  const sh=new THREE.Shape();for(let i=0;i<P.length;i+=2)i?sh.lineTo(P[i],-P[i+1]):sh.moveTo(P[i],-P[i+1]);const g=new THREE.ExtrudeGeometry(sh,{depth:2.2,bevelEnabled:false});g.rotateX(-Math.PI/2);g.translate(0,gl-.2,0);
  const key=Math.floor(gx/700)+'|'+Math.floor(gy/700);if(!B.has(key))B.set(key,[[],[]]);const sl=(gr)=>{const o=new THREE.BufferGeometry();for(const at of ['position','normal','uv']){const A=g.attributes[at];o.setAttribute(at,new THREE.Float32BufferAttribute(A.array.slice(gr.start*A.itemSize,(gr.start+gr.count)*A.itemSize),A.itemSize))}return o};B.get(key)[0].push(sl(g.groups[0]));B.get(key)[1].push(sl(g.groups[1]));n++}
 for(const [cp,sd] of B.values())for(const [gs,m] of [[cp,grass],[sd,curb]]){const mg=THREE.BufferGeometryUtils.mergeGeometries(gs,false);if(!mg)continue;const ms=new THREE.Mesh(mg,m);ms.receiveShadow=true;scene.add(ms);addCull(ms,900)}
 console.log('jardineras',n)}
/* Parque de Doña Casilda: farolas fernandinas y bancos a lo largo de los paseos, estanques con borde de piedra, agua con reflejo y surtidor */
function parqueCasilda(){if(ZONE!=='bilbao')return;const park=D.polys.find(q=>q.k==='g'&&inPoly(1150,-3146,q.p));if(!park)return;const inP=(x,y)=>inPoly(x,y,park.p);
 const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),S=new THREE.Vector3(1,1,1),UP=new THREE.Vector3(0,1,0),lamps=[],benches=[];
 for(const p of D.paths){if(p.t!=='fo'&&p.t!=='pe')continue;const P=p.p;let acc=0,side=1;for(let i=0;i<P.length-2;i+=2){const ax=P[i],ay=P[i+1],bx=P[i+2],by=P[i+3],L=Math.hypot(bx-ax,by-ay);if(L<1)continue;const ux=(bx-ax)/L,uy=(by-ay)/L;
  for(let t=(40-acc%40);t<L;t+=40){const x=ax+ux*t,y=ay+uy*t;if(!inP(x,y))continue;side=-side;const off=p.w/2+3;lamps.push([x-uy*off*side,y+ux*off*side]);const bx2=x+ux*20+uy*off*side,by2=y+uy*20-ux*off*side;if(inP(bx2,by2))benches.push([bx2,by2,Math.atan2(uy,ux)+(side>0?0:Math.PI)])}acc+=L}}
 const green=L('#27402f'),lant=new THREE.MeshBasicMaterial({color:'#ffe3a8'}),wood=L('#6b4a2e'),iron=L('#2a2d2f');
 const pole=new THREE.InstancedMesh(new THREE.CylinderGeometry(.25,.45,12,6),green,lamps.length),lan=new THREE.InstancedMesh(new THREE.CylinderGeometry(.9,.6,1.8,6),lant,lamps.length),cap=new THREE.InstancedMesh(new THREE.ConeGeometry(1.1,.9,6),green,lamps.length);
 lamps.forEach(([x,y],i)=>{const g=HT(x,y);M.compose(V.set(x,g+6,y),Q.identity(),S);pole.setMatrixAt(i,M);M.compose(V.set(x,g+12.8,y),Q,S);lan.setMatrixAt(i,M);M.compose(V.set(x,g+14.1,y),Q,S);cap.setMatrixAt(i,M)});
 const seatG=new THREE.BoxGeometry(6,.35,1.6),backG=new THREE.BoxGeometry(6,1.4,.25),legG=new THREE.BoxGeometry(.3,1.5,1.5),seat=new THREE.InstancedMesh(seatG,wood,benches.length),back=new THREE.InstancedMesh(backG,wood,benches.length),legs=new THREE.InstancedMesh(legG,iron,benches.length*2);
 benches.forEach(([x,y,a],i)=>{const g=HT(x,y);Q.setFromAxisAngle(UP,-a);const c=Math.cos(-a),sn=Math.sin(-a),P3=(dx,dy,dz)=>V.set(x+dx*c+dz*sn,g+dy,y-dx*sn+dz*c);M.compose(P3(0,1.6,0),Q,S);seat.setMatrixAt(i,M);M.compose(P3(0,2.6,-.7),Q,S);back.setMatrixAt(i,M);M.compose(P3(-2.6,.8,0),Q,S);legs.setMatrixAt(2*i,M);M.compose(P3(2.6,.8,0),Q,S);legs.setMatrixAt(2*i+1,M)});
 for(const o of [pole,lan,cap,seat,back,legs]){o.userData.far=700;scene.add(o)}
 /* estanques */const water=new THREE.MeshPhongMaterial({color:'#3f6b6e',shininess:120,specular:new THREE.Color('#cfe3e6'),transparent:true,opacity:.88}),stone=L('#cfc8b8');
 for(const w of D.polys){if(w.k!=='w')continue;let cx=0,cy=0;const n=w.p.length/2;for(let i=0;i<w.p.length;i+=2){cx+=w.p[i];cy+=w.p[i+1]}cx/=n;cy/=n;if(!inP(cx,cy))continue;let gl=1e9;for(let i=0;i<w.p.length;i+=2)gl=Math.min(gl,HT(w.p[i],w.p[i+1]));
  const sh=new THREE.Shape();for(let i=0;i<w.p.length;i+=2)i?sh.lineTo(w.p[i],-w.p[i+1]):sh.moveTo(w.p[i],-w.p[i+1]);const sg=new THREE.ShapeGeometry(sh);sg.rotateX(-Math.PI/2);sg.translate(0,gl+.35,0);scene.add(new THREE.Mesh(sg,water));
  for(let i=0;i<w.p.length-2;i+=2){const ax=w.p[i],ay=w.p[i+1],bx=w.p[i+2],by=w.p[i+3],L=Math.hypot(bx-ax,by-ay);if(L<.5)continue;const b=new THREE.Mesh(new THREE.BoxGeometry(L+.8,1.6,1.2),stone);b.position.set((ax+bx)/2,gl+.6,(ay+by)/2);b.rotation.y=-Math.atan2(by-ay,bx-ax);scene.add(b)}
  let A=0;for(let i=0;i<w.p.length-2;i+=2)A+=w.p[i]*w.p[i+3]-w.p[i+2]*w.p[i+1];if(Math.abs(A)/2>15000){const jet=new THREE.Mesh(new THREE.ConeGeometry(2.2,16,10,1,true),new THREE.MeshLambertMaterial({color:'#eef6f8',transparent:true,opacity:.55,side:THREE.DoubleSide}));jet.position.set(cx,gl+8,cy);scene.add(jet);const base=new THREE.Mesh(new THREE.CylinderGeometry(4,4.5,1.2,14),stone);base.position.set(cx,gl+.6,cy);scene.add(base)}}
 console.log('Doña Casilda: farolas',lamps.length,'bancos',benches.length)}
function chunkAll(){const big=[];scene.traverse(o=>{if(o.isInstancedMesh&&!o.userData.ch&&o.count>200)big.push(o)});const m4=new THREE.Matrix4(),c4=new THREE.Color();
 for(const im of big){const G=new Map();for(let i=0;i<im.count;i++){im.getMatrixAt(i,m4);const e=m4.elements,k=Math.floor(e[12]/400)+'|'+Math.floor(e[14]/400);if(!G.has(k))G.set(k,[]);G.get(k).push(i)}
  const par=im.parent||scene;for(const ids of G.values()){const n=new THREE.InstancedMesh(im.geometry,im.material,ids.length);n.userData.ch=true;n.castShadow=im.castShadow;n.receiveShadow=im.receiveShadow;ids.forEach((i,j)=>{im.getMatrixAt(i,m4);n.setMatrixAt(j,m4);if(im.instanceColor){im.getColorAt(i,c4);n.setColorAt(j,c4)}});n.computeBoundingSphere();par.add(n);addCull(n,im.userData.far||750)}
  par.remove(im)}}
function addCull(o,f){const g=o.geometry;if(!o.isInstancedMesh){g.computeBoundingSphere()}const bs=o.isInstancedMesh?o.boundingSphere:g.boundingSphere;if(bs)CULL.push({o,x:bs.center.x,z:bs.center.z,r:bs.radius,f})}
let cullF=0;function cullTick(){if((cullF++)%15)return;const far=(scene.fog?scene.fog.far:1100)+60,o=P.car||P,cx=o.x,cz=o.y;for(const c of CULL)c.o.visible=Math.hypot(c.x-cx,c.z-cz)<(c.f||far)+c.r}
function render(){const dt=Math.min(.05,CLK.getDelta());if(!ready){R3.render(scene,cam);return}cullTick();if(frame%10===0)tlTick();busTick(dt);planeTick(dt);
 for(const c of cars){const ca=Math.cos(c.a),sa=Math.sin(c.a);c.mesh.position.set(c.x,HT(c.x,c.y),c.y);c.mesh.rotation.order='YZX';c.mesh.rotation.y=-c.a;c.mesh.rotation.z=Math.atan2(HT(c.x+ca*7,c.y+sa*7)-HT(c.x-ca*7,c.y-sa*7),14);c.mesh.rotation.x=-Math.atan2(HT(c.x-sa*3.5,c.y+ca*3.5)-HT(c.x+sa*3.5,c.y-ca*3.5),7);if(c.mesh.userData.crank){c.ph=(c.ph||0)+c.v*.22;c.mesh.userData.crank.rotation.z=-c.ph}if(c.cop){const on=Math.floor(frame/8)%2;c.mesh.userData.l[0].material=on?mRed:mDark;c.mesh.userData.l[1].material=on?mDark:mBlue}}
 for(const p of peds)syncPerson(p,false,dt);for(const m of MEDS)syncPerson(m,false,dt);
 const walking=Math.hypot(...input())>.1;if(walking&&!P.car)P.ph=(P.ph||0)+.25;syncPerson(P,true,dt);
 for(let i=FX.length-1;i>=0;i--)if(--FX[i].t<=0){scene.remove(FX[i].o);FX.splice(i,1)}
 const t=P.car||P;if(P.car)yaw+=ad(P.car.v<-.1?P.car.a:P.car.a,yaw)*.07;
 const dist=P.car?(P.car.bike?28:44):24,hgt=P.car?(P.car.bike?12:17):10;let d=dist;
 for(let s=4;s<=dist;s+=2)if(cellAt(t.x-Math.cos(yaw)*s,t.y-Math.sin(yaw)*s)===0){d=Math.max(5,s-3);break}
 camD+=(d-camD)*.2;const sx=shake?(rnd()-.5)*shake*.3:0;if(shake)shake--;
 {const qx=t.x-Math.cos(yaw)*camD,qz=t.y-Math.sin(yaw)*camD;cam.position.set(qx+sx,Math.max(HT(t.x,t.y)+4+(hgt-4)*camD/dist,HT(qx,qz)+3),qz)}
 cam.lookAt(t.x+Math.cos(yaw)*14,(HT(t.x,t.y)+HT(t.x+Math.cos(yaw)*30,t.y+Math.sin(yaw)*30))/2+(P.car?4:5),t.y+Math.sin(yaw)*14);
 if(P.inside)stCam();
 if(ROUTE[ri]){arrEl.style.transform='rotate('+ad(Math.atan2(ROUTE[ri].y-t.y,ROUTE[ri].x-t.x),yaw)+'rad)';if(marker)marker.rotation.y+=.01}
 /* si el móvil va lento con las sombras, se quitan solas */
 if(sun.castShadow&&!P.inside){PF.n++;if(PF.n>0)PF.t+=dt;if(PF.n===240){if(PF.t/PF.n>1/24){sun.castShadow=false;toast('Sombras desactivadas para ir más fluido')}}}
 {const t=P.car||P,sx2=Math.round(t.x/4)*4,sy2=Math.round(t.y/4)*4;sun.target.position.set(sx2,HT(sx2,sy2),sy2);sun.position.copy(sun.target.position).addScaledVector(SUNDIR,450)}
 if(window.G3D&&G3D.update)G3D.update(cam,(P.car||P).x,(P.car||P).y,HT,P.inside);
 R3.render(scene,cam)}
function loop(){if(ready&&!mapOpen)update();if(mapOpen)drawFull();else{render();if(ready&&frame%2===0)drawMini()}requestAnimationFrame(loop)}

/* ---------- arranque ---------- */
function setup(data,saved){D=data;WX=D.W;WY=D.H;X0=D.X0||0;Y0=D.Y0||0;
 /* edificios del Catastro que no están en OpenStreetMap: se añaden también */
 if(D.cat){const G=new Map(),kk=(x,y)=>Math.floor(x/150)+'|'+Math.floor(y/150);for(const p of D.polys){if(p.k!=='b')continue;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let i=0;i<p.p.length;i+=2){x0=Math.min(x0,p.p[i]);x1=Math.max(x1,p.p[i]);y0=Math.min(y0,p.p[i+1]);y1=Math.max(y1,p.p[i+1])}for(let gx=Math.floor(x0/150);gx<=Math.floor(x1/150);gx++)for(let gy=Math.floor(y0/150);gy<=Math.floor(y1/150);gy++){const k=gx+'|'+gy;if(!G.has(k))G.set(k,[]);G.get(k).push(p)}}
  /* puntos de calles y caminos: un edificio del Catastro que los pise no se añade (pasos, soportales, calles cubiertas) */
  const RG=new Map(),rp=(x,y)=>{const k=Math.floor(x/60)+'|'+Math.floor(y/60);if(!RG.has(k))RG.set(k,[]);RG.get(k).push([x,y])};
  const sampleLine=(pts)=>{for(let i=0;i<pts.length-2;i+=2){const ax=pts[i],ay=pts[i+1],bx=pts[i+2],by=pts[i+3],L=Math.hypot(bx-ax,by-ay),n=Math.max(1,Math.ceil(L/5));for(let k=0;k<=n;k++)rp(ax+(bx-ax)*k/n,ay+(by-ay)*k/n)}};
  for(const r of D.roads){const P=[];for(const i of r.i)P.push(D.nodes[2*i],D.nodes[2*i+1]);sampleLine(P)}for(const p of D.paths)if(p.t==='pe'&&p.n)sampleLine(p.p);
  let add=0,skip=0;for(const c of D.cat){if(!(c.f>0)||c.p.length<8)continue;let cx=0,cy=0;const n=c.p.length/2;for(let i=0;i<c.p.length;i+=2){cx+=c.p[i];cy+=c.p[i+1]}cx/=n;cy/=n;if(cx<X0||cy<Y0||cx>X0+WX||cy>Y0+WY)continue;if(!(G.get(kk(cx,cy))||[]).some(p=>inPoly(cx,cy,p.p))){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let i=0;i<c.p.length;i+=2){x0=Math.min(x0,c.p[i]);x1=Math.max(x1,c.p[i]);y0=Math.min(y0,c.p[i+1]);y1=Math.max(y1,c.p[i+1])}let hit=false;for(let gx=Math.floor(x0/60);gx<=Math.floor(x1/60)&&!hit;gx++)for(let gy=Math.floor(y0/60);gy<=Math.floor(y1/60)&&!hit;gy++)for(const q of RG.get(gx+'|'+gy)||[])if(inPoly(q[0],q[1],c.p)){hit=true;break}if(hit){skip++;continue}D.polys.push({k:'b',p:c.p});add++}}console.log('Catastro añadidos',add,'descartados por pisar calles',skip)}NX=i=>D.nodes[2*i];NY=i=>D.nodes[2*i+1];if(D.ele){const e=D.ele,vv=e.v.map(x=>x*(e.u||1));EL={GX:e.GX,GY:e.GY,v:vv,b:Math.min(...vv),s:D.S||3.5}}
 buildMask();buildGround();gTex=new THREE.CanvasTexture(gc);gTex.anisotropy=R3.capabilities.getMaxAnisotropy();
 const tg=new THREE.PlaneGeometry(WX,WY,Math.ceil(WX/24),Math.ceil(WY/24));tg.rotateX(-Math.PI/2);tg.translate(X0+WX/2,0,Y0+WY/2);{const pa=tg.attributes.position;for(let i=0;i<pa.count;i++)pa.setY(i,HT(pa.getX(i),pa.getZ(i)))}tg.computeVertexNormals();
 const gmat=new THREE.MeshLambertMaterial({map:gTex});
 {/* textura de detalle en alta resolución sobre el suelo: césped con briznas y matas, y grano fino en adoquín y baldosa */
  const dc=document.createElement('canvas');dc.width=dc.height=512;const q=dc.getContext('2d');q.fillStyle='#808080';q.fillRect(0,0,512,512);
  for(let i=0;i<14000;i++){const x=Math.random()*512,y=Math.random()*512,l=3+Math.random()*7,v=90+Math.random()*90|0;q.strokeStyle=`rgb(${v},${v+14},${v-10})`;q.lineWidth=1+Math.random();q.beginPath();q.moveTo(x,y);q.lineTo(x+(Math.random()-.5)*4,y-l);q.stroke()}
  for(let i=0;i<60;i++){const x=Math.random()*512,y=Math.random()*512,r=6+Math.random()*16,v=Math.random()<.5?100:150;q.fillStyle=`rgba(${v},${v},${v-20},.35)`;q.beginPath();q.arc(x,y,r,0,7);q.fill()}
  const mc=document.createElement('canvas');mc.width=mc.height=128;const mq=mc.getContext('2d');mq.fillStyle='#808080';mq.fillRect(0,0,128,128);for(let i=0;i<220;i++){const v=95+Math.random()*70|0;mq.fillStyle=`rgba(${v},${v},${v},.45)`;mq.beginPath();mq.arc(Math.random()*128,Math.random()*128,4+Math.random()*14,0,7);mq.fill()}
  const det=new THREE.CanvasTexture(dc),mac=new THREE.CanvasTexture(mc);for(const t of [det,mac]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=R3.capabilities.getMaxAnisotropy()}
  /* asfalto y adoquín fotográficos (Poly Haven, CC0) mezclados según el color pintado en el plano */
  const mkT=k=>{if(!TEXIMG[k])return det;const t=new THREE.Texture(TEXIMG[k]);t.needsUpdate=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=R3.capabilities.getMaxAnisotropy();return t};const asT=mkT('asph'),pvT=mkT('pav'),lfT=mkT('leaf');
  ORTOTEX=new THREE.TextureLoader().load(ZF.orto,t=>{t.needsUpdate=true;ORTOCL.forEach(c=>c.needsUpdate=true)});ORTOTEX.wrapS=ORTOTEX.wrapT=THREE.RepeatWrapping;ORTOTEX.anisotropy=R3.capabilities.getMaxAnisotropy();
  gmat.onBeforeCompile=sh=>{sh.uniforms.orto={value:ORTOTEX};sh.uniforms.det={value:det};sh.uniforms.asph={value:asT};sh.uniforms.pav={value:pvT};sh.uniforms.leaf={value:lfT};sh.uniforms.repG={value:new THREE.Vector2(WX/10,WY/10)};sh.uniforms.repA={value:new THREE.Vector2(WX/16,WY/16)};sh.uniforms.repP={value:new THREE.Vector2(WX/6,WY/6)};sh.uniforms.mac={value:mac};sh.uniforms.rep={value:new THREE.Vector2(WX/14,WY/14)};sh.uniforms.rep2={value:new THREE.Vector2(WX/150,WY/150)};
   sh.fragmentShader='uniform sampler2D orto;uniform sampler2D det;uniform sampler2D mac;uniform sampler2D asph;uniform sampler2D pav;uniform sampler2D leaf;uniform vec2 repG;uniform vec2 rep;uniform vec2 rep2;uniform vec2 repA;uniform vec2 repP;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    {vec3 c0=diffuseColor.rgb;float gr=smoothstep(.03,.12,diffuseColor.g-max(diffuseColor.r,diffuseColor.b));vec3 d=texture2D(det,vMapUv*rep).rgb*2.;vec3 d2=texture2D(det,vMapUv*rep*.37).rgb*2.;float m=texture2D(mac,vMapUv*rep2).r*2.;
     float lg=dot(texture2D(leaf,vMapUv*repG).rgb,vec3(.3333))/.519;vec3 grass=diffuseColor.rgb*mix(1.,clamp(lg,.45,1.7),.9)*mix(vec3(1.),mix(d,d2,.5),.25)*mix(1.,m,.55);vec3 pave=diffuseColor.rgb*mix(1.,d.g,.18);diffuseColor.rgb=mix(pave,grass,gr);
     float mx=max(c0.r,max(c0.g,c0.b)),mn=min(c0.r,min(c0.g,c0.b));float isA=(1.-smoothstep(.04,.1,mx-mn))*(1.-smoothstep(.27,.34,mx));float isB=smoothstep(.12,.22,c0.r-c0.b)*(1.-gr);
     float la=dot(texture2D(asph,vMapUv*repA).rgb,vec3(.3333))/.351;float lp=dot(texture2D(pav,vMapUv*repP).rgb,vec3(.3333))/.29;
     diffuseColor.rgb*=mix(1.,clamp(la,.4,1.8),isA*.9)*mix(1.,clamp(lp,.3,1.9),isB*.85);
     /* suelo real: ortofoto verdadera urbana 2026 (Gobierno Vasco) con el grano fotográfico encima */
     float lc=max(dot(c0,vec3(.3333)),.02),fac=clamp(dot(diffuseColor.rgb,vec3(.3333))/lc,.55,1.6);vec3 ot=texture2D(orto,vMapUv).rgb;float nw=1.-step(.93,min(ot.r,min(ot.g,ot.b)));diffuseColor.rgb=mix(diffuseColor.rgb,ot*1.3*mix(1.,fac,.55),nw);}`)}}
 gTex.minFilter=THREE.LinearMipmapLinearFilter;const gm=new THREE.Mesh(tg,gmat);scene.add(gm);
 const og=new THREE.PlaneGeometry(9000,9000,180,180);og.rotateX(-Math.PI/2);og.translate(X0+WX/2,0,Y0+WY/2);{const pa=og.attributes.position;for(let i=0;i<pa.count;i++){const x=pa.getX(i),z=pa.getZ(i),inside=x>X0+60&&x<X0+WX-60&&z>Y0+60&&z<Y0+WY-60;pa.setY(i,inside?-60:HT(x,z)-1)}}og.computeVertexNormals();
 const out=new THREE.Mesh(og,L('#8f8a80'));scene.add(out);
 buildCity();try{streetKit()}catch(e){console.warn('streetKit',e)}try{bilbobus()}catch(e){console.warn('bilbobus',e)}try{raisedGardens()}catch(e){console.warn('jardines',e)}try{rotulos()}catch(e){console.warn('rotulos',e)}try{planes()}catch(e){console.warn('aviones',e)}try{parqueCasilda()}catch(e){console.warn('parque',e)}try{chunkAll()}catch(e){console.warn('chunk',e)}buildGraph();
 const dol=D.paths.find(p=>p.n.startsWith('Dolores Ibarruri'));let sx=X0+WX/2,sy=Y0+WY/2;if(dol){const m=Math.floor(dol.p.length/4)*2;sx=dol.p[m];sy=dol.p[m+1]}
 const al=(D.pois||[]).find(p=>/^la alh[oó]ndiga$/i.test(p.n)),door=alhondiga(al?al.x:sx,al?al.y:sy);if(al&&door){sx=door[0];sy=door[1]}
 for(let r=4;r<300&&!walkable(cellAt(sx,sy));r+=4)sx+=r%8?r:-r;
 START.x=P.x=sx;START.y=P.y=sy;P.mesh=pedMesh('#ffd400',true);
 if(TREES){const Z=new THREE.Matrix4().makeScale(0,0,0);for(const c of TREES.chunks){c.ids.forEach((ti,i)=>{const t=TREES.tp[ti];if(Math.hypot(t[0]-sx,t[1]-sy)<34){c.tr.setMatrixAt(i,Z);c.cr.setMatrixAt(i,Z)}});c.tr.instanceMatrix.needsUpdate=c.cr.instanceMatrix.needsUpdate=true}}
 let be=null,bd=1e9,bt=0;for(const e of edges){const dx=sx-NX(e.a),dy=sy-NY(e.a),t=Math.max(0,Math.min(e.L,dx*e.ux+dy*e.uy)),d=Math.hypot(dx-e.ux*t,dy-e.uy*t);if(d<bd&&e.L>30){bd=d;be=e;bt=Math.max(10,Math.min(e.L-10,t))}}
 if(be){const off=be.r.w/2-5,x=NX(be.a)+be.ux*bt-be.uy*off,y=NY(be.a)+be.uy*bt+be.ux*off;mkCar(x,y,Math.atan2(be.uy,be.ux),'#d62828',false);P.a=Math.atan2(y-sy,x-sx)}
 buildRoute();if(ROUTE.length)P.a=Math.atan2(ROUTE[0].y-P.y,ROUTE[0].x-P.x);yaw=P.a;
 if(saved&&typeof saved.x==='number'&&typeof saved.y==='number'&&walkable(cellAt(saved.x,saved.y))){P.x=saved.x;P.y=saved.y}
 if(saved&&typeof saved.stars==='number')stars=Math.max(0,Math.min(5,saved.stars|0));
 for(let i=0;i<45;i++){const c=mkCar(0,0,0,carCols[i%carCols.length],true);if(!placeNpc(c)){scene.remove(c.mesh);cars.pop()}}
 {const bcol=['#e63946','#1d6fd6','#2a9d8f','#f4a261','#111','#9b5de5'];const ok=(x,y)=>walkable(cellAt(x,y))&&walkable(cellAt(x+4,y))&&walkable(cellAt(x-4,y))&&walkable(cellAt(x,y+4))&&walkable(cellAt(x,y-4))&&!cars.some(c=>Math.hypot(c.x-x,c.y-y)<12);
  for(let a=0;a<6.28;a+=.35){const x=P.x+Math.cos(a)*11,y=P.y+Math.sin(a)*11;if(ok(x,y)){mkBike(x,y,P.a,'#e63946');break}}
  const spots=[];for(const p of D.paths)if(p.t==='cy'||p.t==='pe')for(let i=0;i<p.p.length-2;i+=2)spots.push([p.p[i],p.p[i+1],Math.atan2(p.p[i+3]-p.p[i+1],p.p[i+2]-p.p[i])]);
  let nb=0;for(let k=0;k<200&&nb<11&&spots.length;k++){const s=spots[Math.floor(rnd()*spots.length)],x=s[0]+Math.cos(s[2]+1.57)*6,y=s[1]+Math.sin(s[2]+1.57)*6;if(ok(x,y)){mkBike(x,y,s[2],bcol[nb%bcol.length]);nb++}}}
 setWeapon(0);
 let tries=0;while(peds.length<32&&tries++<5000){const x=X0+rnd()*WX,y=Y0+rnd()*WY;if(walkable(cellAt(x,y))&&Math.hypot(x-P.x,y-P.y)>20)mkPed(x,y)}
 buildMap();drawStars();try{busStops()}catch(e){console.warn('busStops',e)}try{rotonda()}catch(e){console.warn('rotonda',e)}try{pergola()}catch(e){console.warn('pergola',e)}try{stInit()}catch(e){console.warn('stInit',e)}try{shadowize()}catch(e){console.warn('shadows',e)}try{g3dStart()}catch(e){console.warn('g3d',e)}ready=true;
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{buildGround();buildMap()})}
/* edificios reales de Google: al cargar el primer trozo bajo el jugador se esconde la ciudad dibujada (calles, mapa y colisiones siguen igual) */
let G3=false,CITY=[];
function g3dStart(){if(!window.G3D||!G3D.start)return;const keep=new Set([P.mesh,marker,sun.target,...cars.map(c=>c.mesh),...peds.map(p=>p.mesh),...MEDS.map(m=>m.mesh)]);
 CITY=scene.children.filter(o=>!o.isLight&&!keep.has(o));const rx=X0+WX/2,rz=Y0+WY/2,ry=HT(rx,rz);
 G3D.start({scene,cam,R3,ref:[rx,rz],refY:ry,refEle:ry/(D.S||3.5)+(EL?EL.b:0),
  onReady:()=>{G3=true;for(const o of CITY)o.visible=false;scene.fog.near=420;scene.fog.far=1800;toast('Edificios reales de Google')},
  onFail:()=>console.warn('Google 3D: no se pudo cargar')})}
/* LiDAR 2017 (Gobierno Vasco): altura sobre el suelo a 1 m, en cm (R byte alto, G bajo; B = edificio) */
function loadLidar(){return Promise.all([fetch(ZF.lid+'.json').then(r=>r.ok?r.json():null),fetch(ZF.lid+'.png').then(r=>r.ok?r.blob():null)]).then(([m,b])=>{if(!m||!b)return null;return createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'}).then(im=>{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const q=c.getContext('2d',{willReadFrequently:true});q.drawImage(im,0,0);const d=q.getImageData(0,0,im.width,im.height).data,n=im.width*im.height,a=new Float32Array(n),bb=new Uint8Array(n);for(let i=0;i<n;i++){a[i]=(d[4*i]*256+d[4*i+1])/100;bb[i]=d[4*i+2]>127?1:0}return {GX:im.width,GY:im.height,cell:m.cell,a,b:bb}})}).catch(()=>null)}
function start(saved){loop();try{document.getElementById('street').textContent=BARRIO;hintEl.textContent='Cargando '+BARRIO+' en 3D…';document.querySelector('.fmtitle').textContent='Mapa de '+BARRIO;const zb=document.getElementById('zona');if(zb)zb.hidden=true;}catch(e){}Promise.all([fetch(ZF.map).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}),loadModels(),loadTextures(),fetch(ZF.cat).then(r=>r.ok?r.json():null).catch(()=>null),loadLidar(),fetch(ZF.arb).then(r=>r.ok?r.json():null).catch(()=>null),fetch('data/bilbobus.json').then(r=>r.ok?r.json():null).catch(()=>null),fetch('data/bilbao_fachadas.json').then(r=>r.ok?r.json():null).catch(()=>null)]).then(([d,,,cat,li,arb,bus,fc])=>{if(fc&&ZONE==='bilbao')d.fcol=fc.b;if(cat)d.cat=cat.b;d.lid=li;if(arb)d.arb=arb.t;if(bus&&ZONE==='bilbao')d.bus=bus.lines;setup(d,saved)}).catch(()=>{hintEl.textContent='No se ha podido cargar el mapa. Vuelve a abrir la página.'})}
window.claude?.hot?.snapshot?.(()=>({x:(P.car||P).x,y:(P.car||P).y,stars}));
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{});
}
}

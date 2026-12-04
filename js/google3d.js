/* Ametzola en 3D real: Google Photorealistic 3D Tiles colocados sobre el mapa del juego.
   La clave está restringida a https://basarrate4-rgb.github.io/* y solo a Map Tiles API. */
import * as THREE from 'three';
import {TilesRenderer,WGS84_ELLIPSOID} from '3d-tiles-renderer';
import {GoogleCloudAuthPlugin} from '3d-tiles-renderer/core/plugins';

const KEY='AIzaSyCQX9VAz-Cqzm1FIhyt7UMaqvS38YpQqw4';
/* georreferencia del mapa del juego (3,5 unidades por metro): x hacia el este, y (z en 3D) hacia el sur */
export const GEO={lon0:-2.9463081,lat0:43.257836,kx:283797,ky:386890,geoid:52};
export const toLatLon=(x,y)=>[GEO.lat0-y/GEO.ky,GEO.lon0+x/GEO.kx];

let tiles=null,grp=null,base=new THREE.Matrix4(),offY=0,ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0),fr=0,ok=false,failed=false,onOk=null,attrEl=null;

export function start({scene,cam,R3,ref,refY,refEle,onReady,onFail}){
 onOk=onReady;
 try{
  tiles=new TilesRenderer();
  tiles.registerPlugin(new GoogleCloudAuthPlugin({apiToken:KEY,autoRefreshToken:true}));
  tiles.errorTarget=matchMedia('(pointer:coarse)').matches?16:10;
  tiles.setCamera(cam);tiles.setResolutionFromRenderer(cam,R3);
  /* texturas de Google tal cual (el juego trabaja sin gestión de color, como en r128) */
  tiles.addEventListener('load-model',({scene:s})=>{s.traverse(o=>{if(o.material){for(const m of [].concat(o.material)){if(m.map){m.map.colorSpace=THREE.NoColorSpace;m.map.needsUpdate=true}m.fog=true;m.needsUpdate=true}o.receiveShadow=false;o.castShadow=false}})});
  tiles.addEventListener('load-error',e=>{if(!ok){failed=true;onFail&&onFail(e)}});
  /* marco este-norte-arriba en el punto de referencia → ejes del juego (x este, y arriba, z sur) a 3,5 unidades por metro */
  const [la,lo]=toLatLon(ref[0],ref[1]),F=new THREE.Matrix4();
  WGS84_ELLIPSOID.getEastNorthUpFrame(la*Math.PI/180,lo*Math.PI/180,refEle+GEO.geoid,F);
  const A=new THREE.Matrix4().set(1,0,0,0, 0,0,1,0, 0,-1,0,0, 0,0,0,1);
  base=new THREE.Matrix4().makeTranslation(ref[0],refY,ref[1]).multiply(new THREE.Matrix4().makeScale(3.5,3.5,3.5)).multiply(A).multiply(F.clone().invert());
  grp=tiles.group;grp.matrixAutoUpdate=false;grp.matrix.copy(base);grp.updateMatrixWorld(true);scene.add(grp);
  attrEl=document.createElement('div');attrEl.style.cssText='position:fixed;left:max(10px,env(safe-area-inset-left,0px));bottom:calc(env(safe-area-inset-bottom,0px) + 6px);font:600 11px/1.3 Inter,system-ui,sans-serif;color:#fff;text-shadow:0 1px 2px #000;pointer-events:none;max-width:52vw;z-index:4';
  attrEl.innerHTML='<b style="font:700 14px Arial,sans-serif;letter-spacing:-.02em">Google</b> <span></span>';document.body.appendChild(attrEl);
 }catch(e){failed=true;onFail&&onFail(e)}
}
/* cada fotograma: carga los trozos que ve la cámara y ajusta la altura del escaneo al suelo del juego bajo el jugador */
export function update(cam,px,pz,HT,inside){
 if(!tiles||failed)return;grp.visible=!inside;if(inside)return;
 cam.updateMatrixWorld();tiles.update();fr++;
 if(fr%12===0){ray.set(new THREE.Vector3(px,HT(px,pz)+400,pz),down);ray.far=900;const h=ray.intersectObject(grp,true);
  if(h.length){const want=HT(px,pz)-(h[0].point.y-offY);offY+=(want-offY)*(ok?.25:1);grp.matrix.copy(base);grp.matrix.elements[13]+=offY;grp.updateMatrixWorld(true);if(!ok){ok=true;onOk&&onOk()}}}
 if(fr%60===0&&attrEl){const a=tiles.getAttributions([]).filter(x=>x.type==='string').map(x=>x.value).join(' ');attrEl.lastChild.textContent=a}
}
export const ready=()=>ok;
export const setVisible=v=>{if(grp)grp.visible=v};

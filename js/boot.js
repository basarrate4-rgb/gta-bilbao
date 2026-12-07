/* arranque: three.js r170 (módulos) con el mismo aspecto que tenía la versión r128, y luego el juego */
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
T.ColorManagement.enabled=false;
window.THREE=Object.assign({},T,{GLTFLoader,SkeletonUtils});
/* edificios reales de Google (Photorealistic 3D Tiles); si falla, el juego sigue con la ciudad dibujada */
(!/google/.test(location.search)?Promise.reject('desactivado: Google no sirve 3D Tiles a cuentas del EEE desde jul-2025'):import('./google3d.js')).then(m=>{window.G3D=m}).catch(e=>console.warn('Google 3D no disponible',e)).finally(()=>{
 const s=document.createElement('script');s.src='js/game.js';document.body.appendChild(s)});

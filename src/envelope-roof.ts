import * as T from 'three'
import colour from '../assets/envelope-roof-color.png'
import normals from '../assets/envelope-roof-normal.png'
import orm from '../assets/envelope-roof-orm.png'
let texture:T.Texture[]|undefined
export async function loadRoofChannels(loader:T.TextureLoader) {
  const values=await Promise.all([colour,normals,orm].map(s=>loader.loadAsync(s)))
  for(let i=0;i<values.length;i++){
    const t=values[i];t.colorSpace=i===0?T.SRGBColorSpace:T.NoColorSpace
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.needsUpdate=true
  }
  texture=values
}
export function glazedRoof(m:T.MeshStandardMaterial){
  if(!texture)return false
  m.map=texture[0];m.normalMap=texture[1];m.normalScale.set(.75,.75);m.roughnessMap=texture[2]
  m.bumpMap=null;m.roughness=1;m.metalness=.07;m.needsUpdate=true;return true
}

import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import environment from '../assets/autumn_forest_04.hdr'
import dirt from '../assets/stony_dirt_path-Diffuse.webp'
import dirtN from '../assets/stony_dirt_path-nor_gl.webp'
import mud from '../assets/brown_mud_leaves_01-Diffuse.webp'
import mudN from '../assets/brown_mud_leaves_01-nor_gl.webp'
import asphalt from '../assets/asphalt_02-Diffuse.webp'
import asphaltN from '../assets/asphalt_02-nor_gl.webp'
import earth from '../assets/forest_ground_04-Diffuse.webp'
import earthN from '../assets/forest_ground_04-nor_gl.webp'
import trunk from '../assets/oak.webp'
import birch from '../assets/birch.webp'
import aspen from '../assets/aspen-leaf.webp'
import oak from '../assets/oak-leaf.webp'
import pine from '../assets/pine-leaf.webp'
export async function assets(){
  const loader=new T.TextureLoader(),out={}
  for(const [k,url] of Object.entries({dirt,dirtN,mud,mudN,asphalt,asphaltN,earth,earthN,trunk,birch,aspen,oak,pine})){
    out[k]=await loader.loadAsync(url)
    if(!k.endsWith('N'))out[k].colorSpace=T.SRGBColorSpace
    out[k].wrapS=out[k].wrapT=T.RepeatWrapping
    out[k].anisotropy=8
  }
  out.env=await new HDRLoader().loadAsync(environment)
  out.env.mapping=T.EquirectangularReflectionMapping
  return out
}

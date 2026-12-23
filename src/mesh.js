import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export const V=(...a)=>new T.Vector3(...a), pi=Math.PI
export const mat=(color,roughness=.7,metalness=0,params={})=>new T.MeshStandardMaterial({color,roughness,metalness,...params})
export const flat=(color,params={})=>new T.MeshBasicMaterial({color,...params})
export function put(parent,obj,x=0,y=0,z=0){parent.add(obj);obj.position.set(x,y,z);return obj}
export function group(parent,...at){return put(parent,new T.Group(),...at)}
export function mesh(parent,g,m,...at){
  const obj=put(parent,new T.Mesh(g,m),...at)
  obj.castShadow=!m.transparent;obj.receiveShadow=true;return obj
}
export function box(p,m,x,y,z,w,h,d,r=0){
  return mesh(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z)
}
export function ellipse(p,m,x,y,z,a,b,c){
  const e=mesh(p,new T.SphereGeometry(1,20,14),m,x,y,z);e.scale.set(a,b,c);return e
}
export function disk(p,m,x,y,z,r,d,axis='z',segments=32,r2=r){
  const a=mesh(p,new T.CylinderGeometry(r,r2,d,segments),m,x,y,z)
  if(axis==='z')a.rotation.x=pi/2
  if(axis==='x')a.rotation.z=-pi/2
  return a
}
export function ring(p,m,x,y,z,r,thick,axis='z'){
  const a=mesh(p,new T.TorusGeometry(r,thick,10,64),m,x,y,z)
  if(axis==='x')a.rotation.y=pi/2
  return a
}
export function rod(p,m,a,b,r,r2=r,segments=8){
  const d=b.clone().sub(a)
  const o=mesh(p,new T.CylinderGeometry(r2,r,d.length(),segments),m,...a.clone().lerp(b,.5).toArray())
  o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o
}
export function pipe(p,m,points,r,n=22){
  return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>V(...a))),n,r,7),m)
}
export function canvas(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
export function decal(p,m,x,y,z,w,h){
  const a=mesh(p,new T.PlaneGeometry(w,h),m,x,y,z);a.castShadow=false;return a
}
export function surface(p,m,pts,uv=[0,0,1,0,1,1,0,1]){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex([0,1,2,2,3,0]);g.computeVertexNormals();return mesh(p,g,m)
}
// Merge static geometry sharing a material, retaining independent animated subassemblies.
export function bake(root){
  root.updateMatrixWorld(true)
  const inv=root.matrixWorld.clone().invert(),batches=new Map()
  root.traverse(o=>{
    if(!o.isMesh)return
    if(!batches.has(o.material))batches.set(o.material,[])
    const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
    batches.get(o.material).push(geo.applyMatrix4(inv.clone().multiply(o.matrixWorld)))
  })
  root.clear()
  for(const [m,gs] of batches){
    mesh(root,mergeGeometries(gs),m)
    for(const g of gs)g.dispose()
  }
  return root
}
export function setInstances(parent,g,m,transforms,shadows=true){
  if(!transforms.length)return
  const o=new T.InstancedMesh(g,m,transforms.length)
  transforms.forEach(([matrix,col],i)=>{o.setMatrixAt(i,matrix);if(col)o.setColorAt(i,col)})
  o.castShadow=shadows;o.receiveShadow=true
  parent.add(o);return o
}
export function transform(x,y,z,yaw,s,h=s,w=s,a=0,b=0){
  return new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(a,yaw,b,'YXZ')),V(s,h,w))
}

import * as T from 'three'
import {V,pi,group,mat,flat,box,mesh,rod,bake,transform,setInstances,canvas,decal} from './mesh.js'
import {random,clamp,center,heading,ground,roadType,noise,FINISH} from './route.js'
const span=48
function wood(rand,kind,bark,leaf){
  const tree=new T.Group(),pine=kind===2
  const crown=new T.Group()
  const H=pine?15:kind?12:14
  const point=(h,r,a)=>V(r*Math.sin(a),h,r*Math.cos(a))
  const plane=new T.PlaneGeometry(1,1)
  plane.translate(0,.42,0)
  function tuft(origin,dir,size){
    const patch=mesh(crown,plane,leaf,...origin.toArray())
    patch.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize())
    patch.rotateY(rand()*6.28);patch.scale.set(size*(.62+rand()*.45),size,1)
  }
  let base=V(0,-.6,0)
  const levels=pine?20:11
  for(let i=0;i<levels;i++){
    const t=(i+1)/levels
    const end=point(H*t,rand()*.43*t,i*.48)
    rod(tree,bark,base,end,(1-t+1/levels)*.225,(1.02-t)*.225,7)
    base=end
    if(t<(pine?.18:.32))continue
    for(let b=0;b<(pine?5:3);b++){
      let a=i*2.39+b*2*pi/(pine?5:3)+rand()*.45
      const length=(pine?3.2:kind?5:3.7)*Math.pow(1.09-t,.55)*(.67+rand()*.55)
      const reach=point(pine?-.45:1+rand()*1.7,length,a)
      const elbow=end.clone().addScaledVector(reach,.48)
      elbow.y-=.24
      const tip=end.clone().add(reach)
      rod(tree,bark,end,elbow,pine?.04:.066,.032,5)
      rod(tree,bark,elbow,tip,.032,.006,4)
      for(let j=0;j<(pine?3:5);j++){
        const fork=elbow.clone().lerp(tip,rand())
        const dir=point(pine?rand()*.8:.45+rand(),.55+rand()*.64,a+(rand()-.5)*2.8)
        if(!pine)rod(tree,bark,fork,fork.clone().addScaledVector(dir,.58),.02,.005,3)
        tuft(fork,dir.clone(),pine?1.55:2.1)
        tuft(fork,dir.add(V(rand()-.5,.2,rand()-.5)),pine?1.36:1.75)
      }
    }
  }
  tree.add(crown)
  return bake(tree)
}
function terrainTile(index,lo,hi,steps,m){
  const pts=[],uv=[],colors=[],ix=[],start=index*span
  for(let i=0;i<=span*2;i++){
    const s=start+i*.5
    for(let j=0;j<=steps;j++){
      const x=lo+(hi-lo)*j/steps
      const width=x+clamp((Math.abs(x)-3.4)*1.5)*.24*Math.sin(s*.82)
      pts.push(center(s)+width,ground(s,width),-i*.5)
      uv.push(x/4,s/4)
      const rut=Math.exp(-((Math.abs(Math.abs(x)-1.95)-.79)**2)/.08)
      const k=(.54+noise(s/5,675)*.38+.14*Math.sin(x*3+s*.67))*(1-rut*.52)
      colors.push(k,k,k)
      if(i&&j){const n=i*(steps+1)+j;ix.push(n-steps-2,n-steps-1,n,n-steps-2,n,n-1)}
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(ix);geo.computeVertexNormals();geo.userData.owned=true
  return new T.Mesh(geo,m)
}
export class Forest{
  constructor(scene,tex){
    this.root=group(scene);this.tiles=new Map();this.wind={value:0}
    const bark=mat(0x958880,.94,0,{map:tex.trunk}),birch=mat(0xdacdc0,.88,0,{map:tex.birch})
    this.types=[tex.aspen,tex.oak,tex.pine].map((map,i)=>{
      const m=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.47})
      m.onBeforeCompile=shader=>{
        shader.uniforms.windTime=this.wind
        shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n transformed.x+=.105*uv.y*sin(position.y*2.1+windTime*2.+position.x*.8);')
      }
      return wood(random(432+i*899),i,i?bark:birch,m)
    })
    this.sprig=new T.PlaneGeometry(.76,.94)
    this.sprig.translate(0,.35,0)
    this.bush=new T.MeshLambertMaterial({map:tex.aspen,alphaTest:.43,side:T.DoubleSide})
    this.mats=['dirt','asphalt','mud','earth'].map((key,i)=>mat(i===3?0x989880:0xc2bcb6,i===3?.96:.44,.035,{
      map:tex[key],normalMap:tex[key+'N'],normalScale:new T.Vector2(.56,.56),vertexColors:true
    }))
    this.puddle=mat(0x525558,.036,.69,{envMapIntensity:1.3,side:T.DoubleSide})
    this.pebble=mat(0xc9bab0)
    this.grass=new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide})
    this.blade=new T.BufferGeometry()
    this.blade.setAttribute('position',new T.Float32BufferAttribute([-.07,0,0,.07,0,0,.14,1,.05,0,0,-.05,0,0,.05,.1,.76,-.22],3))
    this.blade.computeVertexNormals()
    this.stone=new T.DodecahedronGeometry(1,0)
    this.leaf=new T.CircleGeometry(1,5);this.leaf.rotateX(-pi/2)
    this.post=new T.BoxGeometry(1,1,1)
    this.pool=new T.CircleGeometry(1,24);this.pool.rotateX(-pi/2)
    this.wood=mat(0x70553e);this.paint=mat(0xd8d4c7);this.red=mat(0xe35118,.48,.1,{emissive:0x9f2400})
    this.sign=flat(0xffffff,{map:canvas(256,256,c=>{
      c.fillStyle='#efe4c5';c.fillRect(0,0,256,256);c.fillStyle='#b42616'
      c.beginPath();c.moveTo(33,14);c.lineTo(133,14);c.lineTo(220,128);c.lineTo(133,242);c.lineTo(33,242);c.lineTo(122,128);c.fill()
    }),side:T.DoubleSide})
    this.gate=group(scene)
    for(const d of [-1,1])box(this.gate,this.red,d*4.4,2,0,.19,4.7,.19)
    const flag=canvas(1024,128,c=>{
      for(let i=0;i<32;i++)for(let j=0;j<4;j++){c.fillStyle=(i+j)%2?'#141418':'#f4f3de';c.fillRect(i*32,j*32,32,32)}
      c.fillStyle='#11151c';c.fillRect(230,0,564,128);c.fillStyle='#fff';c.font='bold 80px sans-serif';c.textAlign='center';c.fillText('Ф И Н И Ш',512,94)
    })
    decal(this.gate,flat(0xffffff,{map:flag,side:T.DoubleSide}),0,4,0,9,1.12)
  }
  make(idx,quality){
    const g=group(this.root),r=random(idx*71671+98542),start=idx*span
    const at=(s,x,y,angle,w,h=w,d=w,a=0,b=0)=>transform(center(s)+x,ground(s,x)+y,start-s,angle,w,h,d,a,b)
    for(const [a,b,n,k] of [[-36,-4.05,46,3],[-4.05,4.05,52,roadType(start+24)],[4.05,36,46,3]]){
      const o=terrainTile(idx,a,b,n,this.mats[k]);o.receiveShadow=true;g.add(o)
    }
    const trees=[[],[],[]],shrubs=[],grass=[],leaves=[],rocks=[],puddles=[],posts=[],tops=[],fence=[],signs=[]
    for(let i=0;i<Math.floor(43*quality);i++){
      const x=(6.35+Math.pow(r(),1.8)*19)*(i%2?1:-1),s=start+r()*span
      const species=Math.floor(r()*3)
      const shade=new T.Color([[0xeaa669,0xd78d41,0xffdb94],[0xc88641,0xb86a31,0xbdb559],[0x69806b,0x697956,0x516552]][species][Math.floor(r()*3)])
      trees[species].push([at(s,x,-.1,r()*6,.66+r()*.72),shade])
    }
    for(let i=0;i<3;i++){
      const tree=this.types[i]
      for(const child of tree.children){
        const arr=child.material.alphaTest?trees[i]:trees[i].map(([m])=>[m])
        setInstances(g,child.geometry,child.material,arr)
      }
    }
    for(let i=0;i<Math.floor(440*quality);i++){
      const x=(4.12+r()**2*9)*(r()<.5?-1:1),s=start+r()*span
      const col=new T.Color().setHSL(.073+.18*r(),.35+r()*.23,.18+r()*.23)
      for(let j=0;j<7;j++){
        const size=.16+r()*.48
        grass.push([at(s+r()*.35,x+r()*.28,-.04,r()*6,size,size*(j===0?2:1),size,.3*r(),.74*r()-.37),col])
      }
      if(i%4===0){
        const scale=.045+r()**2*.38
        rocks.push([at(s,x,.005,r()*6,scale,scale*.54,scale*.74),new T.Color(0x656355)])
      }
    }
    for(let i=0;i<95*quality;i++){
      const x=(4.72+r()**1.3*12)*(i%2?1:-1),s=start+r()*span
      const scale=.62+r()*1.28
      for(let j=0;j<12;j++){
        const d=scale*(.48+r()*.62)
        shrubs.push([at(s+r()*.56,x+r()*.42,-.07,r()*6,d,d,d,r()*1.13),new T.Color().setHSL(.073+r()*.174,.45,.32+r()*.32)])
      }
    }
    setInstances(g,this.sprig,this.bush,shrubs,false)
    for(let i=0;i<1200*quality;i++){
      const x=(.2+4.4*Math.sqrt(r()))*(r()<.5?-1:1),s=start+r()*span
      leaves.push([at(s,x,.022,r()*6,.026+r()*.05,1,.071,.15*r()),new T.Color().setHSL(.028+r()*.1,.6,.18+r()*.39)])
    }
    for(let n=Math.ceil((start-12)/29);n*29+12<start+span;n++){
      const s=n*29+12,x=2.6*Math.sin(n*8+2)
      const angle=Math.atan((ground(s+1,x)-ground(s-1,x))*.5)
      for(let j=-3;j<=3;j++){
        const ss=s+j*.66
        puddles.push([at(ss,x+.08*Math.sin(j),.014,-heading(ss),(.8+r()*.45)*Math.sqrt(1-j*j/13),1,1.12,angle)])
      }
    }
    for(const d of [-1,1]){
      for(let i=0;i<3;i++){
        const s=start+i*16+6
        posts.push([at(s,4.48*d,.37,-heading(s),.1,.85,.1)])
        tops.push([at(s,4.48*d,.64,-heading(s),.107,.145,.107)])
        if((idx+1)%4===0&&d===1)signs.push([at(s,4.48*d,1.1,-heading(s)-.23,.7,.7,.05)])
      }
      if((idx+2*d)%5===0){
        for(let i=0;i<16;i++){
          const s=start+i*3
          fence.push([at(s,5*d,.41,0,.14,1.2,.14)])
          for(const y of [.36,.81])fence.push([at(s+1.5,5*d,y,-heading(s+1.5),.09,.12,3.2/Math.cos(heading(s+1.5)),Math.atan((ground(s+3,5*d)-ground(s,5*d))/3))])
        }
      }
    }
    for(const [shape,m,arr,cast] of [[this.blade,this.grass,grass,false],[this.leaf,this.grass,leaves,false],[this.stone,this.pebble,rocks,true],
      [this.pool,this.puddle,puddles,false],[this.post,this.paint,posts,true],[this.post,this.red,tops,true],[this.post,this.wood,fence,true],[this.post,this.sign,signs,true]])setInstances(g,shape,m,arr,cast)
    if(idx%9===5){
      const s=start+20,x=-12,hut=group(g,center(s)+x,ground(s,x),-20)
      hut.rotation.y=1.1
      box(hut,this.wood,0,1,0,5,3.9,5)
      for(let a of [-1,1]){
        box(hut,this.pebble,a*1.5,3.47,0,3.55,.18,6).rotation.z=-a*.45
        box(hut,this.trunkMat??=mat(0x16140f),a*1.38,1.63,2.52,1,1,.06)
      }
      box(hut,this.trunkMat,0,1,2.54,1,2,.07)
      hut.traverse(o=>{if(o.geometry)o.geometry.userData.owned=true})
    }
    this.tiles.set(idx,g)
  }
  clear(idx){
    const g=this.tiles.get(idx)
    g.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry?.userData.owned)o.geometry.dispose()})
    this.root.remove(g);this.tiles.delete(idx)
  }
  update(s,origin,p,t,sprint){
    const current=Math.floor(s/span), q=p.forest/100
    const limit=Math.ceil(p.view/span)
    if(q!==this.q){for(const i of this.tiles.keys())this.clear(i);this.q=q}
    for(const i of this.tiles.keys())if(i<current-2||i>current+limit)this.clear(i)
    for(let i=current-2;i<=current+limit;i++){
      if(!this.tiles.has(i))this.make(i,q)
      this.tiles.get(i).position.z=origin-i*span
    }
    this.wind.value=t
    this.gate.visible=sprint&&Math.abs(s-FINISH)<p.view
    this.gate.position.set(center(FINISH),ground(FINISH,0),origin-FINISH)
    this.gate.rotation.y=-heading(FINISH)
  }
}

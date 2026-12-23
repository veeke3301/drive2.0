import * as T from 'three'
import {V,pi,group,mat,flat,box,mesh,disk,ring,rod,pipe,bake,canvas,decal,surface,ellipse,put} from './mesh.js'
export const dark=mat(0x161719,.68),rubber=mat(0x101010,.86),trim=mat(0x252731,.54,.12),chrome=mat(0xbbbdc4,.22,.93)
export const leather=mat(0x272528,.75),steel=mat(0x888a90,.38,.76)
const brand=canvas(256,256,(c,w,h)=>{
 c.translate(128,128);c.fillStyle='#0a0a0c';c.fillRect(-128,-128,w,h)
 for(let i=0;i<4;i++){c.beginPath();c.moveTo(0,0);c.arc(0,0,81,i*pi/2,(i+1)*pi/2);c.fillStyle=i%2?'#e7e7e7':'#398ad1';c.fill()}
 c.font='bold 30px sans-serif';c.fillStyle='white';c.rotate(-.64)
 for(const a of 'BMW'){c.textAlign='center';c.fillText(a,0,-90);c.rotate(.64)}
})
export function emblem(parent,x,y,z,r){
 const g=group(parent,x,y,z)
 disk(g,chrome,0,0,0,r,.005)
 mesh(g,new T.CircleGeometry(r*.94,48),flat(0xffffff,{map:brand}),0,0,.004)
 return g
}
function wheel(){
 const p=new T.Group()
 ring(p,rubber,0,0,0,.253,.068,'x')
 for(let j=-2;j<=2;j++)ring(p,dark,j*.032,0,0,.306-Math.abs(j)*.005,.009,'x')
 disk(p,rubber,0,0,0,.295,.185,'x',56)
 disk(p,steel,.096,0,0,.215,.014,'x',56)
 disk(p,dark,.104,0,0,.187,.008,'x')
 disk(p,steel,.109,0,0,.148,.006,'x')
 for(let i=0;i<20;i++){
   const a=pi*i/10
   const spoke=group(p,.125,0,0);spoke.rotation.x=a
   box(spoke,chrome,0,.126,0,.016,.147,.021,.005).rotation.x=.18
   box(spoke,steel,0,.119,0,.02,.15,.016,.004).rotation.x=-.18
 }
 ring(p,chrome,.124,0,0,.193,.016,'x')
 disk(p,chrome,.124,0,0,.079,.019,'x')
 for(let i=0;i<5;i++)disk(p,dark,.136,.054*Math.cos(i*1.257),.054*Math.sin(i*1.257),.009,.008,'x',6)
 emblem(p,.138,0,0,.036).rotation.y=pi/2
 return bake(p)
}
// Horizontal body sections follow the window belt and inset wheel arches.
function flank(root,m,d){
 const vertices=[],uv=[],ix=[],sections=132
 for(let j=0;j<=sections;j++){
   const z=-2.29+j*4.58/sections
   const dist=Math.min(Math.abs(z+1.36),Math.abs(z-1.42))
   const arch=dist<.36?.32+Math.sqrt(.36**2-dist**2):.174
   const w=.855-.065*(Math.abs(z)/2.3)**5+.026*Math.exp(-10*dist**2)
   const top=.825+.039*z-.022*(z/2.3)**4
   const row=[[w-.06,arch],[w-.009,arch+.024],[w+.01,arch+.054],[w+.018,Math.max(arch+.056,.56)],[w+.012,Math.max(arch+.06,top-.076)],[w-.004,top-.028],[w-.04,top],[w-.118,top+.01]]
   for(let i=0;i<row.length;i++){
     vertices.push(row[i][0]*d,row[i][1],z);uv.push(j/sections,i/7)
     const n=vertices.length/3-1
     if(i&&j)ix.push(n-9,n-8,n,n-9,n,n-1)
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(ix);geo.computeVertexNormals();mesh(root,geo,m)
}
export function outer(parent,traffic=false,tint=0x30404b){
 const root=group(parent),shell=group(root)
 const paint=new T.MeshPhysicalMaterial({color:tint,roughness:.245,metalness:.64,clearcoat:1,clearcoatRoughness:.11,side:T.DoubleSide})
 const glass=mat(0x162029,.085,.38,{transparent:true,opacity:traffic?.9:.39,depthWrite:false,side:T.DoubleSide})
 const indicators=mat(0xe77314,.2,.24),red=mat(0x8f1711,.16,.28,{emissive:0x650a03})
 const lens=mat(0xfff1cc,.24,.14,{emissive:0xffdeb0,emissiveIntensity:2.6})
 const pupil=flat(0xfff5dc)
 const wheels=[],lamps=[],sides=[],mirrors=[]
 const front=group(root),hood=group(front,0,.792,-1.62)
 box(hood,paint,0,0,0,1.617,.096,1.38,.047).rotation.x=-.073
 for(const d of [-1,1])pipe(hood,paint,[[d*.225,-.003,-.63],[d*.36,.039,-.15],[d*.53,.087,.605]],.012)
 emblem(hood,0,.017,-.549,.05).rotation.x=-pi/2
 box(shell,paint,0,.849,1.895,1.64,.126,.84,.057)
 box(shell,dark,0,.169,0,1.53,.145,4.14,.054)
 box(shell,paint,0,1.387,.31,1.40,.082,1.56,.04)
 box(shell,leather,0,1.349,.32,1.34,.04,1.46,.019)
 box(front,dark,0,.608,-2.253,1.62,.26,.185,.054)
 box(front,paint,0,.314,-2.263,1.675,.294,.209,.065)
 box(front,rubber,0,.438,-2.32,1.71,.095,.109,.04)
 box(front,dark,0,.259,-2.369,.91,.107,.019,.009)
 box(front,paint,0,.181,-2.344,1.57,.047,.09,.019)
 box(shell,paint,0,.58,2.218,1.625,.62,.176,.066)
 box(shell,rubber,0,.414,2.283,1.71,.125,.11,.041)
 box(shell,paint,0,.266,2.246,1.63,.196,.16,.052)
 const w=wheel()
 for(const d of [-1,1]){
   flank(shell,paint,d)
   for(const z of [-1.36,1.42]){
     const joint=group(root,d*.745,.319,z)
     joint.rotation.y=d>0?0:pi
     const roll=w.clone();joint.add(roll);wheels.push({joint,roll,d,z})
     const pts=Array.from({length:27},(_,j)=>[d*(.86+.018*Math.sin(pi*j/26)),.32+.36*Math.sin(pi*j/26),z+.36*Math.cos(pi*j/26)])
     pipe(shell,paint,pts,.014)
     disk(shell,dark,d*.62,.326,z,.353,.062,'x')
   }
   for(const [z,len] of [[-2.016,.604],[.03,2.045],[2.046,.525]]){
     box(shell,rubber,d*.872,.46,z,.037,.06,len,.016)
     box(shell,steel,d*.889,.474,z,.006,.007,len)
   }
   for(const z of [-.84,.22,1.14]){
     pipe(shell,dark,[[d*.862,.251,z],[d*.877,.56,z],[d*.863,.787,z-.042]],.004)
   }
   for(const z of [.082,.974])box(shell,dark,d*.872,.702,z,.022,.042,.154,.009)
   pipe(shell,chrome,[[d*.816,.8,-1],[d*.82,.819,-.5],[d*.806,.872,1.37]],.011)
   const A=[d*.805,.809,-1.015],B=[d*.662,1.382,-.45],C=[d*.663,1.381,1.01],D=[d*.798,.87,1.59]
   for(const [a,b,r] of [[A,B,.045],[B,C,.038],[C,D,.086],[[d*.808,.821,.25],[d*.67,1.375,.25],.045]]){
     rod(shell,dark,V(...a),V(...b),r+.009,r+.008,12)
     rod(shell,paint,V(...a).add(V(d*.019,0,0)),V(...b).add(V(d*.019,0,0)),r,r,12)
   }
   const side=surface(root,glass,[A,[d*.81,.83,.225],[d*.66,1.363,.225],B])
   sides.push(side)
   surface(shell,glass,[[d*.81,.83,.274],D,C,[d*.66,1.357,.274]])
   const mirror=group(root,d*.942,.897,-.79)
   mirror.rotation.y=-d*.24
   box(mirror,paint,0,0,0,.242,.118,.137,.049)
   box(mirror,dark,0,.004,.046,.221,.106,.066,.029)
   mirrors.push(decal(mirror,mat(0xaaaeb5,.14,.87),0,.005,.081,.19,.083))
   rod(shell,dark,V(d*.79,.846,-.83),V(d*.945,.865,-.795),.033)
   // Twin circular lamps, slatted surround and chrome-edged kidney grille
   for(let j=0;j<7;j++)box(front,trim,d*.478,.522+j*.029,-2.35,.533,.01,.021)
   for(const x of [.343,.551]){
     disk(front,dark,d*x,.615,-2.35,.106,.049)
     ring(front,chrome,d*x,.615,-2.381,.094,.008)
     disk(front,lens,d*x,.615,-2.379,.087,.015)
     for(let k=-4;k<=4;k++)box(front,steel,d*x+k*.018,.615,-2.389,.002,.163-Math.abs(k)*.017,.002)
     ellipse(front,pupil,d*x,.615,-2.389,.049,.043,.005)
   }
   box(front,chrome,d*.101,.607,-2.362,.194,.237,.04,.019)
   box(front,rubber,d*.101,.607,-2.387,.17,.213,.018,.009)
   for(let i=0;i<7;i++)box(front,steel,d*(.033+i*.0225),.607,-2.4,.006,.197,.007)
   box(front,indicators,d*.739,.609,-2.32,.132,.18,.071,.032)
   box(front,lens,d*.6,.272,-2.363,.201,.065,.028,.011)
   box(shell,red,d*.56,.704,2.31,.483,.191,.043,.02)
   box(shell,indicators,d*.71,.76,2.337,.18,.068,.025,.01)
   box(shell,red,d*.562,.671,2.336,.459,.048,.02,.006)
   if(!traffic){
     const src=put(root,new T.SpotLight(0xffda99,52,68,.48,.68,1.25),d*.58,.64,-2.44)
     src.target=group(root,d*1.15,-.45,-17);lamps.push(src)
   }
 }
 const frontGlass=surface(root,glass,[[-.806,.81,-1.025],[.806,.81,-1.025],[.664,1.392,-.45],[-.664,1.392,-.45]])
 surface(shell,glass,[[-.8,.87,1.585],[.8,.87,1.585],[.664,1.37,1.015],[-.664,1.37,1.015]])
 const plate=canvas(560,112,c=>{c.fillStyle='#d5d6cd';c.fillRect(0,0,560,112);c.fillStyle='#154576';c.fillRect(0,0,35,112);c.fillStyle='#191a1d';c.font='bold 83px monospace';c.fillText(traffic?'H 126 PX':'M 034 BM',78,86)})
 for(const d of [-1,1]){
   const tag=decal(d<0?front:shell,flat(0xffffff,{map:plate}),0,d<0?.394:.643,d*2.39,.51,.103);if(d<0)tag.rotation.y=pi
 }
 for(const x of [-.56,-.49]){disk(shell,chrome,x,.203,2.341,.034,.18);disk(shell,rubber,x,.203,2.436,.029,.012)}
 emblem(shell,0,.83,2.316,.043)
 const contact=canvas(128,256,(ctx,w,h)=>{
   const a=ctx.createRadialGradient(w/2,h/2,.5,w/2,h/2,80)
   a.addColorStop(0,'#000');a.addColorStop(.55,'#000b');a.addColorStop(1,'#0000')
   ctx.scale(1,2);ctx.translate(0,-64);ctx.fillStyle=a;ctx.fillRect(0,64,w,h)
 })
 decal(root,flat(0xffffff,{transparent:true,map:contact,depthWrite:false}),0,.051,0,2.65,5.55).rotation.x=-pi/2
 bake(shell);bake(front)
 return {root,frontGlass,glass,wheels,mirrors,lamps,paint,sides,red,lens,pupil,indicators,front}
}

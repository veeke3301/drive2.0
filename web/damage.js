// Two front rails, two rear rails, door beams and roof. The rest displacement
// is permanent until repair. A spring network handles compression and rebound.
const panelLinks=[[0,1],[2,3],[0,4],[1,5],[2,4],[3,5],[4,6],[5,6]];
function resetPanels(c){
  c.contacts=defaultContact.slice();
  c.plastic=Array(7).fill(0);c.panels=Array(7).fill(0);c.panelRate=Array(7).fill(0);
  c.brokenParts=0;c.flexTime=0;c.scrapeAt=0;c.shards=0;
}
function stressPanel(c,k,load){
  const before=c.plastic[k];
  c.plastic[k]=R(before+load*(1-.44*before));
  c.panelRate[k]+=Math.min(14,load*17);
  c.flexTime=.65;
}
function strikePanels(c,x,z,speed){
  const q=R((speed-1.6)/17,0,1.8), side=+(x>0);
  const nose=R((Math.abs(z)-.44)/1.14), end=z<0?2:0;
  const left=R(.5-x*.57),head=q*nose;
  const region=nose>.5?end/2:2+side;
  const target=region<2?R(x,-.86,.86):R(-z,-1.26,1.26);
  const old=region<2?Math.max(c.plastic[end],c.plastic[end+1]):c.plastic[4+side];
  c.contacts[region]=He(c.contacts[region],target,q/(old+q||1));
  stressPanel(c,end,head*(.21+left));
  stressPanel(c,end+1,head*(1.21-left));
  stressPanel(c,4+side,q*R(Math.abs(x)*1.6)*(1-.9*nose)*.89);
  const was=c.brokenParts, glass=c.shards;
  for(let i=0;i<2;i++){
    const a=c.plastic[i*2],b=c.plastic[i*2+1];
    if(Math.max(a,b)>.79 || a+b>1.16)c.brokenParts|=1<<i;
    if(c.plastic[4+i]>.39)c.brokenParts|=4<<i;
    if(c.plastic[4+i]>.55)c.shards|=1<<i;
    c.bumper[i]=!!(c.brokenParts&(1<<i));
  }
  if(c.plastic[0]+c.plastic[1]>1.59)c.brokenParts|=16;
  if(c.plastic[2]+c.plastic[3]>1.7)c.brokenParts|=32;
  if(c.brokenParts!==was)Jl(c,'detach',Math.min(speed,19),x,true);
  if(c.shards!==glass)Jl(c,'splinter',10,x,true);
}
function flexPanels(c,dt){
  if(Bt || !c.plastic)return;
  if(Math.abs(c.rollAngle)>2.38 && !c.plastic[6])stressPanel(c,6,.45+.05*Math.abs(c.rollSpeed));
  if(c.flexTime>0){
    c.flexTime-=dt;
    const a=c.panels,p=c.plastic,v=c.panelRate;
    for(const [i,j] of panelLinks){
      const f=((a[i]-p[i])-(a[j]-p[j]))*dt*105;
      v[i]-=f;v[j]+=f;
    }
    for(let i=0;i<7;i++){
      v[i]+=dt*((p[i]-a[i])*(i<4?675:i===6?920:810)-32*v[i]);
      a[i]=c.flexTime<=0?p[i]:R(a[i]+v[i]*dt,0,1.25);
    }
  }
  if(c.clock>c.scrapeAt && Math.abs(c.u)>3){
    for(let i=0;i<2;i++)if(!c.bumper[i]&&Math.max(c.plastic[2*i],c.plastic[2*i+1])>.43){
      Jl(c,'scrape',Math.min(5,Math.abs(c.u)*.14),c.hitSide);c.scrapeAt=c.clock+.24;break;
    }
  }
}

// Keep shared GLBs pristine for garage, other players and NPCs. Displace a private
// copy only on impact. The rest coordinates also identify which triangles can tear.
const undented=new WeakMap();
function panelPiece(x,y,z,glass){
  if(Math.abs(x)>.855 && z>-.785 && z<-.265 && y>.878 && y<1.085)return x<0?2:3;
  if(glass && Math.abs(x)>.53 && y>.82 && Math.abs(z)<1.45)return x<0?6:7;
  if(y<.55 && Math.abs(z)>1.84)return z<0?0:1;
  if(Math.abs(x)<.68 && y>.665 && y<1.04){
    if(z<-.91 && z>-2.14)return 4;
    if(z>1.47 && z<2.22)return 5;
  }
  return -1;
}
// Split long edges of the original painted skin only. Edge decisions use metres,
// including on mirrored, scaled meshes. Retain the manufacturer's UV seams.
function refineSkin(base,matrix){
  const pos=base.attributes.position,coord=[],q=W(),edges=new Map(),vertices=[],tri=[];
  for(let i=0;i<pos.count;i++){
    q.fromBufferAttribute(pos,i).applyMatrix4(matrix);
    coord.push(q.x,q.y,q.z);
  }
  function length(a,b){
    const i=3*a,j=3*b;
    return (coord[i]-coord[j])**2+(coord[i+1]-coord[j+1])**2+(coord[i+2]-coord[j+2])**2;
  }
  function insert(a,b,c,depth){
    const ab=length(a,b),bc=length(b,c),ca=length(c,a);
    if(depth>10||Math.max(ab,bc,ca)<.105**2){tri.push(a,b,c);return}
    if(bc>ab&&bc>=ca)[a,b,c]=[b,c,a];
    else if(ca>ab&&ca>bc)[a,b,c]=[c,a,b];
    const key=Math.min(a,b)*1048576+Math.max(a,b);
    let mid=edges.get(key);
    if(mid===undefined){
      if(vertices.length>=12000){tri.push(a,b,c);return}
      mid=coord.length/3;edges.set(key,mid);vertices.push(a,b);
      for(let d=0;d<3;d++)coord.push(.5*(coord[3*a+d]+coord[3*b+d]));
    }
    insert(a,mid,c,depth+1);insert(mid,b,c,depth+1);
  }
  const ids=base.index?.array;
  for(let i=0;i<(ids?.length||pos.count);i+=3)insert(ids?ids[i]:i,ids?ids[i+1]:i+1,ids?ids[i+2]:i+2,0);
  if(!vertices.length)return base;
  const geo=new ht();geo.setIndex(tri);
  for(const [name,attr] of Object.entries(base.attributes)){
    const size=attr.itemSize,values=new Float32Array(coord.length/3*size);
    for(let i=0;i<pos.count;i++)for(let d=0;d<size;d++)values[i*size+d]=attr.getComponent(i,d);
    for(let i=0;i<vertices.length;i+=2){
      const a=vertices[i]*size,b=vertices[i+1]*size,j=(pos.count+i/2)*size;
      for(let d=0;d<size;d++)values[j+d]=.5*(values[a+d]+values[b+d]);
    }
    geo.setAttribute(name,new Zt(values,size));
  }
  return geo;
}
const defaultContact=[0,0,-.17,-.17];
// Project stretched edges onto a band around the undeformed sheet length.
// Work in metres; duplicated normals and UV seams share a constraint vertex.
// The candidate displacement is a plastic target. Rebuild the graph only if
// a hinge tears and the list of attached triangles changes.
function sheetLinks(rest,geo){
  const count=rest.length/3,alias=new Uint32Array(count),points=new Map();
  for(let i=0;i<count;i++){
    const j=i*3;
    const key=Math.round(rest[j]*10000)+32768+65536*(Math.round(rest[j+1]*10000)+32768+65536*(Math.round(rest[j+2]*10000)+32768));
    if(!points.has(key))points.set(key,j);
    alias[i]=points.get(key);
  }
  const ids=geo.index?.array,limit=Math.min(geo.drawRange.count,ids?.length||count);
  const links=new Set(),a=new Uint32Array(limit),b=new Uint32Array(limit),length=new Float32Array(limit);
  let num=0;
  function link(x,y){
    const i=alias[x],j=alias[y];
    if(i===j)return;
    const k=i<j?i*rest.length+j:j*rest.length+i;
    if(links.has(k))return;
    links.add(k);
    const dx=rest[i]-rest[j],dy=rest[i+1]-rest[j+1],dz=rest[i+2]-rest[j+2];
    a[num]=i;b[num]=j;length[num++]=Math.sqrt(dx*dx+dy*dy+dz*dz);
  }
  for(let i=0;i<limit;i+=3){
    const x=ids?ids[i]:i,y=ids?ids[i+1]:i+1,z=ids?ids[i+2]:i+2;
    link(x,y);link(y,z);link(z,x);
  }
  const active=new Uint32Array(num);
  return function project(p,stiff){
    let n=0;
    function collect(){
      n=0;
      for(let i=0;i<num;i++){
        const u=a[i],v=b[i];
        if(p[u]!==rest[u]||p[u+1]!==rest[u+1]||p[u+2]!==rest[u+2]||
           p[v]!==rest[v]||p[v+1]!==rest[v+1]||p[v+2]!==rest[v+2])active[n++]=i;
      }
    }
    collect();
    const max=stiff?1.018:1.042,min=stiff?.78:.66;
    for(let pass=0;pass<(stiff?24:12);pass++){
      if(pass===4||pass===10||pass===18)collect();
      let error=0;
      for(let k=0;k<n;k++){
        const i=active[pass&1?n-1-k:k],u=a[i],v=b[i],d=length[i];
        const x=p[u]-p[v],y=p[u+1]-p[v+1],z=p[u+2]-p[v+2],d2=x*x+y*y+z*z;
        const hi=d*max+.000035,lo=pass<3?Math.max(0,d*min-.00012):0;
        if(d2<1e-14||(d2<=hi*hi&&d2>=lo*lo))continue;
        const m=Math.sqrt(d2),diff=m-(m>hi?hi:lo);
        error=Math.max(error,Math.abs(diff));
        const f=(pass<12?.63:.54)*diff/m;
        p[u]-=x*f;p[u+1]-=y*f;p[u+2]-=z*f;
        p[v]+=x*f;p[v+1]+=y*f;p[v+2]+=z*f;
      }
      if(error<.000085)break;
    }
    // Long edges can pull a tiny edge at a trim seam away from its rest
    // length. Finish from wide spans down to the finest stamped details.
    for(const scale of [.128,.064,.032,.016,.008]){
      let m=0;
      for(let j=0;j<n;j++){
        const i=active[j];
        if(length[i]<scale)active[m++]=i;
      }
      n=m;
      for(let pass=0;pass<4;pass++)for(let j=0;j<n;j++){
        const i=active[pass&1?n-1-j:j],u=a[i],v=b[i];
        const x=p[u]-p[v],y=p[u+1]-p[v+1],z=p[u+2]-p[v+2],d2=x*x+y*y+z*z;
        const hi=length[i]*1.036+.000045;
        if(d2<=hi*hi)continue;
        const f=.55*(1-hi/Math.sqrt(d2));
        p[u]-=x*f;p[u+1]-=y*f;p[u+2]-=z*f;
        p[v]+=x*f;p[v+1]+=y*f;p[v+2]+=z*f;
      }
    }
    for(let i=0;i<count;i++){
      const u=3*i,v=alias[i];
      if(u!==v){p[u]=p[v];p[u+1]=p[v+1];p[u+2]=p[v+2]}
    }
  };
}
function makePanel(view,root,m){
  const original=m.geometry;
  if(!original.attributes.position||original.attributes.position.itemSize!==3||!m.isMesh||Array.isArray(m.material)||m.driveReflector)return;
  const name=m.material.name||'';
  if(/Interior|Seats|interior|wood|rim1Mtl/.test(name))return;
  const glass=m.material===view.body.glass || /whindow|^mat_4$/.test(name);
  // Express it in metres, independent of the source model's handedness.
  const transform=root.matrixWorld.clone().invert().multiply(m.matrixWorld);
  const paint=root===view.car&&(m.material===view.body.paint||name==='Meshesdoor1Mtl'||name==='mat_1');
  const base=paint?refineSkin(original,transform):original,pos=base.attributes.position;
  const inverse=transform.clone().invert(),q=W(),rest=new Float32Array(pos.count*3);
  const affected=[];
  for(let i=0;i<pos.count;i++){
    q.fromBufferAttribute(pos,i).applyMatrix4(transform);
    q.toArray(rest,i*3);
    if(Math.abs(q.x)>.48||Math.abs(q.z)>.78||q.y>1.03)affected.push(i);
  }
  if(!affected.length)return;
  const g=base.clone(),out=g.attributes.position;
  const moved=new Uint8Array(pos.count);
  undented.set(g,original);m.geometry=g;
  const index=base.index, count=index?index.count:pos.count;
  const displaced=rest.slice();
  let pieces,mask=0,solve;
  const skin=paint||glass||/plastic|Chrome?|Chrom|white1Mtl|mat_5|mat_0|untihgjjtled/i.test(name);
  const activeSkin=root===view.car&&skin;
  function split(){
    pieces=Array.from({length:9},()=>[]);
    for(let i=0;i<count;i+=3){
      const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
      const mid=k=>(rest[a*3+k]+rest[b*3+k]+rest[c*3+k])/3;
      pieces[1+panelPiece(mid(0),mid(1),mid(2),glass)].push(a,b,c);
    }
  }
  return {restore(){m.geometry=original;g.dispose();if(base!==original)base.dispose()},deform(v,lost,bodies,contact=defaultContact){
    if(mask!==lost){
      if(!pieces)split();
      const keep=pieces[0].slice();
      for(let j=0;j<8;j++){
        const ids=pieces[j+1];
        if(!ids.length)continue;
        if(!(lost&(1<<j))){for(const k of ids)keep.push(k);continue}
        if(!bodies || j>=6 || (mask&(1<<j)))continue;
        // A compact, detached copy no longer shares vertex buffers with the shell.
        const part=new ht(),unique=Array.from(new Set(ids)),reindex=new Map(unique.map((id,k)=>[id,k]));
        part.setIndex(ids.map(id=>reindex.get(id)));
        for(const [key,attr] of Object.entries(g.attributes)){
          if(!['position','uv','normal','color'].includes(key))continue;
          const values=new Float32Array(unique.length*attr.itemSize);
          for(let k=0;k<unique.length;k++)for(let d=0;d<attr.itemSize;d++)
            values[k*attr.itemSize+d]=attr.getComponent(unique[k],d);
          part.setAttribute(key,new Zt(values,attr.itemSize));
        }
        part.applyMatrix4(transform);
        const body=bodies[j];
        part.translate(-body.x,-body.y,-body.z);
        // An ejected mirror must not sample a live reflection target.
        _t(body.root,part,m.material.map?.isRenderTargetTexture?K(0x687078,.32,.6):m.material.clone());
      }
      // Replace the draw list without orphaning an index buffer after every crash.
      if(!g.index||g.index.count<count)g.setIndex(new Zt(new Uint32Array(count),1));
      g.index.array.fill(0,keep.length);g.index.array.set(keep);g.index.needsUpdate=true;
      g.setDrawRange(0,keep.length);mask=lost;solve=null;
    }
    displaced.set(rest);
    for(const i of affected){
      const k=i*3,x=rest[k],y=rest[k+1],z=rest[k+2],a=Math.abs(z),b=Math.abs(x);
      const side=R(.5+x*.66),end=z>0?2:0,dx=x-contact[end/2],dz=z-contact[x<0?2:3];
      const rail=He(v[end],v[end+1],side);
      // The chassis rail shortens longitudinally. The impact face is flattened
      // along the contact normal, while the latch and windscreen stay pinned.
      const towards=R((a-1.29)/1.01),edge=R((a-1.62)*1.58)*rail;
      const waist=R(1-Math.abs(y-.57-.041*dz)*2.65);
      const near=R(1-Math.abs(dx)*1.24);
      const contactFace=R((a-1.77)*2.1)*R(1-Math.abs(y-.555)*2.63);
      const punch=R(1-Math.abs(dx-.12*(y-.52))/.31)*contactFace;
      const crush=rail*(towards*(.081+.133*towards+.148*near)+.115*punch);
      const arch=R((a-.83)*3.2)*R((2.11-a)*4.4);
      const hinge=R(1-Math.abs(a-1.51-.16*dx-.084*Math.abs(dx))/.31);
      const hood=R((y-.55)*4.1)*R((1.12-y)*5.5)*R((.88-b)*5.4);
      const fold=hinge*rail*hood*arch*(.048+.113*near);
      const rib=R(1-Math.abs(a-1.81+.24*dx)/.13);
      const fender=rail*arch*R((b-.65)*5)*R((y-.37)*3);
      // Door skins fold along a local diagonal ridge. Limit displacement at
      // the belt line, B-pillar and sill to avoid pushing through the interior.
      const door=He(v[4],v[5],side)*R((b-.52)*3.8)*R((1.41-a)*2.35);
      const zone=R(1-Math.abs(dz+.24*(y-.55))/.72)*R((.99-y)*4.6)*R((y-.18)*4.7);
      const seam=R(1-Math.abs(y-.54-.19*dz+.14*Math.abs(dz))/.087);
      const sideDent=door*zone*(.052+.051*waist+.031*seam);
      const hanging=!(lost&(1<<(end/2))) ? R((rail-.41)*3.1)*R((a-1.84)*4)*R((.63-y)*6.8):0;
      const top=R((y-1.02)*2.65)*v[6];
      const ux=-Math.sign(x)*(sideDent+.069*crush-.054*fender*hinge+.027*fender*rib);
      const uy=fold-.038*rail*hood*arch*rib-.18*top-.178*hanging-.032*edge-.012*sideDent;
      const uz=-Math.sign(z)*(crush-.058*hanging);
      moved[i]=Math.abs(ux)+Math.abs(uy)+Math.abs(uz)>.0005;
      displaced[k]=x+ux;displaced[k+1]=y+uy;displaced[k+2]=z+uz;
    }
    if(activeSkin){
      solve??=sheetLinks(rest,g);
      solve(displaced,paint||glass);
    }
    for(let i=0;i<pos.count;i++){
      q.fromArray(displaced,3*i).applyMatrix4(inverse);
      out.setXYZ(i,q.x,q.y,q.z);
    }
    out.needsUpdate=true;
    if(paint&&base.attributes.normal){
      g.computeVertexNormals();
      const orig=base.attributes.normal,norm=g.attributes.normal;
      for(let i=0;i<pos.count;i++)if(!moved[i])norm.setXYZ(i,orig.getX(i),orig.getY(i),orig.getZ(i));
    }
  }};
}
// Expose the reinforcement behind a missing fascia and the bay below a torn
// hood. These parts stay attached to the rails even after the cover is gone.
function innerStructure(car,kind){
  const root=be(car),front=be(root),back=be(root),bay=be(root),boot=be(root);
  const metal=K(0x454846,.43,.76),black=K(0x141619,.69,.19),alloy=K(0x737572,.37,.73);
  for(const [i,r] of [front,back].entries()){
    const d=i?1:-1;
    C(r,black,0,.428,0,1.42,.258,.115,.016);
    for(const side of [-1,1]){
      C(r,metal,side*.466,.417,-d*.13,.105,.112,.41,.01);
      C(r,alloy,side*.46,.42,d*.109,.12,.15,.046,.006);
      C(r,metal,side*.627,.425,d*.072,.284,.085,.077,.009).rotation.z=side*.085;
    }
    for(const h of [.38,.462])C(r,metal,0,h,d*.093,1.04,.037,.089,.007);
  }
  C(bay,black,0,.459,-1.4,1.27,.17,.89,.035);
  C(bay,metal,0,.549,-1.42,.62,.155,.72,.034);
  const cover=C(bay,black,0,.653,-1.436,kind===2?.62:.382,.092,.592,.023);
  cover.rotation.y=.065;
  C(bay,metal,-.442,.594,-1.335,.207,.19,.32,.018);
  C(bay,black,.47,.585,-1.41,.22,.186,.31,.019);
  for(let k=0;k<6;k++)C(bay,alloy,0,.7,-1.58+.062*k,.265,.009,.021);
  C(bay,black,.021,.542,-1.817,1.04,.325,.061,.012);
  for(let k=0;k<11;k++)C(bay,metal,.021,.42+k*.025,-1.853,.968,.009,.012);
  for(const side of [-1,1]){
    Ne(bay,metal,side*.563,.653,-1.24,.104,.12,'y',14);
    Ne(bay,black,side*.563,.723,-1.24,.067,.024,'y',14);
    rt(bay,black,W(side*.31,.627,-1.758),W(side*.41,.645,-1.358),.035);
  }
  C(boot,black,0,.53,1.76,1.28,.105,.764,.009);
  for(const d of [-1,1])C(boot,metal,.614*d,.64,1.77,.062,.27,.68,.007);
  return {update(t){
    root.visible=!!(t.brokenParts&51);
    front.visible=!!(t.brokenParts&1);back.visible=!!(t.brokenParts&2);
    bay.visible=!!(t.brokenParts&16);boot.visible=!!(t.brokenParts&32);
    for(const [i,r] of [front,back].entries()){
      const a=t.panels[2*i],b=t.panels[2*i+1];
      r.position.z=(i?1:-1)*((kind===2?2.036:2.144)-.128*(a+b));
      r.rotation.y=(i?-1:1)*.178*(a-b);r.rotation.z=.087*(a-b);
    }
  },dispose(){
    root.removeFromParent();root.traverse(m=>{if(m.isMesh)m.geometry.dispose()});
    metal.dispose();alloy.dispose();black.dispose();
  }};
}
function bodyPanels(view,c,kind){
  const model=[null,view.desertJzx,view.desertSti,view.x5Model][kind];
  const shell=kind===3||kind===1?model?.root:kind===2?model?.shell:view.body.exterior;
  if(!shell)return;
  view.car.updateWorldMatrix(true,true);
  const meshes=[],bodies=[];
  const joints=new Set(model?.hubs.map(w=>w.joint));
  function scan(m){
    if(joints.has(m)||m.isSprite||m.isLight)return;
    if(m.isMesh){
      const panel=makePanel(view,view.car,m);
      if(panel)meshes.push(panel);
    }
    for(const child of m.children)scan(child);
  }
  scan(shell);
  const pivots=[[0,.36,-2.14],[0,.36,2.14],[-.92,.98,-.49],[.92,.98,-.49],[0,.82,-1.47],[0,.88,1.88]];
  let previous='',mask=0,braces;
  return {kind,car:c,bodies,restore(){
    braces?.dispose();
    for(const mesh of meshes)mesh.restore();
    for(const b of bodies)if(b){
      b.root.removeFromParent();b.root.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}});
    }
  },update(t,origin){
    const lost=t.brokenParts|(t.shards<<6);
    const key=t.panels.map(n=>Math.round(n*14)).join('/')+'-'+lost;
    if(key!==previous){
      for(const [j,[x,y,z]] of pivots.entries())if((lost&(1<<j))&&!(mask&(1<<j))){
        const root=be(view.scene),side=x||t.hitSide;
        const sn=Math.sin(t.yaw),cs=Math.cos(t.yaw);
        bodies[j]={x,y,z,root,clock:t.clock,age:0,
          X:t.x+x*cs-z*sn,Y:t.h+y,S:t.s-x*sn-z*cs,yaw:t.yaw,
          vx:(t.u*.59-z)*sn+side*2.7*cs,vs:(t.u*.59-z)*cs-side*2.7*sn,
          vy:j>=4?3.7:j<2?1.38:2.6,spin:side*2.6+.43,angle:0};
      }
      for(const m of meshes)m.deform(t.panels,lost,bodies,t.contacts);
      if(lost&51)braces??=innerStructure(view.car,kind);
      braces?.update(t);
      previous=key;mask=lost;
    }
    for(const [j,b] of bodies.entries())if(b){
      let dt=R(t.clock-b.clock,0,.1);b.clock=t.clock;b.age+=dt;
      if(!(b.root.visible=b.age<12&&Math.abs(t.s-b.S)<130))continue;
      b.X+=dt*b.vx;b.S+=dt*b.vs;b.vy-=9.81*dt;b.Y+=dt*b.vy;
      b.yaw+=dt*b.spin;b.angle+=dt*b.spin*1.25;
      const floor=vt(b.S,b.X-we(b.S))+(j<2?.195:.086);
      if(b.Y<floor){
        b.Y=floor;b.vy*=-.23;
        const damp=Math.exp(-dt*7);b.vx*=damp;b.vs*=damp;b.spin*=damp;b.angle*=damp;
      }
      b.root.position.set(b.X,b.Y,origin-b.S);b.root.rotation.set(b.angle,-b.yaw,b.angle*.38,'YXZ');
    }
  }};
}
function updatePanels(view,c,origin){
  const kind=c.x5?3:c.chaser?1:usingR3()?2:0;
  const dented=!Bt && c.panels && (c.brokenParts||c.shards||c.panels.some(v=>v>.005));
  if(dented){paintWear.value.set(c.panels);paintContact.value.set(c.contacts||defaultContact)}else paintWear.value.fill(0);
  for(const [j,face] of (kind===3?view.x5Mirrors:kind===1?view.jzxMirrors:kind===2?view.stiMirrors:view.body.mirrors).entries()){
    if(!face||j>1)continue;
    if(!Bt&&c.brokenParts&(4<<j)){
      face.visible=false;face.knockedOff=true;
      if(!kind)face.parent.visible=false;
    }else if(face.knockedOff){
      face.visible=true;face.knockedOff=false;
    }
  }
  const old=view.panelRig;
  if(old && (!dented||old.kind!==kind||old.car!==c||old.at>c.clock||old.lost&~c.brokenParts)){
    old.restore();view.panelRig=null;
  }
  if(dented){
    const rig=view.panelRig??=bodyPanels(view,c,kind);
    if(rig){rig.at=c.clock;rig.lost=c.brokenParts;rig.update(c,origin)}
  }
}

// One small pool per renderer. Nothing keeps emitting after a repair.
function impactFX(view,c,origin){
  const rig=view.panelRig,fx=view.crashFX;
  if(!rig||!view.p.particles){
    if(fx){fx.root.visible=false;fx.owner=null}
    return;
  }
  if(!fx){
    const root=be(view.scene);
    const texture=je(64,64,ctx=>{
      const g=ctx.createRadialGradient(32,32,1,32,32,31);
      g.addColorStop(0,'#eee');g.addColorStop(.48,'#ccc7');g.addColorStop(1,'#aaa0');
      ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
    });
    const smoke=Array.from({length:7},()=>un(root,new zs(new ws({map:texture,color:0x484441,transparent:true,depthWrite:false}))));
    const glass=K(0xacc5cc,.24,.63),hot=ot(0xffac41);
    const chips=Array.from({length:14},(_,k)=>C(root,glass,0,0,0,.032+(k%4)*.009,.01,.021));
    const sparks=Array.from({length:6},()=>C(root,hot,0,0,0,.012,.014,.134));
    view.crashFX={root,smoke,chips,sparks};return impactFX(view,c,origin);
  }
  const time=c.clock,cs=Math.cos(c.yaw),sn=Math.sin(c.yaw);
  fx.root.visible=true;
  if(fx.owner!==rig){fx.owner=rig;fx.shards=0;fx.start=-Infinity}
  if(fx.shards!==c.shards){
    fx.start=time;fx.shards=c.shards;fx.x=c.x+c.hitSide*cs;fx.s=c.s-c.hitSide*sn;fx.y=c.h+.96;
  }
  for(const [k,m] of fx.chips.entries()){
    const age=time-fx.start;
    if(!(m.visible=age>=0&&age<1.6))continue;
    const t=Math.min(.57,age);
    m.position.set(fx.x+Math.sin(k*17)*3*t,Math.max(fx.y-.92,fx.y+Math.cos(k*26)*t-4.9*t*t),origin-fx.s+Math.cos(k*15)*t*4);
    m.rotation.set(t*9,k+t*11,t*5);
  }
  const front=Math.max(c.panels[0],c.panels[1]);
  for(const [k,m] of fx.smoke.entries()){
    if(!(m.visible=front>.72&&c.damage>.26))continue;
    const t=(time*.76+k/7)%1;
    const f=1.61-Math.min(6,c.u*.34)*t;
    m.position.set(c.x+sn*f+.28*Math.sin(k*7+t),c.h+.79+1.85*t,origin-c.s-cs*f+.22*Math.cos(k*9));
    m.material.opacity=(.15+.19*R(c.damage))*Math.sin(t*3.14);
    m.scale.setScalar(.32+1.08*t);
  }
  const drag=[0,1].find(i=>!c.bumper[i]&&Math.max(c.panels[2*i],c.panels[2*i+1])>.43);
  for(const [k,m] of fx.sparks.entries()){
    if(!(m.visible=drag!=null&&Math.abs(c.u)>3))continue;
    const t=(time*6+k*.179)%1,side=(c.panels[2*drag]>c.panels[2*drag+1]?-.68:.68)+.12*Math.sin(k*34);
    const f=(drag?-2.19:2.19)-c.u*t*.063;
    m.position.set(c.x+sn*f+side*cs,c.h+.048+(.08+.06*Math.sin(k*11))*Math.sin(t*3.14),origin-c.s-cs*f+sn*side);
    m.rotation.set(-.26,-c.yaw+.14*Math.sin(k),0,'YXZ');
    m.scale.z=.28+1.24*(1-t);
  }
}

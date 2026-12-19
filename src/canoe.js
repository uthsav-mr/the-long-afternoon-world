import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {sin,cos,PI,tau,clamp,ease,waterY} from './terrain.js'

// A small cedar guide canoe with a pair of feathering sculls. All measurements
// are in metres, with the waterline at y=0 and the bow facing local -Z.
export function makeCanoe(T,scene,textures){
  const dock={x:44,z:9.82,yaw:1.84}
  const hull=new T.Group()
  hull.name='Willow Lake · cedar canoe'
  scene.add(hull)
  const vec=(...args)=>new T.Vector3(...args)
  const grain=new T.MeshPhongMaterial({
    map:textures.wood,vertexColors:true,side:T.DoubleSide,specular:0x563522,shininess:44
  })
  const paint=new T.MeshPhongMaterial({
    vertexColors:true,side:T.DoubleSide,specular:0x48392b,shininess:30
  })
  const oak=[10,21,20], walnut=[3.4,5.2,4], amber=[7.4,9.9,8], brass=0xcc9e54
  const ivory=0xffe3ab, red=0xb9341c, pine=0x234d40
  const batches=new Map()
  function add(g,tint){
    const m=Array.isArray(tint)?grain:paint
    const c=m===paint?new T.Color(tint):new T.Color(...tint)
    const colors=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)c.toArray(colors,i)
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    if(!batches.has(m))batches.set(m,[])
    batches.get(m).push(g)
  }
  function finish(parent){
    for(const [m,geos] of batches){
      const mesh=new T.Mesh(mergeGeometries(geos),m)
      mesh.receiveShadow=true
      parent.add(mesh)
      for(const g of geos)g.dispose()
    }
    batches.clear()
  }
  function strip(rows,cols,point,color){
    const positions=[],uv=[],indices=[]
    for(let i=0;i<=rows;i++){
      for(let j=0;j<=cols;j++){
        const [x,y,z,u,v]=point(i/rows,j/cols)
        positions.push(x,y,z)
        uv.push(u??j/cols,v??i/rows)
        if(i&&j){
          const k=i*(cols+1)+j
          indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    g.computeVertexNormals()
    add(g,color)
  }
  const bar=(x,y,z,a,b,c,col)=>add(new T.BoxGeometry(a,b,c).translate(x,y,z),col)
  const pin=(x,y,z,r,col=brass)=>add(new T.SphereGeometry(r,7,5).translate(x,y,z),col)
  function beam(a,b,r,color,r2=r){
    const p=vec(...a),q=vec(...b)
    const g=new T.CylinderGeometry(r2,r,p.distanceTo(q),10)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),q.clone().sub(p).normalize()))
    g.translate(...p.lerp(q,.5).toArray())
    add(g,color)
  }
  const half=2.36
  const rim=u=>.28+.215*u**4+.087*u**14
  const width=u=>.467*(1-.66*u*u-.34*u**4)
  function section(s,u,t,inner=false){
    const bottom=inner?.054+.092*u**4:-.16+.158*u**4
    const w=Math.max(.002,width(u)-(inner?.018:0))*sin(Math.pow(t,.8)*1.63)
    return [s*w,bottom+(rim(u)-bottom)*t**1.67,u*half,t*.43+.035,u*.97]
  }
  for(const s of [-1,1]){
    // Tapered sheer strakes, a painted waterline and a narrow brass stem.
    for(const [lo,hi,color] of [[0,.64,pine],[.64,.68,red],[.68,.72,ivory],[.72,.9,pine],[.9,.951,ivory],[.951,1,red]]){
      strip(48,lo===0?5:2,(a,b)=>section(s,2*a-1,lo+b*(hi-lo)),color)
    }
    for(let i=0;i<10;i++){
      const tint=amber.map(v=>v*(.6+.38*(i/10)+.13*sin(i*3.5)))
      strip(48,2,(a,b)=>section(s,2*a-1,(i+b)/10,true),tint)
    }
    for(let j=-11;j<=11;j++){
      strip(1,12,(a,b)=>{
        const u=(j*.17+.033*(a-.5))/half
        const [x,y,z]=section(s,u,b,true)
        return [x*(1-.031*b),y+.009*(1-b),z,a*.08,b*.33]
      },j%2?oak:amber)
    }
    for(const [radius,y,tint] of [[.029,.002,oak],[.016,-.024,walnut]]){
      strip(52,8,(a,b)=>{
        const u=2*a-1
        return [s*(width(u)-.008+radius*cos(tau*b)),rim(u)+y+radius*.78*sin(tau*b),u*half,b*.12,a*2]
      },tint)
    }
    for(let j=-12;j<=12;j++){
      const u=j/13
      pin(s*(width(u)-.007),rim(u)+.024,u*half,.006)
    }
    strip(16,4,(a,b)=>{
      const u=s*(.739+a*.26)
      return [(b*2-1)*width(u),rim(u)+.003+.018*sin(b*PI),u*half,b*.24,a*.35]
    },oak)
    bar(0,rim(.74)+.004,s*1.746,.49,.045,.044,walnut)
    beam([0,.002,s*half],[0,.583,s*half],.013,brass)
    // Short painter coiled neatly on the stem deck.
    const path=[]
    for(let i=0;i<=88;i++){
      const a=i/88*tau*4.37,r=.024+i*.00066
      const z=s*(1.9+sin(a)*r)
      path.push(vec(cos(a)*r,rim(z/half)+.032,z))
    }
    add(new T.TubeGeometry(new T.CatmullRomCurve3(path),90,.007,5,false),0xd7ae68)
    for(const x of [-.066,.066])pin(x,rim(.78)+.023,s*1.83,.011)
    // Cane seats with hand-woven webbing and cross braces.
    const center=s*.96
    for(const d of [-1,1]){
      const z=center+d*.156
      bar(0,.221,z,2*width(z/half)-.03,.044,.054,oak)
      bar(.26*d,.221,center,.048,.044,.294,amber)
      pin(d*.26,.242,z,.008)
    }
    for(let i=-12;i<=12;i++)bar(.019*i,.221,center,.012,.009,.274,i%2?0xb88046:0xd4a060)
    for(let i=-6;i<=6;i++)bar(0,.227,center+.019*i,.481,.007,.012,i%2?0xdeac61:0xac6c34)
    bar(0,.263,s*1.475,2*width(1.475/half)-.02,.037,.055,walnut)
    beam([s*.447,.221,-.16],[s*.46,.347,-.16],.018,brass)
    pin(.46*s,.347,-.16,.029,0x523823)
  }
  finish(hull)
  const oars=[]
  for(const s of [-1,1]){
    const oar=new T.Group()
    hull.add(oar)
    oar.position.set(.46*s,.347,-.16)
    beam([-s*.424,0,0],[s*.906,0,0],.023,oak,.016)
    beam([-s*.424,0,0],[-s*.30,0,0],.022,walnut)
    beam([-s*.058,0,0],[s*.068,0,0],.027,0x43372a)
    for(const u of [-.072,.072])beam([s*u,0,0],[s*(u+.013),0,0],.028,brass)
    for(const [a,b,col] of [[0,.64,amber],[.64,.71,red],[.71,.81,ivory],[.81,1,pine]]){
      strip(10,10,(u,v)=>{
        const t=a+(b-a)*u
        const w=.018+.08*ease(0,.55,t)-.09*ease(.89,1,t)
        return [s*(.81+.5*t),sin(tau*v)*w,cos(tau*v)*.012+.023*t*t,v*.12,t*.46]
      },col)
    }
    finish(oar)
    oars.push({s,oar,lastWet:false})
  }

  // Wake marks live in world space, so they open out behind the moving hull.
  const waves=Array.from({length:14},()=>{
    const mesh=new T.Mesh(new T.RingGeometry(.963,1,54),new T.MeshBasicMaterial({
      color:0xffeaca,transparent:true,depthWrite:false,side:T.FrontSide
    }))
    mesh.rotation.x=-PI/2
    mesh.visible=false
    scene.add(mesh)
    return {mesh,age:3,power:0}
  })
  let index=0
  function ripple(x,z,power){
    const wave=waves[index++%waves.length]
    wave.age=0
    wave.power=power
    wave.mesh.position.set(x,waterY+.008,z)
    wave.mesh.visible=true
  }
  let active=false, yaw=dock.yaw, age=0, phase=0, stroke=0, dx=0,dz=0,next=0
  function launch(player,resume=false){
    active=true
    age=resume?2:0
    if(resume)yaw=player.yaw
    else {
      player.x=dock.x
      player.z=dock.z
      yaw=dock.yaw
    }
  }
  function release(){
    active=false
    age=phase=stroke=dx=dz=next=0
    yaw=dock.yaw
  }
  const tip=vec()
  function update(dt,time,player,forward=0,across=0){
    dt=clamp(dt,0,.1)
    const len=Math.hypot(forward,across),effort=active?Math.min(len,1):0
    const look=player.yaw
    if(active){
      age+=dt
      if(age<1.8){
        const a=ease(0,1.8,age)
        player.x=dock.x-.66*a
        player.z=dock.z-2.03*ease(0,1.53,age)
        const previous=ease(.57,1.8,age-dt)
        const turn=(ease(.57,1.8,age)-previous)/Math.max(1e-7,1-previous)
        yaw+=Math.atan2(sin(look-yaw),cos(look-yaw))*turn
      }else{
        // Stop pulling and the boat coasts. Looking round at rest leaves the
        // heading unchanged until the next stroke.
        const delta=Math.atan2(sin(look-yaw),cos(look-yaw))
        yaw+=clamp(delta*3,-1.63,1.63)*effort*dt
        const gain=1-Math.exp(-(effort?1.85:1.25)*dt)
        const push=(1.74+.16*sin(phase))/Math.max(1,len)
        dx+=((.68*across*cos(look)-forward*sin(look))*push-dx)*gain
        dz+=((-.68*across*sin(look)-forward*cos(look))*push-dz)*gain
        let x=player.x+dx*dt,z=player.z+dz*dt
        // Leave room for both the stem and the blades as the boat turns.
        const dist=Math.hypot((x-39)/13.24,(z+3)/11.61)
        if(dist>1){
          x=39+(x-39)/dist
          z=-3+(z+3)/dist
        }
        player.x=Math.max(26.25,x)
        player.z=z
      }
    }
    const {x,z}=active?player:dock
    stroke+=(effort-stroke)*(1-Math.exp(-dt*4.4))
    phase+=dt*(2.6+.6*stroke)
    hull.position.set(x,waterY+.008*sin(time*1.46),z)
    hull.rotation.set(.005*cos(time*1.4)+.004*stroke*cos(phase),yaw+.005*sin(time*.71),.012*sin(time*1.19),'YXZ')
    for(const part of oars){
      const {s,oar}=part
      if(!active){
        // Oars stow fore-and-aft just inboard of the rails.
        oar.position.set(s*.178,.266,.43)
        oar.rotation.set(PI*.5,s*PI*.5,0,'YZX')
        part.lastWet=false
        continue
      }
      const lift=ease(.3,1.8,age)
      const direction=forward<-.1||Math.abs(forward)<.1&&across*s>0?-1:1
      const dip=stroke*lift*(.5+.5*sin(phase))
      const swing=.67*stroke*cos(phase)*direction
      const raise=ease(.15,.7,age)
      oar.position.set(s*(.178+.282*lift),.266+.085*raise+.054*sin(PI*lift),.43-.59*lift)
      oar.rotation.set(PI*.5*(1-ease(.05,.55,dip)),s*(PI*.5+(swing-PI*.5)*lift),-s*(.15+.31*dip)*lift,'YZX')
      const wet=dip>.53
      if(wet&&!part.lastWet){
        tip.set(1.1*s,0,0)
        oar.localToWorld(tip)
        ripple(tip.x,tip.z,.32)
      }
      part.lastWet=wet
    }
    if(active&&age>1.7&&next<=0&&stroke>.18){
      const sense=forward<0?-1:1
      ripple(x-1.65*sin(yaw)*sense,z-1.65*cos(yaw)*sense,.14*stroke)
      next=.36
    }
    next-=dt
    for(const wave of waves){
      if(!wave.mesh.visible)continue
      const t=wave.age+=dt
      wave.mesh.visible=t<2.5
      wave.mesh.scale.setScalar(.04+.41*t)
      wave.mesh.material.opacity=wave.power*ease(2.5,.1,t)
    }
  }
  update(0,0,dock)
  return {launch,release,update,get active(){return active}}
}

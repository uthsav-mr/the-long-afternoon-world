import * as T from 'three'
import {height,rand,pick,PI,tau,cos,sin,hypot,clamp} from './terrain.js'
function specks(scene,count,glow=true){
  const pos=new T.BufferAttribute(new Float32Array(count*3),3)
  const size=new T.BufferAttribute(new Float32Array(count),1)
  const bright=new T.BufferAttribute(new Float32Array(count),1)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',pos)
  geometry.setAttribute('scale',size)
  geometry.setAttribute('bright',bright)
  const mat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{glow:{value:glow?1:0}},vertexShader:`
    attribute float scale,bright;
    varying float lum;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(scale/max(.01,-p.z),1.,182.);
      lum=bright;
    }`,fragmentShader:`
    varying float lum;
    uniform float glow;
    void main(){
      float r=length(gl_PointCoord-.5);
      float a=glow>.5?1.6*exp(-r*r*610.)+.24*exp(-r*r*27.):.7*(1.-smoothstep(.0,.48,r));
      gl_FragColor=vec4(1.,.76,.27,a*lum);
    }`
  })
  const m=new T.Points(geometry,mat)
  m.frustumCulled=false
  scene.add(m)
  return {
    set(i,x,y,z,r,b){
      pos.setXYZ(i,x,y,z)
      size.setX(i,r)
      bright.setX(i,b)
    },
    update(){ pos.needsUpdate=size.needsUpdate=bright.needsUpdate=true }
  }
}
export function life({scene,camera,time},world,sites){
  const particles=specks(scene,685,false)
  const dust=Array.from({length:685},()=>[rand(-24,24),rand(.07,4),rand(-18,26),rand(7,24)])
  const lights=specks(scene,110+world.bulbs.length)
  const petals=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.MeshLambertMaterial({color:0xffead4,side:T.DoubleSide}),184)
  petals.frustumCulled=false
  const pivot=new T.Object3D()
  scene.add(petals)
  const petalData=Array.from({length:184},(_,i)=>{
    petals.setColorAt(i,new T.Color(pick([0xff8e62,0xfff0da,0xffeee3,0xe13923,0xffcda7])))
    return [rand(-1.54,1.54),rand(-.58,.58),rand(),rand(.6,1.14)]
  })
  // Paired forewings and lower wings hinge on a shared body.
  const wings=new T.InstancedMesh(new T.SphereGeometry(1,9,6),new T.MeshLambertMaterial({color:0xfff4d6,emissive:0x331600}),168)
  wings.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 q=vUv*vec2(6.283185,3.141593);
      float rim=abs(cos(q.y));
      float vein=pow(abs(cos(8.*q.x+1.2*cos(q.y))),24.);
      float fleck=smoothstep(.94,1.,cos(q.x*23.+3.*q.y))*smoothstep(.01,.15,rim)*(1.-smoothstep(.14,.25,rim));
      float mask=.23+.77*smoothstep(.08,.34,rim);
      diffuseColor.rgb=diffuseColor.rgb*(mask-.11*vein)+vec3(.89,.72,.44)*fleck;
    `)
  }
  wings.material.defines={USE_UV:''}
  const bodies=new T.InstancedMesh(new T.SphereGeometry(.012,6,4),new T.MeshLambertMaterial({color:0x3e3022}),42)
  wings.frustumCulled=bodies.frustumCulled=false
  const flutter=Array.from({length:42},(_,i)=>{
    const site=i<24?sites[3]:sites[(i-24)%sites.length]
    const tint=new T.Color(pick([0xfdb538,0xffdf80,0xff7845,0xfffcce,0xfffbde]))
    for(let j=0;j<4;j++)wings.setColorAt(i*4+j,tint)
    return [site.x+rand(-1.48,1.48),site.z+rand(-.6,1.26),rand(),rand(0,tau)]
  })
  scene.add(wings,bodies)
  const bellTimes=Array(6).fill(-40)
  let rose=-40,meadow=-40,grove=-40
  const guests=new Map()
  function nameplate(name){
    const c=document.createElement('canvas')
    c.width=300;c.height=70
    const ctx=c.getContext('2d')
    ctx.shadowBlur=7;ctx.shadowColor='#201600';ctx.textAlign='center'
    ctx.font='30px GardenSans, sans-serif'
    ctx.fillStyle='#fff8dc';ctx.fillText(name,150,47)
    const label=new T.CanvasTexture(c)
    label.colorSpace=T.SRGBColorSpace
    const sprite=new T.Sprite(new T.SpriteMaterial({map:label,transparent:true,depthWrite:false}))
    sprite.scale.set(1.48,.34,1)
    scene.add(sprite)
    return sprite
  }
  function company(t){
    for(const [id,label] of guests)if(!gardenPeers.list.find(g=>g.id===id)){
      scene.remove(label);label.material.map.dispose();label.material.dispose();guests.delete(id)
    }
    for(let i=0;i<16;i++){
      const g=gardenPeers.list[i]
      if(!g){lights.set(94+i,0,0,0,0,0);continue}
      if(!guests.has(g.id))guests.set(g.id,nameplate(g.name))
      const tag=guests.get(g.id),y=world.floor(g.x,g.z)+(g.sitting?.96:1.37)+.08*sin(t*2+i)
      tag.position.set(g.x,y+.32,g.z)
      const d=tag.position.distanceTo(camera.position)
      tag.visible=d>1&&d<14
      lights.set(94+i,g.x,y,g.z,410+(g.wave>0?320*(1+sin(t*12)):0),clamp(d-0.4)*2.4)
    }
  }
  function update(){
    const t=time.value
    const cameraX=camera.position.x,cameraZ=camera.position.z
    dust.forEach(([x,y,z,r],i)=>{
      const px=x+1.65*sin(t*.29+i)+.21*sin(t*1.57+i*4.2),pz=z+.47*cos(i+t*.31)
      particles.set(i,px,height(x,z)+y+.21*cos(i+t*.89),pz,r,clamp(1-hypot(px-cameraX,pz-cameraZ)/13)*(.31+.25*sin(i+t)))
    })
    particles.update()
    const wake=clamp((t-grove)*.45)*clamp((24-t+grove)*.19)
    for(let i=0;i<94;i++){
      const a=i*2.4+t*.16,r=1.6+4.5*(i/94)
      const x=19+cos(a)*r+sin(i+t*.53)*.46,z=15+sin(a)*r
      const pulse=.54+.44*sin(t*(1.81+i*.007)+i*2.17)
      lights.set(i,x,height(x,z)+1+.53*sin(i+t*.77)+wake*(1+cos(a)),z,92+49*pulse,(i<18?.4:wake)*pulse)
    }
    world.bulbs.forEach((o,i)=>lights.set(110+i,o.position.x,o.position.y,o.position.z,328,.46+.08*sin(t+i)+wake*.35))
    company(t);lights.update()
    petalData.forEach(([dx,dz,k,s],i)=>{
      const age=i<16?(t*s*.169+k)%1:(t-rose-k*1.7)*s*.204
      if(age<0||age>=1){
        pivot.scale.setScalar(0)
      }else{
        const x=dx+age*1.48+sin(age*7+k*34)*.56,z=16+dz+age*(k*5-2.34)
        const y=height(0,16)+3.52-.56*dx*dx-age*3.68+.22*sin(age*11+k*40)
        pivot.position.set(x,y,z)
        pivot.rotation.set(k*43+age*22,age*13,k*21+age*4)
        const size=s*clamp((hypot(x-cameraX,y-camera.position.y,z-cameraZ)-.35)/.54)
        pivot.scale.set(.04*size,.006*size,.026*size)
      }
      pivot.updateMatrix();petals.setMatrixAt(i,pivot.matrix)
    })
    petals.instanceMatrix.needsUpdate=true
    const flock=clamp((t-meadow)*.43)*clamp((18-t+meadow)*.166)
    flutter.forEach(([x,z,k,p],i)=>{
      const extra=i<21
      let scale=(extra?flock:1)*(.62+.44*k)
      const a=(.64+k*.54)*t+p,r=(extra?flock*2.3:1.28)+k*.49
      const px=x+cos(a)*r,pz=z+sin(a)*r
      const py=height(x,z)+1.03+.46*sin(t*1.48+p)+.18*cos(t*3.13+p)+flock*(extra?.58:0)
      const gap=clamp((hypot(px-cameraX,py-camera.position.y,pz-cameraZ)-.58)/.64)
      scale*=gap*gap*(3-2*gap)
      const hinge=.42+sin(t*(25+8*k)+p)*.82
      pivot.position.set(px,py,pz)
      pivot.rotation.set(.08,-a,.04,'YXZ');pivot.scale.set(scale,scale,scale*3.6)
      pivot.updateMatrix();bodies.setMatrixAt(i,pivot.matrix)
      for(let j=0;j<4;j++){
        const side=j<2?-1:1,front=j%2
        const u=cos(hinge)*side*.045*scale,v=(front?.026:-.024)*scale
        pivot.position.set(px+u*cos(a)-v*sin(a),py+.045*scale*sin(hinge),pz+u*sin(a)+v*cos(a))
        pivot.rotation.set(0,-a,side*hinge,'YXZ')
        pivot.scale.set((front?.066:.046)*scale,.006*scale,.038*scale)
        pivot.updateMatrix();wings.setMatrixAt(4*i+j,pivot.matrix)
      }
    })
    wings.instanceMatrix.needsUpdate=bodies.instanceMatrix.needsUpdate=true
    world.bells.forEach((b,i)=>{
      const age=t-bellTimes[i]
      b.rotation.z=.023*sin(t*1.11+i*.25)+.39*sin(age*5.2)*Math.exp(-age*.93)
    })
  }
  return {update,petals(){rose=time.value},butterflies(){meadow=time.value},glow(){grove=time.value},strike(i){bellTimes[i]=time.value}}
}

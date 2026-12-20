import * as T from 'three'
import {height,waterY,clamp,ease} from './terrain.js'
const {cos,sin,abs,PI,random,exp,sqrt,max,min}=Math
const between=(a,b)=>a+(b-a)*random()
const origin=height(0,16)
export function roseWind({scene,camera,breeze},plants,world){
  // Cupped, scalloped petals, narrow at the base and broader at the lip.
  const g=new T.PlaneGeometry(2,2,7,7),verts=g.attributes.position
  for(let i=0;i<verts.count;i++){
    const x=verts.getX(i),z=verts.getY(i)
    verts.setXYZ(i,x*sqrt(1-.72*z*z)*(.8+.21*z),.26*x*x+.1*z*z+.08*sin(x*4+z),z*(1-.22*x*x)-.12*max(0,z)*cos(5*x))
  }
  g.computeVertexNormals()
  const count=360
  const mesh=new T.InstancedMesh(g,new T.MeshLambertMaterial({side:T.DoubleSide,emissive:0x451204}),count)
  mesh.frustumCulled=false
  scene.add(mesh)
  const pivot=new T.Object3D(),v=new T.Vector3(),pool=[]
  let clock=0,force=0,speed=0,atX=0,atY=0,next=0,party=0
  function emit(x,y,z,push,amount,lake=false){
    for(let i=0;i<amount;i++){
      const roll=between(-1,1),a=between(-.56,.56)
      const p={x:x+a,y:y+between(-.22,.2),z:z+between(-.3,.52),vx:push+roll*1.1,vy:between(-.31,1.04),vz:between(.04,1.39),
        phase:between(0,2*PI),turn:between(2,6),drag:between(3,6),size:between(.036,.072),
        age:-random()*.24,rest:0,lake,ink:new T.Color([0xffead4,0xff7b63,0xfff4d6,0xffbaa6,0xcb2316][i%5])}
      if(pool.length<count)pool.push(p)
      else pool[next++%count]=p
    }
  }
  function brush(x,y,direction=1,strong=1){
    const u=clamp(x/innerWidth*2-1,-1,1),w=1-clamp(y/innerHeight)*2
    v.set(u,w,.5).unproject(camera).sub(camera.position).normalize()
    const t=(16-camera.position.z)/min(-.1,v.z)
    const dx=clamp(camera.position.x+t*v.x,-1.68,1.68),dy=camera.position.y+t*v.y-origin
    const angle=clamp(Math.atan2(max(.01,dy-1.98),dx),0,PI)
    atX=1.68*cos(angle)
    atY=origin+1.98+(dy>1.98?1.68*sin(angle):clamp(dy-1.98,-.74,0))
    speed=clamp(speed+direction*strong*102,-139,139)
    emit(atX,atY,16,direction*strong*1.9,Math.round(48*strong))
    gardenSound.cue('rose',strong)
  }
  function catchAt(x,y,keyboard=false){
    let best,near=keyboard?Infinity:max(36,min(innerHeight,innerWidth)*.079)
    for(const p of pool){
      if(p.age<0||p.lake||p.rest||p.caught)continue
      v.set(p.x,p.y,p.z).project(camera)
      if(abs(v.x)>1.02||abs(v.y)>1.02||abs(v.z)>1)continue
      const d=Math.hypot((1+v.x)*innerWidth*.5-x,(1-v.y)*innerHeight*.5-y)
      if(d<near){best=p;near=d}
    }
    if(!best)return false
    best.caught=true;best.rest=.01
    gardenSound.cue('catch')
    return true
  }
  function update(dt,reduced){
    clock+=dt
    // Semi-implicit Euler with small bounded steps for the branch impulse and drag.
    const n=max(1,Math.ceil(dt*100)),h=dt/n
    for(let j=0;j<n;j++){
      speed-=h*(171*force+6.8*speed)
      force+=speed*h
    }
    const f=force*(reduced?.19:1)
    plants.shake.value.set(atX,atY,f,abs(f)*.61)
    if(party>0){
      const k=party
      party=max(0,party-dt)
      if(Math.floor(k*6)!==Math.floor(party*6))emit(39+sin(k*1.5)*2.2,waterY+3.8,10+cos(k)*1.2,-.7,6,true)
      if(Math.floor(k)!==Math.floor(party)&&k>5)gardenSound.chime([0,2,3,5,4,2,1,0][Math.floor(party)-5]||0)
    }
    let index=0
    for(const p of pool){
      p.age+=dt
      if(p.age<0||p.rest>6)continue
      const {turn,phase,drag}=p
      if(p.caught){
        p.rest+=dt
        if(p.rest>.62)continue
        v.set(.02,-.18,-.58).applyQuaternion(camera.quaternion).add(camera.position)
        const s=1-exp(-dt*8)
        p.x+=(v.x-p.x)*s;p.y+=(v.y-p.y)*s;p.z+=(v.z-p.z)*s
      }else if(!p.rest){
        for(let j=0;j<n;j++){
          const wave=sin((clock+j*h)*turn+phase)
          // Gravity, quadratic air drag and lift from the rolling petal.
          p.vy+=h*(-6.5-drag*p.vy*abs(p.vy)*(1+.34*wave))
          p.vx+=h*(1.6*(breeze.value*.8-p.vx)+wave*2.8)
          p.vz+=h*(1.2*(.14-p.vz)+1.7*cos(phase+p.age*turn))
          p.x+=p.vx*h;p.y+=p.vy*h;p.z+=p.vz*h
        }
        const floor=(p.lake?waterY:world.floor(p.x,p.z))+.026
        if(p.y<floor){p.y=floor;p.rest=.001}
      }else{
        p.rest+=dt
        if(p.lake)p.x+=dt*.06
      }
      const flip=p.caught?1:ease(.28,0,p.rest),roll=p.age*turn+phase
      pivot.position.set(p.x,p.y,p.z)
      pivot.rotation.set(sin(roll)*flip,phase+p.age*.44*flip,cos(roll*1.7)*flip,'YXZ')
      pivot.scale.setScalar(p.size*(p.caught?ease(.60,.37,p.rest):ease(6,4,p.rest)))
      pivot.updateMatrix()
      mesh.setMatrixAt(index,pivot.matrix)
      mesh.setColorAt(index++,p.ink)
    }
    mesh.count=index
    mesh.instanceMatrix.needsUpdate=true
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  }
  return {update,brush,catchAt,celebrate(){party=13}}
}

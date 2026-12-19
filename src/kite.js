import {height,clamp,sin,cos,PI} from './terrain.js'

// A bowed two-spar kite. The diagonal grain of each panel runs from
// the centre seam to a wingtip. The seams stay taut as the cloth fills.
export function makeKite(T,scene){
  const rig=new T.Group(), sail=new T.Group()
  rig.name='Hill kite'
  rig.visible=false
  rig.add(sail)
  scene.add(rig)
  const vec=()=>new T.Vector3()
  const cloth=(color,opacity=1)=>new T.MeshBasicMaterial({
    color,side:T.DoubleSide,transparent:opacity<1,opacity,
    depthWrite:opacity===1,forceSinglePass:true
  })
  function place(parent,geometry,material){
    const mesh=new T.Mesh(geometry,material)
    parent.add(mesh)
    return mesh
  }
  const silk=cloth(0xffffff,.91)
  silk.vertexColors=true
  const cane=cloth(0x82401e), flax=cloth(0xffdda1), hem=cloth(0x9a2e17)
  function bar(x,y,z,u,v,w,r,mat){
    const from=new T.Vector3(x,y,z), to=new T.Vector3(u,v,w)
    const mesh=place(sail,new T.CylinderGeometry(r,r,from.distanceTo(to),6),mat)
    mesh.position.lerpVectors(from,to,.5)
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),to.sub(from).normalize())
  }
  const top=1.13, mid=.24, low=-1.28, wing=.99
  const bands=[
    [0,.30,0xcf3318],[.30,.35,0xffd399],[.35,.388,0xb52411],
    [.388,.60,0xffedbf],[.60,1,0xf0421c]
  ]
  // The two ivory chevrons taper towards the wingtips.
  const vertices=[], colors=[], flutter=[], triangles=[]
  for(const side of [-1,1]){
    for(const tip of [top,low]){
      for(const [a,b,tint] of (tip===low?bands:[[0,1,0xe53511]])){
        const start=vertices.length/3
        const color=new T.Color(tint)
        for(let j=0;j<=4;j++){
          const t=a+(b-a)*j/4
          for(let i=0;i<=10;i++){
            const f=i/10, x=side*wing*f, y=mid+(tip-mid)*t*(1-f)
            const fullness=sin(f*PI)*sin(t*PI)
            const z=-.094*fullness-.065*f
            vertices.push(x,y,z)
            flutter.push(fullness)
            const shade=(side<0?.86:1)*(.93+.15*fullness+.033*cos(f*PI*6))
            colors.push(color.r*shade,color.g*shade,color.b*shade)
            if(j&&i){
              const k=start+j*11+i
              triangles.push(k-12,k-11,k,k-12,k,k-1)
            }
          }
        }
      }
      bar(0,tip,0,side*wing,mid,-.065,.014,hem)
    }
    bar(0,mid,.013,side*wing,mid,-.052,.011,cane)
    bar(0,mid,.31,side*.66,mid,-.022,.005,flax)
  }
  const body=new T.BufferGeometry()
  body.setAttribute('position',new T.Float32BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage))
  body.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  body.setIndex(triangles)
  place(sail,body,silk)
  bar(0,low-.02,.012,0,top+.02,.012,.012,cane)
  bar(0,mid,.31,0,-.81,.015,.005,flax)
  bar(0,mid-.045,.013,0,mid+.045,.013,.03,flax)
  for(const y of [top,low])bar(0,y-.032,.014,0,y+.032,.014,.022,flax)

  function strand(count,material){
    const g=new T.BufferGeometry(), ix=[]
    const pos=new T.BufferAttribute(new Float32Array((count+1)*6),3).setUsage(T.DynamicDrawUsage)
    for(let i=0;i<count*2;i+=2)ix.push(i,i+1,i+3,i,i+3,i+2)
    g.setAttribute('position',pos)
    g.setIndex(ix)
    place(rig,g,material).frustumCulled=false
    return (i,p,right,r)=>{
      pos.setXYZ(2*i,p.x-right.x*r,p.y,p.z-right.z*r)
      pos.setXYZ(2*i+1,p.x+right.x*r,p.y,p.z+right.z*r)
      if(i===count)pos.needsUpdate=true
    }
  }
  const thread=strand(36,cloth(0xffddae,.70))
  const streamer=strand(42,cloth(0xdd3816,.94))
  const bowGeometry=new T.BufferGeometry()
  bowGeometry.setAttribute('position',new T.Float32BufferAttribute([
    -.19,.088,.028, -.165,-.092,0, 0,0,.01, .17,.086,-.021, .185,-.094,.05, 0,0,.01
  ],3))
  const bows=Array.from({length:5},()=>place(rig,bowGeometry,flax))
  const hand=vec(),knot=vec(),tail=vec(),right=vec(),point=vec(),delta=vec()
  let age=0,yaw=PI/2,bank=0,rollSpeed=0,steer=0,lift=0,velocity=0
  function launch(){
    age=bank=rollSpeed=steer=velocity=0
    yaw=PI/2
    lift=.36
    rig.visible=true
  }
  function release(){rig.visible=false}
  function update(dt,time,breeze,player,control=0){
    if(!rig.visible)return
    dt=clamp(dt,0,.075)
    age+=dt
    const air=clamp(breeze?.value??breeze??.4)
    const t=time?.value??time
    const wave=sin(1.54*t)+.4*sin(2.9*t)
    const gust=air*(.66+.22*wave+.12*sin(t*.85))
    const climb=1-Math.exp(-.89*age)
    const respond=1-Math.exp(-dt*3.4)
    // Let the pilot pull the tether around with their gaze. Use the shortest
    // arc even after repeated turns. A bank spills a little lift.
    steer+=(clamp(control,-1,1)-steer)*respond
    const aim=player.yaw-.20*steer+(.042*sin(t*.77)+.028*sin(t*.42))*(.45+air)
    const turn=Math.atan2(sin(aim-yaw),cos(aim-yaw))
    yaw+=turn*respond
    const targetBank=clamp(turn*.87-.29*steer+.13*wave*(.3+air),-.62,.62)
    rollSpeed+=((targetBank-bank)*23-6*rollSpeed)*dt
    bank+=rollSpeed*dt
    const targetLift=.54+.16*gust+.038*sin(.59*t)-.1*bank*bank
      +clamp((player.pitch-.44)*.42,-.085,.16)
    velocity+=((targetLift-lift)*6.8-3.7*velocity)*dt
    lift+=velocity*dt
    const length=5.8+5.4*climb+.35*gust, distance=cos(lift)*length
    const {x,z}=player, h=height(x,z)+(player.sitting?.76:1.15)
    sail.position.set(x-sin(yaw)*distance,h+sin(lift)*length,z-cos(yaw)*distance)
    sail.rotation.set(lift-.23+.042*wave,yaw+.21*bank,bank,'YXZ')
    right.set(cos(yaw),0,-sin(yaw))
    const position=body.attributes.position
    for(let i=0;i<flutter.length;i++){
      const y=vertices[3*i+1]
      position.setZ(i,vertices[3*i+2]+flutter[i]*air*(.043*sin(6*t+y*5)-.05))
    }
    position.needsUpdate=true
    hand.set(x+.28*cos(player.yaw)-.39*sin(player.yaw),h,z-.28*sin(player.yaw)-.39*cos(player.yaw))
    knot.set(0,mid,.31).applyQuaternion(sail.quaternion).add(sail.position)
    for(let i=0;i<=36;i++){
      const u=i/36, arc=4*u*(1-u)
      point.lerpVectors(hand,knot,u)
      point.y-=arc*(.36-.23*gust)
      point.addScaledVector(right,arc*(.04*wave-.19*bank))
      thread(i,point,right,.0018+.0075*u)
    }
    // Integrate tangents so the tail's length stays constant as a wave
    // travels down the cloth, including during hard turns.
    tail.set(0,low,0).applyQuaternion(sail.quaternion).add(sail.position)
    for(let i=0;i<=42;i++){
      const u=i/42, phase=3.35*t-11*u
      const sway=bank*(1-u)*1.35+(.46+.62*air)*sin(phase)+.27*cos(t-4*u)
      const drag=.5+gust*.75+.21*sin(phase*.7)
      delta.set(-drag*sin(yaw),-1,-drag*cos(yaw)).addScaledVector(right,sway)
      if(i)tail.addScaledVector(delta.normalize(),(.045+.05*climb))
      streamer(i,tail,right,.024+.013*cos(phase*1.7))
      if(i%8===6){
        const bow=bows[(i-6)/8]
        bow.position.copy(tail)
        bow.rotation.set(.38+.32*sin(phase),yaw,.56*sway+.19*cos(phase*2),'YXZ')
      }
    }
  }
  return {launch,release,update,get active(){return rig.visible}}
}

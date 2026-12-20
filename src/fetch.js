import * as T from 'three'
import {sin,cos,PI,max,min,clamp,hypot,ease} from './terrain.js'
const {atan2,abs}=Math
export function fetchGame(view,world,player,actors){
  const dog=actors.dog
  const ball=new T.Mesh(new T.SphereGeometry(.061,22,16),new T.MeshLambertMaterial({color:0xc6441d,emissive:0x4c1103}))
  const seam=new T.Mesh(new T.TorusGeometry(.06,.003,6,28),new T.MeshLambertMaterial({color:0xffd989}))
  ball.add(seam)
  const shadow=new T.Mesh(new T.CircleGeometry(.101,20).rotateX(-PI/2),new T.MeshBasicMaterial({color:0x201b0e,transparent:true,opacity:.48,depthWrite:false}))
  ball.visible=shadow.visible=false
  view.scene.add(ball,shadow)
  let start,dir,span,t,s,v,vy,state,lean,score=0
  const home=y=>world.floor(dog.x,dog.z)+y
  const clear=(x,z)=>world.allowed(x,z)&&!actors.animals.some(a=>a!==dog&&hypot(a.x-x,a.z-z)<.68)
  // Use a clear lane for both the outgoing run and the return. Test the
  // camera position separately so a nearby kiosk cannot block the view.
  function setup(){
    const yaw=atan2(dog.x-player.x,dog.z-player.z)
    let best=-1
    for(let i=0;i<22;i++){
      const a=yaw+Math.ceil(i/2)*(i%2?-1:1)*PI/11
      const x=sin(a),z=cos(a)
      let d=0
      for(let k=.2;k<=6.1;k+=.2){
        const u=dog.x+x*k,w=dog.z+z*k
        if(!clear(u,w)||hypot(u-player.x,w-player.z)<.78)break
        d=k
      }
      if(d<2.35)continue
      if(world.blocksView(dog.x-x*1.9,dog.z-z*1.9))continue
      const merit=d-.19*i
      if(merit>best){best=merit;span=d;dir={x,z,yaw:a}}
    }
    if(best<0)return false
    start={x:dog.x,z:dog.z}
    dog.fetching=true
    actors.greet(dog)
    toss()
    return true
  }
  function toss(strength=1){
    t=s=0;v=span*(.59+.24*strength);vy=2.75+strength*1.18
    ball.position.set(start.x-dir.x*.9,home(1.14),start.z-dir.z*.9)
    ball.visible=shadow.visible=true
    state='run';lean=0
    gardenSound.cue('rose',.52)
  }
  function update(dt,aim,cue,finish){
    t+=dt
    const pos=ball.position
    const steps=max(1,Math.ceil(dt*90)),h=dt/steps
    if(state==='run'){
      for(let j=0;j<steps;j++){
        if(v>0){
          const next=hypot(pos.x-start.x,pos.z-start.z)
          if(next>=span-.18)v=0
          pos.x+=h*dir.x*v;pos.z+=h*dir.z*v
        }
        vy-=9.81*h
        pos.y+=vy*h
        const floor=world.floor(pos.x,pos.z)+.064
        if(pos.y<=floor){
          if(vy<-.94)gardenSound.cue('fur',.67)
          pos.y=floor;vy=vy<-.75?-vy*.46:0
          v*=.66
        }
        ball.rotation.x+=h*v*3.7
      }
    }
    const dist=(pos.x-start.x)*dir.x+(pos.z-start.z)*dir.z
    const goal=state==='run'?max(0,dist-.48):0
    const angle=dir.yaw+(state==='run'?0:PI)
    const delta=atan2(sin(angle-dog.yaw),cos(angle-dog.yaw))
    dog.yaw+=clamp(delta,-6*dt,6*dt)
    const moving=state!=='wait'&&abs(delta)<1&&t>.22
    const step=moving?clamp(goal-s,-3.65*dt,3.65*dt):0
    s+=step
    dog.x=start.x+s*dir.x;dog.z=start.z+s*dir.z
    dog.rig.pose(dog,true)
    dog.rig.animate(dt,null,min(2.17,abs(step)/max(dt,.001)),true)
    const gap=hypot(pos.x-dog.x,pos.z-dog.z)
    if(state==='run'&&t>1&&gap<.69&&pos.y<home(.37)){
      lean=min(1,lean+dt*4)
      if(lean>=1){state='return';cue('Here he comes!')}
    }else lean=max(0,lean-dt*3)
    dog.rig.root.rotation.x+=lean*.67
    if(state!=='run'){
      dog.rig.mouth(pos)
      if(s<.04&&state==='return'){
        state='wait';score++
        gardenSound.cue('catch')
        finish(score)
      }
    }
    shadow.position.set(pos.x,world.floor(pos.x,pos.z)+.017,pos.z)
    shadow.material.opacity=.48*clamp(1-(pos.y-shadow.position.y)*.62)
    const x=start.x-dir.x*1.98+dir.z*.35,z=start.z-dir.z*1.98-dir.x*.35
    const lead=state==='run'?max(s,dist*.57):s
    const focusX=start.x+dir.x*lead,focusZ=start.z+dir.z*lead
    aim(x,world.floor(x,z)+1.21,z,focusX,world.floor(focusX,focusZ)+.44+.65*ease(0,.35,t)*ease(1.27,.61,t),focusZ,(1.18+.33*lead)*max(1,.61/view.camera.aspect))
  }
  function stop(){
    dog.fetching=false;shadow.visible=ball.visible=false
    actors.greet(dog,2)
  }
  return {setup,update,stop,toss,get ready(){return state==='wait'}}
}

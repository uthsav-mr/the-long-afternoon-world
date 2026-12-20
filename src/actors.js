import {dress} from './linen.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {path,clearing,clamp} from './terrain.js'
import {makePet} from './pets.js'

const {sin,cos,hypot,atan2,abs,PI,min,max,round,exp,random}=Math
const turn=(from,to,rate)=>from+atan2(sin(to-from),cos(to-from))*rate
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)

// A half-metre walking grid. Only evaluate the parts of the park actually
// visited. Paths and clear patches are preferable to pushing through flowers.
function navigator(world){
  const w=205, count=w*111
  const index=(x,z)=>round((x+40)*2)+round((z+26)*2)*w
  const point=i=>({x:(i%w)*.5-40,z:Math.floor(i/w)*.5-26})
  const costs=new Uint8Array(count)
  const blocked=new Set()
  const g=new Float32Array(count), back=new Int32Array(count)
  const steps=[1,-1,w,-w,1+w,1-w,w-1,-w-1]
  function cost(i){
    if(blocked.has(i))return 255
    if(costs[i])return costs[i]
    const {x,z}=point(i)
    if(x< -38||x>60||z< -24||z>27||!world.allowed(x,z))return costs[i]=255
    return costs[i]=(clearing(x,z)||path(x,z)<.94?1:4)
  }
  function free(x,z){
    const here=index(x,z)
    let best=Infinity,spot
    for(let dz=-4;dz<=4;dz++)for(let dx=-4;dx<=4;dx++){
      const i=here+dz*w+dx
      if(cost(i)===255)continue
      const p=point(i),score=(p.x-x)**2+(p.z-z)**2+(cost(i)-1)*.38
      if(score<best){best=score;spot=p}
    }
    return spot
  }
  function clear(a,b,preferPath){
    const n=Math.ceil(distance(a,b)/.24)
    for(let i=1;i<=n;i++){
      const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n
      if(!world.allowed(x,z)||preferPath&&cost(index(x,z))>1)return false
    }
    return true
  }
  function search(a,b){
    if(!b)return []
    if(distance(a,b)<6&&clear(a,b,true))return [b]
    const start=free(a.x,a.z)
    if(!start)return []
    const from=index(start.x,start.z),to=index(b.x,b.z)
    g.fill(Infinity)
    g[from]=0
    const open=[{i:from,f:0}]
    while(open.length){
      const {i}=open.pop()
      if(i===to)break
      for(let s=0;s<8;s++){
        const j=i+steps[s]
        if(cost(j)===255)continue
        const d=g[i]+(s>3?1.414:1)*cost(j)
        if(d>=g[j]-.001)continue
        if(s>3&&(cost(i+Math.sign(steps[s])*w)===255||cost(j-Math.sign(steps[s])*w)===255))continue
        g[j]=d
        back[j]=i
        const f=d+distance(point(j),b)*2.2
        let lo=0,hi=open.length
        while(lo<hi){
          const k=(lo+hi)>>1
          if(open[k].f>f)lo=k+1
          else hi=k
        }
        open.splice(lo,0,{i:j,f})
      }
    }
    if(!isFinite(g[to]))return []
    const chain=[b]
    for(let i=to;i!==from;){i=back[i];chain.push(point(i))}
    const result=[]
    while(chain.length){
      const p=result.at(-1)||a
      let j=max(0,chain.length-9)
      while(j<chain.length-1&&!clear(p,chain[j],true))j++
      result.push(chain[j])
      chain.length=j
    }
    return result
  }
  function route(a,b,avoid){
    if(!b)return []
    for(const obstacle of avoid){
      const here=index(obstacle.x,obstacle.z)
      for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
        const i=here+dz*w+dx
        if(i===index(a.x,a.z)||i===index(b.x,b.z))continue
        if(distance(point(i),obstacle)<.82)blocked.add(i)
      }
    }
    const result=search(a,b)
    blocked.clear()
    return result
  }
  return {free,route}
}

export async function createActors(T,scene,world){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const models={}
  await Promise.all(['deer','fox','hare','hiker'].map(async key=>{
    const raw=atob(window.ACTORS[key])
    const bytes=new Uint8Array(raw.length)
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
    models[key]=await loader.parseAsync(bytes.buffer,'')
  }))
  const nav=navigator(world)
  const animals=[]
  const stance={dog:-.35,cat:.25,deer:.72,fox:-.65,hare:.91}
  let visitor={x:0,z:24.85,yaw:0},clock=0,following=false,stay=false
  let waveUntil=-1,lookAt=12,seat=null,callUntil=0,helloUntil=0

  // The park uses a static sun map. Give each walker a soft contact shadow
  // that follows the ground, without re-rendering the full forest shadow map.
  const patch=new T.PlaneGeometry(2,2,16,16).rotateX(-PI/2)
  const p=patch.attributes.position,alpha=[]
  for(let i=0;i<p.count;i++){
    const r=p.getX(i)**2+p.getZ(i)**2
    alpha.push(.048,.023,.012,.66*max(0,1-r)**2.8)
  }
  patch.setAttribute('color',new T.Float32BufferAttribute(alpha,4))
  const shade=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
  const sizes={hiker:[.53,.61],dog:[.41,.88],cat:[.25,.48],deer:[.52,1.08],fox:[.37,.72],hare:[.26,.4]}
  function body(species,scale=1){
    const pet=!models[species]&&makePet(T,species)
    const root=pet?pet.root:clone(models[species].scene)
    root.traverse(obj=>{
      if(!obj.isMesh)return
      obj.receiveShadow=true
      // Warm, directional bounce off the lawn gives shaded fur some shape.
      obj.material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 bounceDir=mat3(viewMatrix)*normalize(vec3(.48,.88,.44));
          float bounce=max(dot(normal,bounceDir),0.);
          outgoingLight+=diffuseColor.rgb*vec3(.28,.24,.22)*bounce*bounce;
          #include <opaque_fragment>
        `)
      }
    })
    const linen=species==='hiker'?dress(T,root):null
    root.traverse(o=>{if(o.isMesh)o.layers.enable(2)})
    root.scale.setScalar(scale)
    const shadow=new T.Mesh(patch,shade)
    const [w,d]=sizes[species]
    shadow.scale.set(w*scale,1,d*scale)
    scene.add(root,shadow)
    const mixer=pet?null:new T.AnimationMixer(root)
    const actions={}
    if(!pet)for(const clip of models[species].animations){
      const action=actions[clip.name]=mixer.clipAction(clip)
      if(clip.name==='idle'){
        action.time=random()*clip.duration
        action.play()
      }
    }
    let last='idle'
    function animate(dt,clip,rate,happy){
      if(pet){
        pet.update(dt*max(1,rate*.86),min(1,rate),happy)
        return
      }
      if(clip!==last){
        const fade=species==='hare'?.10:species==='hiker'?.21:.26
        actions[last].fadeOut(fade)
        actions[clip].reset().fadeIn(fade).play()
        last=clip
      }
      actions[clip].timeScale=rate
      if(linen)linen.restore()
      mixer.update(dt)
      if(linen&&root.visible)linen(dt,clip==='walk'?min(1,rate):0)
    }
    function pose(a,visible){
      root.visible=shadow.visible=visible
      if(!visible)return
      const {x,z,yaw}=a
      const y=world.floor(x,z)
      const r=(species==='hiker'?.16:.25)*scale
      const dx=(world.floor(x+r,z)-world.floor(x-r,z))/(2*r)
      const dz=(world.floor(x,z+r)-world.floor(x,z-r))/(2*r)
      const pitch=clamp(-atan2(dx*sin(yaw)+dz*cos(yaw),1),-.44,.44)
      const roll=clamp(atan2(dx*cos(yaw)-dz*sin(yaw),1),-.40,.40)
      shadow.position.set(x,y+.018,z)
      shadow.rotation.set(pitch,yaw,roll,'YXZ')
      root.position.set(x,y+.004,z)
      root.rotation.set(species==='hiker'?0:pitch,yaw,0,'YXZ')
    }
    return {animate,pose,root,stroke:pet?.stroke,mouth:pet?.mouth}
  }

  // The animals have home ranges, not fixed poses. Individual pauses, turns
  // and feeding breaks keep neighbours from moving in lockstep.
  function add(species,yaw,scale,rest,...range){
    const [x,z]=range[0]
    const a={species,x,z,yaw,scale,range,stop:0,until:rest,gaze:0,trail:[],
      mode:'roam',goal:null,replan:0,speed:0,browse:false,rig:body(species,scale)}
    animals.push(a)
    return a
  }
  const hiker=body('hiker'),walker={x:0,z:0,yaw:PI}
  const dog=add('dog',.13,1,9,[.86,20.9],[.3,22.8],[-2.5,23],[-.4,23.5],[.5,19.5])
  const deer=add('deer',.73,1,4,[-.64,10],[.35,7.2],[-3.6,7.6],[-.4,8],[.35,4.5],[.32,12.9])
  const cat=add('cat',-.92,1,5,[1.08,-8.25],[-1.4,-8.1],[-2.6,-10.8],[1.4,-10.9],[2.4,-8.55])
  add('fox',1.1,1.06,3,[-19.2,-4],[-17.3,-3.8],[-13,-2.9],[-9.2,-.9],[-12.5,1.5],[-18.8,-3.4])
  add('hare',-.9,1,2,[-17.2,14.6],[-19.7,14.8],[-21.5,13.4],[-18.1,14.6],[-16.8,17.7])
  add('hare',1.4,.86,4,[-19,14.2],[-17.6,15.5],[-16,14],[-14,12.5])
  add('hare',2.2,.91,5,[-26,13],[-28,14],[-31,15.4],[-28.6,16.8])
  add('deer',1.79,.94,2,[34,13.3],[37,14.1],[41,15.2],[43.6,12.8],[41,12.9],[34,16])
  add('deer',-1.15,.82,6,[45.6,13],[43,14],[46.5,15.5],[51,13.5],[53,10])
  add('hare',-.6,.96,3,[27,15],[30,16],[32.5,14.5],[28.8,12.8])
  for(const a of animals){
    if(!world.allowed(a.x,a.z))Object.assign(a,nav.free(a.x,a.z))
    a.rig.pose(a,true)
    a.rig.animate(0,'idle',a.species==='dog'||a.species==='cat'?0:1,false)
  }

  function nearest(species,x=visitor.x,z=visitor.z){
    let best,dist=Infinity
    for(const a of animals){
      if(species&&a.species!==species)continue
      const d=hypot(x-a.x,z-a.z)
      if(d<dist){best=a;dist=d}
    }
    return best
  }
  function greet(a,seconds=6){
    if(!a)return
    a.gaze=clock+seconds
    a.until=clock+seconds+.3
    a.browse=false
    a.trail=[]
    a.goal=null
  }
  function pet(a){
    if(!a)return ''
    greet(a,4)
    if(a===dog){
      following=!following
      stay=!following
      if(following)a.gaze=clock+.72
      return following?'The dog wags his tail and falls in beside you.':'The dog will wait here for you.'
    }
    if(a===cat){a.rig.stroke(.6);return 'The cat tips her chin up for a scratch.'}
    if(a.species==='hare')return 'Two ears turn towards you.'
    if(a.species==='fox')return 'The fox pauses to catch your scent.'
    return 'The deer looks up and listens.'
  }
  function cancelCall(){
    callUntil=helloUntil=0
  }
  function wave(call=false){
    waveUntil=clock+3.54
    if(call&&!seat){
      callUntil=clock+55
      helloUntil=0
      deer.gaze=0
      deer.replan=0
    }
    for(const a of animals){
      if(a===deer&&clock<callUntil)continue
      if(distance(visitor,a)<6)greet(a,3.25)
    }
  }
  function destination(a,target,mode){
    a.mode=mode
    a.goal=target
    a.trail=nav.route(a,target,mode==='roam'?[]:[visitor,...animals.filter(b=>b!==a)])
    a.browse=false
    a.replan=clock+.52
  }
  function pause(a){
    a.trail=[]
    a.browse=(a.species==='deer'||a.species==='fox')&&random()<.72
    a.until=clock+(a.browse?5.05:a.species==='hare'?1.5:2)+random()*4.2
    a.replan=clock+.6
  }
  function targetFor(p,side,front){
    return nav.free(p.x+cos(p.yaw)*side-sin(p.yaw)*front,p.z-sin(p.yaw)*side-cos(p.yaw)*front)
  }
  function move(a,dt){
    const d=distance(visitor,a),species=a.species
    if(a.fetching)return
    const close=d<(species==='hare'?1.85:species==='cat'?2.2:2.65)
    const companion=a===dog&&following
    if(a===deer&&clock<callUntil&&!seat&&d<2.63){
      const front=(visitor.x-a.x)*sin(visitor.yaw)+(visitor.z-a.z)*cos(visitor.yaw)
      if(front>d*.985||a.goal&&distance(a,a.goal)<.2){
        callUntil=0
        greet(a,3.55)
        helloUntil=clock+9.15
      }
    }
    const approaching=a===deer&&(!!seat||clock<callUntil)
    const sayingHello=a===deer&&clock<helloUntil
    const watching=clock<a.gaze
    const mode=companion?'follow':approaching?'visit':sayingHello?'hello':a===dog&&stay?'stay':'roam'
    if(mode!==a.mode){a.trail=[];a.mode=mode;a.goal=null;a.replan=0}
    if(!watching&&clock>=a.replan){
      if(companion||approaching){
        const target=companion?targetFor(seat||visitor,1.0,1.85):seat?seat.spot:targetFor(visitor,.44,2.42)
        if(target&&(!a.goal||distance(target,a.goal)>1.2||!a.trail.length&&distance(a,target)>.87)){
          destination(a,target,mode)
        }
        a.replan=clock+.46
      }else if(mode==='roam'&&!a.trail.length&&clock>a.until&&(!close||d<.9)){
        a.stop=(a.stop+1)%a.range.length
        const [x,z]=a.range[a.stop]
        destination(a,nav.free(x+.55*(random()-.5),z+.55*(random()-.5)),mode)
        if(!a.trail.length)pause(a)
      }
    }
    const target=a.trail[0]
    let speed=0
    if(target&&!watching){
      const angle=atan2(target.x-a.x,target.z-a.z)
      const delta=atan2(sin(angle-a.yaw),cos(angle-a.yaw))
      a.yaw+=clamp(delta,-dt*3.7,dt*3.7)
      let pace=species==='hare'?1.46:species==='cat'?.54:species==='fox'?.86:1.03
      if(companion)pace=clamp(.5+distance(a,a.goal)*.73,.95,3.55)
      if(approaching&&distance(a,a.goal)>5.3)pace=2.4
      const rate=pace*clamp(1.4-abs(delta))
      const stride=min(distance(a,target),dt*rate)
      const x=a.x+sin(angle)*stride,z=a.z+cos(angle)*stride
      const newDist=hypot(x-visitor.x,z-visitor.z)
      const crowd=animals.some(b=>b!==a&&hypot(x-b.x,z-b.z)<.65&&hypot(x-b.x,z-b.z)<distance(a,b))
      if((newDist<(mode==='roam'?.98:.62)&&newDist<d)||crowd||!world.allowed(x,z)){
        pause(a)
      }else{
        speed=stride/max(dt,.001)
        a.x=x;a.z=z
        if(distance(a,target)<.055){
          a.trail.shift()
          if(!a.trail.length)pause(a)
        }
      }
    }
    const attentive=!a.trail.length&&(watching||close||approaching||sayingHello||companion)
    const cycle=(clock-a.until)%21
    const feeding=(species==='deer'||species==='fox')&&!watching&&
      (attentive?cycle>0&&cycle<5.05:a.browse)
    if(attentive){
      // Offset the body from direct eye contact. After a few seconds the
      // deer resumes feeding, and a companion turns to watch the water.
      let angle=atan2(visitor.x-a.x,visitor.z-a.z)+stance[species]
      if(companion&&seat&&!watching&&cycle>1.5&&cycle<15)angle=seat.yaw-PI+.38
      if(feeding)angle+=.4
      const before=a.yaw
      a.yaw=turn(a.yaw,angle,1-exp(-dt*1.85))
      speed=max(speed,.21*abs(before-a.yaw)/max(dt,.001))
    }
    const visible=d<35
    a.rig.pose(a,visible)
    if(!visible)return
    a.speed+=(speed-a.speed)*(1-exp(-dt*15))
    if(species==='cat'||species==='dog'){
      a.rig.animate(dt,null,a.speed/(species==='cat'?.68:1.08),watching||close)
    }else if(a.speed>.23){
      const clip=species==='hare'?'hop':a.speed>1.7?'trot':'walk'
      const pace=clip==='hop'?1.72:clip==='trot'?2.82:species==='fox'?.97:1.17
      a.rig.animate(dt,clip,clamp(a.speed/(pace*a.scale),.64,1.43))
    }else{
      a.rig.animate(dt,feeding?'graze':'idle',1)
    }
  }
  function update(dt,player,thirdPerson,speedX=0,speedZ=0){
    clock+=dt
    const jumped=distance(visitor,player)>6
    if(jumped||player.sitting)cancelCall()
    visitor={x:player.x,z:player.z,yaw:player.yaw}
    if(player.sitting){
      if(!seat||jumped)seat={...visitor,settled:clock+.75}
      // Let a bench turn the view towards the lake before choosing a place
      // to visit. Once settled, looking around won't make the deer chase us.
      if(!seat.spot&&clock>=seat.settled){
        seat.yaw=player.yaw
        seat.spot=targetFor(player,-1,2.45)||nav.free(player.x-2,player.z)
      }
    }else seat=null
    if(jumped&&following){
      const spot=targetFor(player,1.05,1.85)
      if(spot){Object.assign(dog,spot);greet(dog,1.2)}
    }
    for(const a of animals)move(a,dt)
    const speed=distance(walker,player)<.0001?0:hypot(speedX,speedZ)
    walker.x=player.x;walker.z=player.z
    if(jumped||!thirdPerson)walker.yaw=player.yaw+PI
    else if(speed>.16)walker.yaw=turn(walker.yaw,atan2(speedX,speedZ),1-exp(-14*dt))
    hiker.pose(walker,thirdPerson&&!player.sitting)
    if(speed>.16){
      waveUntil=0;lookAt=clock+10
      hiker.animate(dt,'walk',clamp(speed/1.34,.48,1.94))
    }else{
      if(clock>lookAt+4.9)lookAt=clock+10+random()*8
      hiker.animate(dt,clock<waveUntil?'wave':clock>lookAt?'look_around':'idle',1)
    }
  }
  return {update,wave,cancelCall,animals,dog,cat,deer,nearest,pet,greet,get following(){return following}}
}

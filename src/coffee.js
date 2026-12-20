import * as T from 'three'
import {clamp,ease,height} from './terrain.js'
const {PI,cos,sin,min,abs}=Math
const cream=0xf8dfb1,green=0x25524c,rust=0xac3824
const glaze=new Map()
function part(parent,geo,tint,x=0,y=0,z=0){
  if(!glaze.has(tint))glaze.set(tint,new T.MeshPhongMaterial({color:tint,side:T.DoubleSide,shininess:52,specular:0x51402d}))
  const m=new T.Mesh(geo,glaze.get(tint))
  m.position.set(x,y,z);parent.add(m);return m
}
function turn(parent,edges,tint){
  return part(parent,new T.LatheGeometry(edges.map(([x,y])=>new T.Vector2(x,y)),48),tint)
}
function rim(parent,r,y,w,tint){
  return part(parent,new T.TorusGeometry(r,w,8,48).rotateX(-PI/2),tint,0,y)
}
function ellipse(parent,x,y,z,sx,sy,sz,tint){
  return part(parent,new T.SphereGeometry(1,22,16).scale(sx,sy,sz),tint,x,y,z)
}
function arc(parent,points,r,tint){
  return part(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),24,r,9),tint)
}
function flower(group,x,y,z,k=1){
  for(let j=0;j<8;j++){
    const a=j*PI/4
    ellipse(group,x+cos(a)*.014*k,y+sin(a)*.014*k,z,.011*k,.0048*k,.0025*k,rust).rotation.z=a
  }
  ellipse(group,x,y,z+.001,.006*k,.006*k,.003*k,0xf2a22c)
}
function cup(id){
  const group=new T.Group(),coffee=id==='coffee',juice=id==='lemonade'
  const r=juice?.059:.087,h=juice?.18:.13
  const tint=juice?0xd99a31:coffee?cream:green
  turn(group,[[0,.002],[r*.7,.002],[r*.74,.011],[r*.86,.027],[r*.98,.064],[r,h],[r-.008,h],[r-.011,.045],[r*.66,.017],[0,.017]],tint)
  rim(group,r-.004,h,.0048,juice?cream:coffee?green:0xe1aa50)
  rim(group,r*.76,.014,.0028,coffee?green:cream)
  if(!juice){
    arc(group,[[.081,.108,0],[.126,.109,0],[.136,.077,0],[.116,.048,0],[.079,.04,0]],.01,tint)
    flower(group,0,.072,r-.001,1.35)
    for(const side of [-1,1])flower(group,.053*side,.066,.067,.58)
  }else{
    part(group,new T.CylinderGeometry(.04,.04,.009,30).rotateX(PI/2),0xffc431,-.039,h,.045)
    part(group,new T.CylinderGeometry(.034,.034,.01,30).rotateX(PI/2),0xffea9e,-.039,h,.046)
    arc(group,[[0,.08,0],[.031,.22,0],[.062,.25,0]],.004,cream)
  }
  const liquid=new T.Group()
  group.add(liquid)
  const surface=part(liquid,new T.CylinderGeometry(r-.009,r-.012,.009,48),coffee?0x69371c:juice?0xfcb033:0x8b451b)
  surface.material=surface.material.clone()
  const foam=new T.Group()
  liquid.add(foam)
  for(let j=0;j<6;j++){
    const a=j*PI/3
    ellipse(foam,.024*cos(a),.005,.024*sin(a),.024,.0018,.011,0xffedcb).rotation.y=-a
  }
  ellipse(foam,0,.006,0,.012,.002,.012,0xdf7956)
  for(let i=0;i<32;i++){
    const a=i*2.4,rad=r*.8-.008*sin(i*6.9),w=.001+.003*(i%5)/4
    ellipse(liquid,rad*sin(a),.004,rad*cos(a),w,.0016,w,0xf2c88a)
  }
  function fill(value,flavour){
    liquid.visible=value>.01
    liquid.position.y=.025+(h-.041)*value
    liquid.scale.setScalar(.86+.14*value)
    foam.visible=coffee&&flavour!=='black'
    if(coffee)surface.material.color.setHex(flavour==='rose'?0xd8886a:flavour==='milk'?0xd09558:0x64361d)
  }
  fill(1,'black')
  return {group,fill,liquid}
}
function kettle(){
  const pivot=new T.Group(),pot=new T.Group()
  pivot.add(pot);pot.position.set(.205,-.149,0)
  turn(pot,[[0,0],[.089,.002],[.113,.025],[.112,.106],[.092,.179],[.07,.194],[.07,.205],[0,.205]],green)
  rim(pot,.075,.199,.004,0xe3a653)
  rim(pot,.106,.128,.003,cream)
  ellipse(pot,0,.208,0,.077,.015,.077,green)
  ellipse(pot,0,.23,0,.022,.019,.022,0x904e28)
  arc(pot,[[.087,.168,0],[.149,.173,0],[.166,.108,0],[.153,.047,0],[.105,.043,0]],.015,0x864022)
  arc(pot,[[-.086,.051,0],[-.14,.069,0],[-.164,.132,0],[-.205,.149,0]],.016,green)
  ellipse(pot,-.112,.065,0,.044,.032,.039,green)
  flower(pot,0,.081,.112,1.15)
  return pivot
}
// Right hand, in the same local coordinates as the piece of tableware.
// The four bent fingers pass through the handle and the thumb wraps over it.
function grip(id){
  const hand=new T.Group()
  const skin=0xc88058,shade=0xb96f4e
  const handle=id==='tea'||id==='coffee'
  const snack=id==='bread'||id==='fruit'
  const x=handle?.12:id==='lemonade'?.063:id==='fruit'?.059:.081
  const y=snack?-.057:.064
  const palm=ellipse(hand,x+.051,y-.01,-.012,.058,.046,.049,skin)
  palm.rotation.z=-.41
  arc(hand,[[x+.076,y-.021,-.002],[x+.122,y-.064,.009],[x+.199,y-.127,.04]],.042,skin)
  arc(hand,[[x+.143,y-.083,.021],[x+.203,y-.138,.056],[x+.371,y-.277,.09],[x+.61,y-.48,.16]],.061,cream)
  for(let i=0;i<4;i++){
    const a=x+.145+.003*i
    part(hand,new T.TorusGeometry(.061,.0028,8,40),i===1?0xa3834a:0xf6ddbd,a,y-.082-i*.003,.021+i*.002).rotation.set(1.23,.74,0)
  }
  for(let i=0;i<4;i++){
    const u=x+.002*i,w=y+.018-i*.019
    arc(hand,[[x+.048,w,-.019],[u+.014,w+.006,-.028],[u-.008,w,.003],[u-.006,w-.002,.026],[u+.014,w-.003,.037]],.011,shade)
    ellipse(hand,u+.014,w-.003,.037,.012,.011,.011,skin)
  }
  const tip=x-(handle?.016:.039)
  arc(hand,[[x+.075,y,.018],[x+.044,y+.016,.044],[x+.008,y+.035,.051],[tip,y+.045,.043]],.015,skin)
  ellipse(hand,tip,y+.045,.043,.016,.015,.015,skin)
  ellipse(hand,tip-.002,y+.049,.056,.01,.007,.003,0xe3ac8d).rotation.z=-.36
  return hand
}
function snack(id){
  const g=new T.Group(),fruit=id==='fruit'
  if(fruit){
    ellipse(g,-.013,0,0,.059,.072,.066,0xde6c33)
    ellipse(g,.013,.001,-.005,.058,.07,.069,0xf38c3f)
    arc(g,[[0,.051,0],[.002,.072,0],[-.006,.088,0]],.004,0x68482f)
    ellipse(g,.033,.079,0,.044,.003,.016,0x638034).rotation.z=.24
  }else{
    const loaf=ellipse(g,0,0,0,.151,.067,.073,0xc57529)
    for(let i=-1;i<=1;i++)ellipse(g,.063*i,.056-.005*abs(i),0,.012,.009,.049,0xf2b863).rotation.y=.51
    loaf.rotation.x=.1
  }
  // Cut from the free end of the snack. Leave the grip and the rind intact.
  const bites={value:0}
  g.children.forEach(mesh=>{
    const mat=mesh.material=mesh.material.clone()
    const offset=mesh.position.clone()
    mat.onBeforeCompile=shader=>{
      shader.uniforms.bites=bites
      shader.uniforms.offset={value:offset}
      shader.vertexShader='varying vec3 snackPosition;uniform vec3 offset;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nsnackPosition=position+offset;')
      shader.fragmentShader='varying vec3 snackPosition;uniform float bites;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float radius=${fruit?'.064':'.095'};
        vec3 p=snackPosition;
        float a=length(p-vec3(${fruit?'-.080':'-.162'},.027,.023))-radius;
        float b=length(p-vec3(${fruit?'-.049':'-.094'},-.016,-.015))-radius;
        float edge=bites>1.5?min(a,b):a;
        if(bites>.5 && edge<0.)discard;
        if(bites>.5 && (edge<.007||!gl_FrontFacing))diffuseColor.rgb=vec3(.94,.62,.24);
      `)
    }
  })
  return {group:g,fill(v){g.visible=v>0;bites.value=Math.round((1-v)*3)}}
}
export function service(view,spread){
  const {camera,scene}=view
  const plate=cup('coffee')
  spread.include('coffee',plate.group,.75,.16)
  const station=new T.Group()
  station.position.set(9,height(9,16)+.978,16.53)
  const vessel=cup('coffee')
  station.add(vessel.group)
  turn(station,[[0,0],[.113,0],[.146,.017],[.141,.02],[.078,.004],[0,.004]],cream)
  rim(station,.135,.018,.002,green)
  vessel.group.position.y=.007
  const pot=kettle()
  station.add(pot)
  const pour=part(station,new T.CylinderGeometry(1,1,1,10),0x884323)
  const hand=new T.Group()
  const servings={coffee:cup('coffee'),lemonade:cup('lemonade'),tea:cup('tea'),bread:snack('bread'),fruit:snack('fruit')}
  for(const [id,serving] of Object.entries(servings)){
    serving.support=grip(id)
  }
  const steam=new T.Group()
  const steamGeo=new T.PlaneGeometry(.013,.015)
  const sprite=document.createElement('canvas')
  sprite.width=sprite.height=64
  const ctx=sprite.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32)
  grad.addColorStop(0,'#fffef2');grad.addColorStop(1,'#fffef200')
  ctx.fillStyle=grad;ctx.fillRect(0,0,64,64)
  const mist=new T.CanvasTexture(sprite)
  for(let i=0;i<20;i++){
    const wisp=new T.Mesh(steamGeo,new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:mist,side:T.DoubleSide}))
    steam.add(wisp)
  }
  station.visible=hand.visible=false
  scene.add(station,hand)
  const stain=new T.MeshBasicMaterial({map:mist,transparent:true,color:0x291709,opacity:.86,depthWrite:false})
  function shadow(x,z,width){
    const s=new T.Mesh(new T.PlaneGeometry(width,width*.79).rotateX(-PI/2),stain)
    s.position.set(x,.001,z)
    station.add(s)
    return s
  }
  const potShade=shadow(.315,-.019,.49)
  shadow(.019,-.015,.51)
  let clock=0,start=-1,level=0,spout=0,nextSound=0,flavour='black',treat='',swallow=-1,portions=3,due=false
  function brew(kind){
    flavour=kind;level=0;spout=0
    station.visible=true
    station.add(steam)
    steam.position.set(0,.14,0)
    vessel.fill(0,kind)
  }
  function pouring(dt,on){
    spout=clamp(spout+dt*(on?3.4:-3.4))
    const tilt=ease(0,1,spout)
    pot.rotation.z=tilt*.96
    pot.position.set(.114-.102*tilt,.15+.114*tilt,0)
    potShade.scale.setScalar(1-.63*tilt)
    if(on&&tilt>.3&&level<1){
      level=clamp(level+dt*.55*tilt)
      if(clock>nextSound){gardenSound.cue('pour',level);nextSound=clock+.22}
    }
    vessel.fill(level,level>.75?flavour:'black')
    pour.visible=on&&tilt>.3&&level<1
    const low=vessel.liquid.position.y+.007
    pour.scale.set(.008*tilt,pot.position.y-low,.008*tilt)
    pour.position.set(pot.position.x,(low+pot.position.y)*.5,0)
    return level
  }
  function hold(id,n,kind){
    treat=id;start=clock;swallow=-1;portions=n;due=false
    if(id==='coffee')flavour=kind
    hand.clear()
    hand.visible=true
    hand.add(servings[id].group,servings[id].support)
    servings[id].fill(n/3,kind)
    if(id==='tea'||id==='coffee'){
      hand.add(steam);steam.position.set(0,.133,0)
    }
  }
  function drink(){
    if(swallow>=0)return
    swallow=clock;due=true
  }
  function update(dt,mode,reduce,consume){
    clock+=dt
    const drinking=mode==='taste'
    station.visible=mode==='brew'
    hand.visible=drinking
    if(!station.visible&&!drinking)return
    if(drinking){
      const age=swallow<0?0:clock-swallow
      const bite=treat==='bread'||treat==='fruit'
      const lift=ease(0,.6,age)*ease(1.48,.88,age)
      const appear=ease(0,.55,clock-start)
      const distance=.49-lift*.21
      const scale=Math.tan(camera.fov*PI/360)*distance*min(1,camera.aspect)
      const side=reduce?0:.012*sin(clock*1.5)
      hand.position.set(scale*(.36-lift*.36+side),scale*(-.49+(bite?.12:0)+lift*.12-(1-appear)*1.2),-distance)
      hand.position.applyQuaternion(camera.quaternion).add(camera.position)
      hand.scale.setScalar(scale*(2.3+lift*2.9))
      hand.rotation.set((bite?.28:.22)+lift*(bite?.2:.88),-.25,.05+side)
      hand.quaternion.premultiply(camera.quaternion)
      const part=servings[treat]
      if(part.liquid)part.liquid.rotation.x=-.22*lift
      if(age>=.62&&due){
        due=false
        gardenSound.cue(bite?'bite':'sip')
        portions--
        part.fill(portions/3,flavour)
      }
      if(age>=1.43){
        swallow=-1
        consume(portions)
      }
    }
    for(let i=0;i<steam.children.length;i++){
      const w=steam.children[i],a=(clock*.67+i/20)%1
      w.position.set(.018*sin(i*2+clock*2+a*4)+a*.025,.16*a,.018*cos(i*3))
      w.scale.setScalar(1.9+4*a)
      w.material.opacity=.12*sin(a*PI)*(station.visible?level:1)
    }
  }
  return {brew,pouring,update,hold,drink,plate,
    get left(){return portions},get taking(){return swallow>=0},get flavour(){return flavour}}
}

import * as T from 'three'
import {fieldNotes} from './guides.js'
import {activities} from './play.js'
import {makeKite} from './kite.js'
import {makeCanoe} from './canoe.js'
import {createActors} from './actors.js'
import {benches,waterY} from './terrain.js'
import {outings} from './outings.js'
import {makeMoments} from './moments.js'
import {createView} from './light.js'
import {terrain,clamp,ease,sin,cos,PI,abs,hypot,max,min,lake} from './terrain.js'
import {nursery} from './plants.js'
import {places} from './places.js'
import {pool} from './pool.js'
import {life} from './life.js'
import {drawMap} from './map.js'

const $=id=>document.getElementById(id)
const canvas=$('world')
const sound=window.gardenSound, peers=window.gardenPeers
const touch=matchMedia('(pointer:coarse)').matches
const style=document.createElement('style')
style.textContent=['display','italic','sans'].map((type,i)=>'@font-face{font-family:'+['Garden','GardenItalic','GardenSans'][i]+';src:url('+ART[type]+') format("woff2");font-display:swap}').join('')
document.head.appendChild(style)
$('cover').style.backgroundImage='url('+ART.ref13+')'
$('flower').innerHTML=Array.from({length:10},(_,i)=>'<ellipse cx="16" cy="8" rx="2.4" ry="6.5" transform="rotate('+i*36+' 16 16)"/>').join('')
let muted=false,playing=false,hidden=false,page='',fading=false
let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const player={x:0,z:24.85,yaw:0,pitch:.067,sitting:false}
const sites=[
 {name:'Rose Walk',x:0,z:16,r:3,arrival:[0,18.7,0,.09],action:'Brush the roses',prints:[13,5,1]},
 {name:'Tea Terrace',x:0,z:-9.5,r:3.6,arrival:[0,-6.45,0,-.064],action:'Sit down for tea',prints:[12,14,8]},
 {name:'Bell Court',x:-19,z:-6,r:4.2,arrival:[-19,-2.18,0,.22],action:'Play the wind chimes',prints:[2,4]},
 {name:'Poppy Hill',x:-18,z:15,r:4.2,arrival:[-18,16.8,.26,.18],action:'Call the butterflies',prints:[11,6,7]},
 {name:'Maple Falls',x:20,z:5,r:3.15,arrival:[20,4.45,0,-.035],action:'Skip a stone',prints:[9]},
 {name:'Lantern Grove',x:19,z:15,r:3.55,arrival:[19,17.96,0,.07],action:'Sit with the fireflies',prints:[10,3]},
 {name:'Picnic Café',x:9,z:16,r:4.55,arrival:[9,19.93,0,-.158],action:'Browse the café'},
 {name:'Willow Lake',x:39,z:14.6,r:3.05,arrival:[39,17,0,-.13],action:'Sit by the water'},
 {name:'Kite Hill',x:-31,z:14,r:4.5,arrival:[-31,14,1.57,.19],action:'Fly a kite'},
 {name:'Canoe',x:44,z:13,r:3.25,arrival:[44,14.6,0,-.32],action:'Take the canoe'}
]
let collected=new Set()
try{collected=new Set(JSON.parse(localStorage.getItem('rarepark-prints-1')||'[]').filter(n=>!!sites[n]?.prints))}catch{}
let toastTimer,placeTimer,locationId=-1
function notice(text,ms=3200){
  $('toast').textContent=text
  $('toast').style.opacity=1
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('toast').style.opacity=0,ms)
}
function namePlace(i){
  if(i===locationId)return
  locationId=i
  if(i<0){$('place').style.opacity=0;return}
  $('place').textContent=sites[i].name
  $('place').style.opacity=1
  clearTimeout(placeTimer)
  placeTimer=setTimeout(()=>$('place').style.opacity=0,5000)
}
function remember(i){
  if(i<0||i>5||collected.has(i))return
  collected.add(i)
  try{localStorage.setItem('rarepark-prints-1',JSON.stringify([...collected]))}catch{}
  notice(collected.size===6?'The album is complete. All 14 prints are yours.':sites[i].name+' added to your album')
}
function speaker(){
 const waves=muted?'<path d="M16 9l6 6m-6 0 6-6"/>':'<path d="M15 8a6 6 0 010 8m3-11a10 10 0 010 14"/>'
 $('sound').innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z"/>'+waves+'</svg>'
 $('sound').setAttribute('aria-label',muted?'Enable garden sounds':'Mute garden sounds')
 $('sound').onclick=()=>{
   muted=!muted
   sound.mute(muted)
   speaker()
 }
}
speaker()
async function run(){
 const view=await createView(canvas)
 await Promise.all(['GardenItalic','GardenSans'].map(name=>document.fonts.load('16px '+name)))
 const {camera,time,breeze,focus}=view
 terrain(view)
 const plants=nursery(view)
 plants.garden()
 const world=places(view,plants)
 plants.finish()
 const flow=pool(view)
 const air=life(view,world,sites)
 const kite=makeKite(T,view.scene)
 const canoe=makeCanoe(T,view.scene,view.textures)
 const actors=await createActors(T,view.scene,world)
 const moments=makeMoments({canvas,view,player,location:()=>canoe.active?'Willow Lake':sites[locationId]?.name||'The Long Afternoon',travel,notice,openPanel,closePanel,extra:()=>[returnPoint?[returnPoint.x,returnPoint.z]:null,canoe.active,kite.active,third]})
 const free=()=>!player.sitting&&!canoe.active&&!kite.active&&!keysOpen
 const notes=fieldNotes({sites,travel,visit,openPanel,closePanel,touch})
 const picnic=outings(T,{view,world,plants,player,sites,travel,notice,openPanel,closePanel,free,rest,notes,taste:(...args)=>play.taste(...args)})
 const play=activities({view,world,plants,player,actors,picnic,notes,touch,release,openPanel,notice,remember})
 let third=true,looking=false,deerName='',nearestAnimal=null,seat=benches[1],helm=0,stroking=0
 let lastAnimal=''
 function store(){
   try{localStorage.setItem('rarepark-visit-2',JSON.stringify({third,looking,deerName,levels:sound.levels}))}catch{}
 }
 try{
   const saved=JSON.parse(localStorage.getItem('rarepark-visit-2')||'{}')
   third=saved.third??true
   looking=!!saved.looking
   deerName=String(saved.deerName||'').slice(0,20)
   for(const key of Object.keys(sound.levels))if(Number.isFinite(saved.levels?.[key]))sound.levels[key]=clamp(saved.levels[key])
 }catch{}
 $('dragStyle').value=looking?'look':'grab'
 $('dragStyle').onchange=()=>{looking=$('dragStyle').value==='look';store()}
 for(const [id,label] of Object.entries({music:'Willow Light · Music',birds:'Garden birds',water:'Water',breeze:'Breeze',steps:'Footsteps'})){
   const slider=document.createElement('label')
   slider.className='row';slider.textContent=label
   const range=document.createElement('input')
   range.type='range';range.min=0;range.max=100;range.value=Math.round(sound.levels[id]*100)
   range.setAttribute('aria-label',label)
   range.oninput=()=>{sound.levels[id]=range.valueAsNumber*.01;store()}
   slider.append(range);$('mix').append(slider)
 }
 function viewLabel(){
   $('person').title=(third?'First person':'Show character')+' (C)'
   $('person').setAttribute('aria-label',$('person').title)
   $('person').setAttribute('aria-pressed',String(third))
   $('toggleView').textContent=third?'First person':'Show character'
 }
 viewLabel()
 $('toggleView').onclick=$('person').onclick=()=>{
   if(animalView){third=true;animalView=0;visiting=null}
   else third=!third
   viewLabel();store()
   if(page)closePanel()
   if(!free())notice('View changes when you stand up.')
 }
 $('pack').onclick=()=>openPanel('bag')
 $('snap').onclick=()=>moments.capture()
 $('hideTools').onclick=()=>{closePanel();hidden=true;updateHUD()}
 document.querySelector('[data-page="friends"]').hidden=!location.search.includes('garden=')
 const wildlife={dog:'Dog',deer:'Roe deer',hare:'Rabbits',cat:'Cat',fox:'Fox'}
 function viewpoint(x,z,distance,preferred=0){
   for(const radius of [distance,distance*.7,1.2,.75]){
     for(let i=0;i<16;i++){
       const yaw=preferred+Math.ceil(i/2)*(i%2?-1:1)*PI/8
       const u=x+radius*sin(yaw),v=z+radius*cos(yaw)
       if(!world.allowed(u,v)||!world.allowed((u+x)/2,(v+z)/2)||lake(u,v)<8.45)continue
       return [u,v,yaw,Math.atan2(world.floor(x,z)-world.floor(u,v)-1.08,radius)]
     }
   }
   return null
 }
 function visit(species){
    const a=species==='deer'?actors.deer:actors.nearest(species,player.x,player.z)
    if(!a)return
    const pose=viewpoint(a.x,a.z,species==='deer'?2.85:species==='hare'||species==='cat'?1.88:2.32)
    if(!pose)return
    actors.greet(a)
    travel(pose)
    animalView=Infinity;visiting=a
 }
 for(const [species,name] of Object.entries(wildlife)){
   const b=document.createElement('button')
   b.textContent=name;b.onclick=()=>visit(species)
   $('wild').append(b)
 }
 let animalView=0,visiting=null,atRest=0
 function pet(){
   const a=nearestAnimal
   if(!a||page||fading)return
   if(a.rig.stroke){play.care(a);return}
   const msg=actors.pet(a)
   if(a.species==='fox')notes.say('watch',1,'He always stops to listen before he moves. Let’s give him the path and watch which way he goes.',[],true,7)
   if(a.species==='hare')notes.say('watch',1,'Look at those ears! If you want to find the others, check the long grass between the poppies and Kite Hill.',[],true,7)
   if(a===actors.deer&&!deerName){
     $('deerName').value=deerName
     $('deerIntro').textContent=deerName?deerName+' comes closer when you sit quietly. You can change the name here.':'Give this deer a name to remember it by. Sit quietly by the lake and it may come over.'
     openPanel('nameDeer')
   }else if(msg)notice(a===actors.deer?deerName+' looks up when you come near.':msg)
   if(free()){
     animalView=Infinity;visiting=a
     resetView(Math.atan2(player.x-a.x,player.z-a.z),Math.atan2(-1.03,max(.65,hypot(player.x-a.x,player.z-a.z))))
   }
   prompt()
 }
 $('pet').onclick=pet
 $('giveName').onsubmit=e=>{
   e.preventDefault()
   const n=$('deerName').value.trim()
   if(!n)return
   deerName=n;store();closePanel();notice('Wave to call '+n+' from the map'+(touch?'.':' or press Q.'))
 }
 $('callDeer').onclick=()=>{closePanel();wave()}
 $('rename').onclick=()=>{
   $('deerName').value=deerName
   $('deerIntro').textContent='The name you choose stays in this browser.'
   openPanel('nameDeer')
 }
 function wake(){
   atRest=performance.now()+7000
   document.body.classList.remove('still')
 }
 const pressed=new Set()
 let meadowTime=-34
 let walking=0,phase=0,clock=0,last=performance.now(),zoom=false
 let joyX=0,joyZ=0,stickId=null,drag=null,near=-1,returnPoint=null,keysOpen=false,noteCount=0
 let orientation=null,lastPrompt=null,centers=[],nextMap=0,albumSite=0,frameId=0
 let speedX=0,speedZ=0,followDistance=null
 let eyeY=world.floor(player.x,player.z)+1.45
 let scale=1,frames=0,elapsed=0,lastFriends=''
 function release(){
   pressed.clear()
   stickId=null;joyX=joyZ=0
   $('nub').style.transform=''
   drag=null;zoom=false
   speedX=speedZ=helm=stroking=0
 }
 function updateHUD(){
   $('hud').hidden=!playing||hidden||!!page
   $('sound').hidden=hidden||!!page
 }
 function resetView(yaw,pitch){
   orientation={yaw:player.yaw+Math.atan2(sin(yaw-player.yaw),cos(yaw-player.yaw)),pitch}
 }
 let recording=false,loopStart=0,pattern=[],loopTimer
 function ring(i,local=true,replay=false){
   sound.chime(i)
   air.strike(i)
   const b=$('keys').children[i]
   b.classList.add('hit')
   setTimeout(()=>b.classList.remove('hit'),290)
   if(local){
     peers.chime(i);remember(2);noteCount++
     if(recording&&!replay){
       if(!pattern.length)loopStart=performance.now()
       pattern.push([i,performance.now()-loopStart])
       if(pattern.length===24)finishPhrase()
     }
   }
 }
 peers.onChime=i=>ring(i,false)
 for(let i=0;i<6;i++){
   const b=document.createElement('button')
   b.textContent=String(i+1)
   b.setAttribute('aria-label','Play chime '+(i+1))
   b.onclick=()=>ring(i)
   $('keys').appendChild(b)
 }
 const record=document.createElement('button')
 record.className='leave'
 record.textContent='Record'
 $('keys').appendChild(record)
 function cancelLoop(){
   clearTimeout(loopTimer)
   pattern=[]
   recording=false
   record.textContent='Record'
 }
 function finishPhrase(){
   clearTimeout(loopTimer)
   if(!pattern.length){cancelLoop();return}
   recording=false
   record.textContent='Stop loop'
   const duration=max(1400,pattern.at(-1)[1]+740)
   let step=0
   function echo(){
     const [i,at]=pattern[step]
     ring(i,true,true)
     step=(step+1)%pattern.length
     const next=step===0?duration:pattern[step][1]
     loopTimer=setTimeout(echo,max(55,next-at))
   }
   loopTimer=setTimeout(echo,490)
 }
 record.onclick=()=>{
   if(recording){finishPhrase();return}
   if(pattern.length){cancelLoop();return}
   recording=true
   record.textContent='Loop'
   notice('Play a phrase, then tap Loop to hear it repeat.')
   loopTimer=setTimeout(finishPhrase,15000)
 }
 const done=document.createElement('button')
 done.className='leave';done.textContent='Done'
 done.onclick=()=>setKeys(false)
 $('keys').appendChild(done)
 function setKeys(on){
   keysOpen=on
   if(!on)cancelLoop()
   $('keys').hidden=!on
   if(on){
     player.x=-19;player.z=-2.4
     resetView(0,.19)
     if(!noteCount)notice(touch?'Tap the numbers to play.':'Play a melody with the 1–6 keys.')
   }
   prompt()
 }
 function stand(){
   player.sitting=false
   if(returnPoint)Object.assign(player,returnPoint)
   returnPoint=null
   orientation=null
 }
 function rest(x,z,yaw,pitch){
   returnPoint={x:player.x,z:player.z}
   player.sitting=true
   Object.assign(player,{x,z})
   resetView(yaw,pitch)
   release()
 }
 function sit(i){
   returnPoint={x:player.x,z:player.z}
   const s=player.x<sites[i].x?-1:1
   player.sitting=true
   if(i===1){
     player.x=2*s;player.z=-9.46
     orientation=null
     player.yaw=s*(PI-.78);player.pitch=-.13
   }else{
     player.x=19+2.17*s;player.z=15
     resetView(s*1.44,.085)
     air.glow()
   }
 }
 function interact(){
   if(fading||page||!playing)return
   if(keysOpen){setKeys(false);return}
   if(kite.active){kite.release();release();resetView(PI/2,.02);prompt();return}
   if(canoe.active){travel(sites[9].arrival);return}
   if(player.sitting){stand();prompt();return}
   if(picnic.nearby()){picnic.sit();prompt();return}
   if(near<0){if(nearestAnimal)pet();return}
   if(near===6){play.shop();return}
   if(near===7){rest(...seat,-.065);notes.mark('lake')}
   if(near===8){
     actors.cancelCall();release();Object.assign(player,{x:-31,z:14});resetView(PI/2,.44);kite.launch()
     notice(touch?'Steer with the stick or drag the sky.':'Steer with A and D, or drag the sky.')
   }
   if(near===9){
     actors.cancelCall();release();Object.assign(player,{yaw:.31,pitch:-.055});orientation=null;canoe.launch(player)
     notice(touch?'Use the stick to paddle. Let go to drift.':'Paddle with W A S D. Let go to drift.')
   }
   if(near===0){play.arch();return}
   if(near===1||near===5)sit(near)
   if(near===1){remember(1);play.taste('tea');return}
   if(near===2){setKeys(true);return}
   if(near===3){meadowTime=time.value;resetView(Math.atan2(player.x+18,player.z-15),.21);air.butterflies()}
   if(near===4){resetView(Math.atan2(player.x-20,player.z+2),-.098);flow.skip()}
   remember(near)
   prompt()
 }
 $('prompt').onclick=interact
 function prompt(){
   const message=keysOpen?'':canoe.active?'Return to shore':kite.active?'Reel in kite':player.sitting?'Stand up':picnic.nearby()?'Sit at picnic':near>=0?sites[near].action:''
   if(lastPrompt!==message){
     lastPrompt=message
     $('prompt').hidden=!message
     $('prompt').innerHTML='<kbd>E</kbd> '+message
     if(message)$('guide').hidden=true
   }
   const a=visiting&&hypot(visiting.x-player.x,visiting.z-player.z)<3.26?visiting:actors.nearest(null,player.x,player.z)
   nearestAnimal=!keysOpen&&!canoe.active&&!kite.active&&a&&hypot(player.x-a.x,player.z-a.z)<3.26?a:null
   const label=!nearestAnimal?'':a===actors.deer?(deerName?'Visit '+deerName:'Name the deer'):
     ({dog:'Pet Biscuit',cat:'Pet Pip',deer:'Greet deer',fox:'Watch fox',hare:'Watch rabbit'})[a.species]
   if(label!==lastAnimal){
     lastAnimal=label
     $('pet').hidden=!label
     $('pet').innerHTML='<kbd>F</kbd> '
     $('pet').append(label)
     if(label)$('guide').hidden=true
   }
 }
 function travel(arrival,sitting=false){
   if(fading)return
   play.end();notes.hide()
   fading=true
   actors.cancelCall();visiting=null
   clearTimeout(toastTimer);$('toast').style.opacity=0
   clearTimeout(placeTimer);$('place').style.opacity=0
   closePanel();release();stand();setKeys(false)
   kite.release();canoe.release();animalView=0;meadowTime=-34
   $('veil').style.opacity=1
   setTimeout(()=>{
     const [x,z,yaw,pitch]=third&&arrival===sites[6].arrival?[7.78,19.95,-.06,-.067]:
      third&&arrival===sites[7].arrival?[39,17,.05,.08]:arrival
     Object.assign(player,{x,z,yaw,pitch,sitting})
     if(sitting){
       const ground=arrival[4]||viewpoint(x,z,2.2,yaw)||[39,17]
       returnPoint={x:ground[0],z:ground[1]}
     }
     if(arrival[5])canoe.launch(player,true)
     if(arrival[6])kite.launch()
     if(typeof arrival[7]==='boolean'){third=arrival[7];viewLabel()}
     eyeY=canoe.active?waterY+.93:world.floor(x,z)+(sitting?1.12:1.52)
     locationId=-1
     followDistance=null
     $('veil').style.opacity=0
     fading=false
     near=-1;nearestAnimal=null
     if(notes.party){
       if(arrival===sites[7].arrival){rest(...benches[1],-.065)}
       else notes.party=false
     }
   },335)
 }
 function look(dx,dy){
   orientation=null
   const rate=(touch?3.25:2.42)/max(500,innerHeight)*(zoom?.48:1)
   player.yaw+=dx*rate*(looking?-1:1)
   player.pitch=clamp(player.pitch+dy*rate*(looking?-1:1),-1.31,1.26)
 }
 canvas.onpointerdown=e=>{
   if(hidden&&touch){hidden=false;updateHUD();return}
   if(!playing||page||drag||fading)return
   if(play.active){play.down(e);return}
   canvas.setPointerCapture(e.pointerId)
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY}
 }
 canvas.onpointermove=e=>{
   if(play.active){play.move(e);return}
   if(e.pointerId!==drag?.id)return
   look(e.clientX-drag.x,e.clientY-drag.y)
   drag.x=e.clientX;drag.y=e.clientY
 }
 canvas.onpointerup=e=>{
   play.up(e)
   if(e.pointerId!==drag?.id||hypot(e.clientX-drag.startX,e.clientY-drag.startY)>7)return
   if(picnic.tap(e.clientX,e.clientY))return
   if(keysOpen||canoe.active||kite.active)return
   const ray=new T.Raycaster()
   ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
   for(const a of actors.animals){
     if(hypot(a.x-player.x,a.z-player.z)<4.6&&ray.intersectObject(a.rig.root,true).length){
       nearestAnimal=a;pet();return
     }
   }
   if(player.sitting)return
   if(near===0||near===6){
     const hit=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),-16),new T.Vector3())
     if(hit&&abs(hit.x-sites[near].x)<2.33&&hit.y<world.floor(sites[near].x,16)+4.45)interact()
   }
 }
 canvas.onlostpointercapture=e=>{play.up(e);if(e.pointerId===drag?.id)drag=null}
 function joystick(e){
   const box=$('stick').getBoundingClientRect()
   const dx=e.clientX-box.left-box.width/2,dy=e.clientY-box.top-box.height/2
   const distance=max(33,hypot(dx,dy))
   joyX=dx/distance;joyZ=dy/distance
   $('nub').style.transform='translate('+joyX*28+'px,'+joyZ*28+'px)'
 }
 $('stick').onpointerdown=e=>{
   stickId=e.pointerId
   $('stick').setPointerCapture(e.pointerId)
   joystick(e)
 }
 $('stick').onpointermove=e=>{if(e.pointerId===stickId)joystick(e)}
 $('stick').onlostpointercapture=()=>{stickId=null;joyX=joyZ=0;$('nub').style.transform=''}
 function xAtLake(){return player.x>24&&lake(player.x,player.z)<17}
 function walk(dt){
   const forward=Number(pressed.has('KeyW')||pressed.has('ArrowUp'))-Number(pressed.has('KeyS')||pressed.has('ArrowDown'))-joyZ
   const across=Number(pressed.has('KeyD'))-Number(pressed.has('KeyA'))+joyX
   const turn=Number(pressed.has('ArrowLeft'))-Number(pressed.has('ArrowRight'))
   if(turn){orientation=null;player.yaw+=turn*dt*1.57}
   if(orientation){
     const f=reduced?1:1-Math.exp(-dt*5)
     player.yaw+=(orientation.yaw-player.yaw)*f
     player.pitch+=(orientation.pitch-player.pitch)*f
   }
   const len=hypot(forward,across)
   if(kite.active||canoe.active){
     helm=clamp(across,-1,1);stroking=clamp(forward,-1,1)
     walking=speedX=speedZ=0
     if(kite.active)player.pitch=clamp(player.pitch+forward*dt*.53,.14,.95)
     namePlace(kite.active?8:7);prompt()
     return
   }
   if(len>.08){
     animalView=0;visiting=null
     if(player.sitting)stand()
     meadowTime=-34
     if(keysOpen)setKeys(false)
   }
   const pace=(pressed.has('ShiftLeft')||pressed.has('ShiftRight')?3.07:1.79)/max(1,len)
   const ux=(across*cos(player.yaw)-forward*sin(player.yaw))*pace
   const uz=(-across*sin(player.yaw)-forward*cos(player.yaw))*pace
   const f=1-Math.exp(-dt*13)
   speedX+=(ux-speedX)*f;speedZ+=(uz-speedZ)*f
   const dx=speedX*dt,dz=speedZ*dt
   if(!player.sitting&&!keysOpen){
     if(world.allowed(player.x+dx,player.z))player.x+=dx
     if(world.allowed(player.x,player.z+dz))player.z+=dz
   }
   walking=clamp(hypot(speedX,speedZ)/2.7)
   phase+=dt*(6+walking*3)*walking
   const distance=sites.map(s=>hypot(s.x-player.x,s.z-player.z))
   const reach=benches.map(([x,z])=>hypot(x-player.x,z-player.z))
   distance[7]=min(...reach);seat=benches[reach.indexOf(distance[7])]
   const i=distance.indexOf(min(...distance))
   namePlace(distance[i]<sites[i].r+2.5?i:xAtLake() ?7:-1)
   near=distance[i]<sites[i].r?i:-1
   if(near===5&&player.sitting&&time.value%15<dt)air.glow()
   prompt()
 }
 function simulate(dt){
   clock+=dt
   time.value+=dt*(reduced?.52:1)
   if(playing&&!page&&!fading&&!play.active)walk(dt)
   else walking=0
   const gust=.43+.17*sin(.58*time.value)+.12*sin(1.08*time.value)
   breeze.value=reduced?.07:gust
   canoe.update(dt,time.value,player,stroking,helm)
   kite.update(dt,time.value,breeze.value,player,helm)
   const {x,z,yaw,pitch,sitting}=player
   const meadowAge=time.value-meadowTime
   const lower=reduced?0:ease(0,1.42,meadowAge)*ease(15,12.6,meadowAge)
   const offset=playing?(sitting?1.12:1.54-.66*lower):1.39
   focus.value=lower*.27
   const y=canoe.active?waterY+.93:world.floor(x,z)+offset
   animalView=max(0,animalView-dt)
   const follow=third&&playing&&!play.active&&free()&&!zoom&&!animalView&&lower<.05
   let reach=0,camPitch=pitch
   const shoulder=.215*min(1,camera.aspect)
   if(follow){
      camPitch=clamp(pitch-.26,-.9,.43)
      const span=4.1*cos(camPitch)
      let clearance=span
      for(let r=.12;r<=span+.12;r+=.12){
        const cx=x+(sin(yaw)+shoulder*cos(yaw))*r,cz=z+(cos(yaw)-shoulder*sin(yaw))*r
        if(world.blocksView(cx,cz)){clearance=max(0,r-.12);break}
      }
      // Pull in against a wall, then ease out without switching camera modes.
      if(followDistance===null||clearance<followDistance)followDistance=clearance
      else followDistance+=(clearance-followDistance)*(1-Math.exp(-dt*6))
      reach=followDistance
   }else followDistance=null
   eyeY+=(y-eyeY)*(1-Math.exp(-dt*7))
   const bob=reduced?0:.022*sin(phase)*walking
   actors.update(playing&&!page?dt:0,player,reach>.58,speedX,speedZ)
   if(reach>0){
     const cx=x+(sin(yaw)+shoulder*cos(yaw))*reach,cz=z+(cos(yaw)-shoulder*sin(yaw))*reach
     const wide=ease(.5,2.6,reach)
     const aim=eyeY-.44*wide
     camPitch=pitch+(camPitch-pitch)*wide
     const cy=max(aim-reach*Math.tan(camPitch),world.floor(cx,cz)+.63,waterY+.63)
     camera.position.set(cx,cy,cz)
     camPitch=Math.atan2(aim-cy,reach)
   }else camera.position.set(x,eyeY+bob,z)
   camera.rotation.set(reach>0?camPitch:pitch,yaw+(playing||reduced?0:.013*sin(time.value*.22)),0,'YXZ')
   const targetFov=(playing?(zoom?32:60):51)+clamp(1-camera.aspect,0,.6)*38
   camera.fov+=(targetFov-camera.fov)*(1-Math.exp(-dt*7))
   camera.updateProjectionMatrix()
   if(playing){
     peers.update(player)
     sound.update({shore:ease(17,8,lake(x,z)),fall:ease(16,4,hypot(x-20,z+9)),pan:clamp(((20-x)*cos(yaw)+(z+9)*sin(yaw))/12,-1,1),wind:gust,steps:walking,night:ease(9,1,hypot(19-x,15-z))*.73})
   }
   play.update(page||fading?0:dt,reduced)
   if(playing&&!fading&&!page)notes.update(dt,near,play.active,nearestAnimal)
   air.update();flow()
 }
 function tick(now){
   const delta=(now-last)/1000
   last=now
   const dt=clamp(delta,0,.09)
   simulate(dt)
   if(playing&&!page&&!play.active&&$('chat').hidden&&(player.sitting||canoe.active)&&!walking&&!helm&&!stroking&&!drag&&now>atRest)document.body.classList.add('still')
   if(!page||now>=nextMap){
     if(page==='mapPage')centers=drawMap($('map'),sites,player,peers.list,actors.animals)
     if(page==='friends')friends()
     view.render()
     nextMap=now+230
   }
   if(!page&&clock>2&&delta<.55){
     frames++;elapsed+=delta
     if(elapsed>=3.5){
       if(frames/elapsed<25&&scale>.69&&innerWidth*innerHeight*devicePixelRatio**2>980000){scale=max(.68,scale*.84);view.resize(scale)}
       elapsed=0;frames=0
     }
   }
   requestAnimationFrame(tick)
 }
 function openPanel(name){
   if(!playing||fading)return
   if(page===name){closePanel();return}
   play.end()
   release()
   page=name
   $('dialog').hidden=false
   for(const el of document.querySelectorAll('#panel > section'))el.hidden=el.id!==page
   for(const b of document.querySelectorAll('#tabs button[data-page]'))b.classList.toggle('active',b.dataset.page===(['moments','viewer'].includes(page)?'album':page))
   $('panel').scrollTop=0
   if(page==='mapPage'){
     centers=drawMap($('map'),sites,player,peers.list,actors.animals)
     $('familiar').hidden=!deerName||canoe.active||kite.active
     $('callDeer').textContent='Call '+deerName
   }
   if(page==='album')album()
   if(page==='moments')moments.show()
   if(page==='bag')picnic.show()
   if(page==='notebook')notes.show()
   if(page==='friends'){lastFriends='';friends()}
   updateHUD()
   $('close').focus({preventScroll:true})
 }
 function closePanel(){
   page=''
   $('dialog').hidden=true
   updateHUD()
   document.activeElement?.blur()
 }
 $('dialog').onclick=e=>{if(e.target===$('dialog'))closePanel()}
 $('close').onclick=closePanel
 for(const b of document.querySelectorAll('[data-page]'))b.onclick=()=>openPanel(b.dataset.page)
 $('atlas').onclick=()=>openPanel('mapPage')
 $('menu').onclick=()=>openPanel('controls')
 $('book').onclick=()=>openPanel('album')
 $('map').onclick=e=>{
   const box=$('map').getBoundingClientRect()
   const dx=(e.clientX-box.left)*1200/box.width,dy=(e.clientY-box.top)*1000/box.height
   const labels=centers.findIndex(({x,y,hitWidth})=>abs(dx-x)<hitWidth&&abs(dy-y)<27)
   const i=labels>=0?labels:centers.findIndex(({x,y,hitWidth,hitHeight})=>abs(dx-x)<hitWidth&&dy>y-hitHeight&&dy<y+32)
   if(i>=0)travel(sites[i].arrival)
 }
 function album(){
   $('prints').replaceChildren()
   sites.slice(0,6).forEach((s,i)=>{
     const item=document.createElement('button')
     item.className='print'
     if(collected.has(i)){
       const photo=document.createElement('img')
       photo.src=ART['ref'+s.prints[0]]
       photo.alt=''
       item.appendChild(photo)
       item.onclick=()=>{albumSite=i;frameId=0;showPrint();openPanel('viewer')}
     }else{
       item.disabled=true
       item.innerHTML='<div class="blank"><svg viewBox="0 0 32 32">'+$('flower').innerHTML+'</svg></div>'
     }
     item.append(s.name)
     $('prints').appendChild(item)
   })
   $('albumHint').textContent=collected.size===6?'All fourteen prints found.':'Try the activity at each place to find its prints.'
 }
 function showPrint(step=0){
   const s=sites[albumSite]
   frameId=(frameId+step+s.prints.length)%s.prints.length
   $('photo').src=ART['ref'+s.prints[frameId]]
   $('photo').alt=s.name+' print '+(frameId+1)
   $('caption').textContent=s.name
   $('paging').hidden=s.prints.length<2
   $('count').textContent=(frameId+1)+' / '+s.prints.length
 }
 $('backToAlbum').onclick=()=>openPanel('album')
 $('prev').onclick=()=>showPrint(-1)
 $('next').onclick=()=>showPrint(1)
 function friends(){
   const list=peers.list.map(g=>g.name).join(', ')
   const key=[peers.connected,peers.full,peers.invite,list].join('_')
   if(lastFriends===key)return
   lastFriends=key
   const group=$('group')
   if(peers.full){group.innerHTML='<p>All 16 places in this garden are taken. You’ll join when a space opens up.</p>';return}
   if(!peers.connected){
     group.innerHTML=location.search.includes('garden=')?'<p>Connecting to the garden host…</p>':'<p>For a shared walk, run <b>gather.py</b> with Python 3 alongside <b>garden.html</b>. Open the first address it prints, then share the invitation with friends on your Wi-Fi.</p><p>Keep the host running while you visit. Friends appear as floating lights, and everyone can play the chimes together.</p>'
     return
   }
   if(!peers.invite){
     group.innerHTML='<p>The host is running locally. Connect to Wi-Fi and restart the host for a shareable address.</p>'
     return
   }
   group.innerHTML='<p>Send this address to friends on the same network. Look for their lights in the garden.</p><input readonly id="inviteLink" aria-label="Garden address"><button class="link" id="copy">Copy invitation</button><p id="names"></p><button class="link" id="wave">Wave to everyone</button>'
   $('inviteLink').value=peers.invite
   $('names').textContent=list?'Here with you — '+list:'You have the garden to yourself.'
   $('copy').onclick=async()=>{
     $('inviteLink').select()
     try{await navigator.clipboard.writeText(peers.invite);$('copy').textContent='Copied'}
     catch{$('copy').textContent=document.execCommand('copy')?'Copied':'Select and copy the address'}
   }
   $('wave').onclick=wave
 }
 function wave(){
   const call=!!deerName&&!canoe.active&&!kite.active
   actors.wave(call)
   if(call)notice('You wave to '+deerName+'.')
   if(!peers.connected){if(!third&&!call)notice('You wave to the animals.');return}
   closePanel();peers.wave();notice('You sent a flash of light.')
 }
 const bindings=touch?[['Walk','Left stick'],['Look around','Drag the view'],['Interact','Tap the prompt']]:[
   ['Field notes / guide tips','G'],['Walk','W A S D'],['Look around','Drag the view'],['Turn and walk','Arrow keys'],['Walk faster','Hold Shift'],['Interact or stand','E'],['Look closer','Hold Space'],['Character / picnic bag','C / B'],['Greet animal / wave','F / Q'],['Map / album / keep a moment','M / J / K'],['Photo / hide controls','P / H'],['Mute sound','V'],['Menu or back','Esc']
 ]
 for(const [action,key] of bindings){
   const el=document.createElement('div')
   el.className='row';el.innerHTML='<span>'+action+'</span><b>'+key+'</b>'
   $('bindings').append(el)
 }
 function savePhoto(){
   view.render()
   const a=document.createElement('a')
   a.href=canvas.toDataURL('image/jpeg',.96)
   a.download='RarePark - '+(sites[locationId]?.name||'The Long Afternoon')+'.jpg'
   a.click()
 }
 $('save').onclick=savePhoto
 $('fullscreen').hidden=!document.fullscreenEnabled
 $('fullscreen').onclick=async()=>{
   if(document.fullscreenElement)await document.exitFullscreen()
   else await document.documentElement.requestFullscreen()
   closePanel()
 }
 document.onfullscreenchange=()=>$('fullscreen').textContent=document.fullscreenElement?'Exit full screen':'Full screen'
 function motionLabel(){$('motion').textContent=reduced?'Restore motion':'Reduce motion'}
 motionLabel()
 $('motion').onclick=()=>{reduced=!reduced;motionLabel()}
 $('home').onclick=()=>travel([0,24.85,0,.067])
 $('guide').innerHTML=touch?'<span>Stick to walk</span><span>Drag to look</span>':'<span>W A S D &nbsp; Walk</span><span>Drag to look</span><span>M &nbsp; Map</span><span>Esc &nbsp; Controls</span>'
 $('enter').onclick=()=>{
   if(playing)return
   playing=true
   if(deerName){actors.wave(true);notice(deerName+' is on the way to meet you.')}
   $('enter').blur()
   if(!muted)sound.start()
   document.body.classList.add('playing')
   updateHUD()
   notes.start()
   setTimeout(()=>$('guide').style.opacity=0,8600)
 }
 addEventListener('keydown',e=>{
   const k=e.code
   if(e.ctrlKey||e.altKey||e.metaKey)return
   if(k==='Escape'){
     if(page)closePanel()
     else if(play.active)play.key(k)
     else if(kite.active)interact()
     else if(keysOpen)setKeys(false)
     else if(hidden){hidden=false;updateHUD()}
     else openPanel('controls')
     return
   }
   if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return
   if(k==='KeyV'&&!e.repeat)$('sound').click()
   if(!playing){
     if(k==='Enter'&&document.activeElement?.tagName!=='BUTTON')$('enter').click()
     return
   }
   if(k==='KeyM'&&!e.repeat){openPanel('mapPage');return}
   if(k==='KeyJ'&&!e.repeat){openPanel('album');return}
   if(page){
     if(page==='viewer'&&['ArrowRight','ArrowLeft'].includes(k))showPrint(k==='ArrowRight'?1:-1)
     return
   }
   if(k==='KeyG'&&!e.repeat){openPanel('notebook');return}
   if(play.active){
     if(k==='Enter'&&document.activeElement?.tagName==='BUTTON')return
     if(k==='Space'||k.startsWith('Arrow')||k==='Enter')e.preventDefault()
     if(!e.repeat)play.key(k)
     return
   }
   if(k==='Space'||k.startsWith('Arrow'))e.preventDefault()
   if(e.repeat)return
   pressed.add(k)
   if(k==='KeyE')interact()
   if(k==='KeyC')$('person').click()
   if(k==='KeyK')moments.capture()
   if(k==='KeyB')openPanel('bag')
   if(k==='KeyF')pet()
   if(k==='KeyH'){hidden=!hidden;updateHUD()}
   if(k==='KeyP')savePhoto()
   if(k==='KeyQ')wave()
   if(k==='Space')zoom=true
   if(keysOpen&&/^Digit[1-6]$/.test(k))ring(Number(k.slice(-1))-1)
 })
 addEventListener('keyup',e=>{pressed.delete(e.code);if(e.code==='Space')zoom=false})
 for(const event of ['pointermove','pointerdown','keydown'])addEventListener(event,wake,{passive:true,capture:true})
 addEventListener('blur',release)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)release();last=performance.now()})
 camera.fov=51+clamp(1-camera.aspect,0,.6)*38
 simulate(0)
 view.render()
 last=performance.now()
 $('enter').disabled=false
 $('enter').querySelector('span').textContent='Enter garden'
 document.body.classList.add('ready')
 requestAnimationFrame(tick)
}
run().catch(error=>{
 console.error(error)
 $('enter').textContent='Open this garden in Chrome or Edge with WebGL 2 enabled.'
})

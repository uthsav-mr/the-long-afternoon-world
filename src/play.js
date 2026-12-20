import * as T from 'three'
import {clamp,height,ease} from './terrain.js'
import {service} from './coffee.js'
import {fetchGame} from './fetch.js'
import {roseWind} from './roses.js'
const {sin,cos,abs,PI,min,max,atan2,hypot}=Math
const $=id=>document.getElementById(id)
const ids=['coffee','lemonade','fruit','bread','blanket','basket']
const goods=['Coffee','Lemonade','Peaches','Bread','Blanket','Basket']

export function activities({view,world,plants,player,actors,picnic,notes,touch,release,openPanel,notice,remember}){
  const {camera,scene,display}=view
  const cafe=service(view,picnic.spread),wind=roseWind(view,plants,world)
  const fetch=fetchGame(view,world,player,actors)
  const canvas=$('world'),bar=$('playbar'),choices=$('choices'),counter=$('counter')
  const ray=new T.Raycaster(),v=new T.Vector3()
  const stock=new T.Group(),selected=new Set(),shelf=[]
  const ground=height(9,16)
  stock.position.set(9,ground+.981,16)
  scene.add(stock)
  stock.visible=false
  const mug=picnic.spread.copy('coffee')
  for(let i=0;i<6;i++){
    const id=ids[i],group=id==='coffee'?mug:picnic.spread.copy(id)
    if(id==='blanket'){
      // A folded stack uses the picnic's original woven material.
      const cloth=group.children[0].material
      group.clear()
      for(let j=0;j<3;j++){
        const fold=new T.Mesh(new T.BoxGeometry(.43,.064,.28),cloth)
        fold.position.set(.01*sin(8*j),.034+j*.064,0)
        fold.rotation.y=.04*cos(j)
        group.add(fold)
      }
    }
    const label=document.createElement('button')
    label.textContent=goods[i]
    label.onclick=()=>pick(i)
    counter.append(label)
    stock.add(group)
    shelf.push({id,group,label,amount:0,x:(i%3-1)*.67,z:i<3?-.045:.515,size:[1.81,.77,.98,.74,.98,.74][i]})
  }
  let mode='',clock=0,lastAction=-10,pet=null,strokes=0,catchCount=0,brushed=0
  let drag=null,auto=false,level=0,kind='black',food='',inBag=false
  let hotkeys={}
  const cue=t=>{if($('cue').textContent!==t)$('cue').textContent=t}
  function buttons(...list){
    hotkeys={}
    choices.replaceChildren()
    for(const [key,label,action] of list){
      const b=document.createElement('button')
      if(!touch&&key){
        const k=document.createElement('kbd')
        k.textContent=key;b.append(k)
      }
      b.append(label)
      b.onclick=action
      choices.append(b)
      if(key)hotkeys[key]=action
    }
  }
  function end(){
    if(!mode)return
    if(mode==='taste'&&inBag&&cafe.taking){
      picnic.consume(food,cafe.left)
      if(food==='coffee')cafe.plate.fill(cafe.left/3,kind)
    }
    if(mode==='pet'&&pet)actors.greet(pet,1.7)
    if(mode==='fetch')fetch.stop()
    mode='';drag=null;hotkeys={};auto=false
    notes.leave()
    release()
    canvas.classList.remove('playable','cares')
    $('hud').classList.remove('busy')
    counter.hidden=bar.hidden=true
    display.visible=true;stock.visible=false
    view.closeFocus.value=0
    choices.replaceChildren()

  }
  function begin(name){
    if(mode)end()
    mode=name;drag=null;lastAction=-10
    release()
    $('guide').hidden=true
    $('hud').classList.add('busy')
    $('toast').style.opacity=0
    bar.hidden=false
    notes.hide()
    canvas.classList.add(mode==='pet'?'cares':'playable')
    view.closeFocus.value=1
  }
  function shake(x,y,sign=1,power=1){
    wind.brush(x,y,sign,power)
    lastAction=clock
    brushed++
    if(brushed===1)remember(0)
  }
  function wave(){
    const s=brushed%2?1:-1
    shake((.5+s*.26)*innerWidth,.35*innerHeight,-s,1.28)
  }
  function catchOne(x=innerWidth/2,y=innerHeight/2,key=false){
    if(!wind.catchAt(x,y,key))return false
    catchCount++
    notes.mark('rose')
    cue('Petals caught  ·  '+catchCount+'     /     Rose latte unlocked')
    return true
  }
  function arch(){
    begin('roses')
    catchCount=brushed=0
    cue('Brush the arch, then tap a falling petal to catch it.')
    buttons(['E','Stir the roses',wave],['F','Catch',()=>{if(!catchOne(undefined,undefined,true))wave()}],['Esc','Done',end])
    notes.say('arch',0,'Sweep from either side. The faster you brush, the farther the petals fly. Can you catch one?',[],false,6)
  }
  function stroke(side){
    if(clock-lastAction<.21)return
    actors.greet(pet,4)
    pet.rig.stroke(side)
    lastAction=clock;strokes++
    gardenSound.cue(pet.species==='cat'&&strokes%2?'cat':'fur')
    if(strokes===3){
      notes.mark('friend')
      cue(pet===actors.dog?'Biscuit leans into your hand.':'Pip closes her eyes and purrs.')
    }else if(strokes<3)cue((pet===actors.dog?'Biscuit':'Pip')+'  ·  '+['','A little closer…','Right there!'][strokes])
  }
  function patButtons(){
    const actions=[['F','Scratch behind ears',()=>stroke(strokes%2?.9:-.9)]]
    if(pet===actors.dog)actions.push(['E',actors.following?'Stay here':'Walk together',()=>{
      const msg=actors.pet(pet)
      end()
      notice(msg)
    }])
    buttons(...actions,['Esc','Done',end])
  }
  function care(a){
    begin('pet')
    pet=a;strokes=0
    actors.greet(pet,4)
    const dog=pet===actors.dog
    notes.say('care',1,dog?'Biscuit loves a good ear rub. Try three slow strokes, then ask him to walk with you.':'Pip takes a moment to trust you. Try three slow strokes across her head.',[],false,8)
    cue('Stroke '+(dog?'Biscuit':'Pip')+' by dragging across '+(dog?'his':'her')+' fur.')
    patButtons()
    if(dog){
      const b=document.createElement('button')
      b.textContent='Fetch'
      b.onclick=startFetch
      choices.insertBefore(b,choices.lastChild)
      hotkeys.R=startFetch
    }
  }
  function startFetch(){
    if(!fetch.setup()){cue('Find a little more space for a throw.');return}
    begin('fetch')
    running()
  }
  function running(){
    cue('Go get it, Biscuit!')
    buttons(['Esc','Finish',end])
  }
  function fetched(score){
    cue(score===1?'A perfect return. Throw again?':'Biscuit brought it back '+score+' times.')
    buttons(['E','Long throw',()=>{fetch.toss();running()}],['F','Short toss',()=>{fetch.toss(.2);running()}],['Esc','Done',end])
  }
  function petAt(x,y,dx){
    ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera)
    const hit=ray.intersectObject(pet.rig.root,true)[0]
    if(!hit)return
    v.copy(hit.point).project(camera)
    stroke(dx?clamp(dx*.042,-1,1):(v.x<0?-1:1)*.83)
  }
  function stockButtons(){
    const count=selected.size
    for(const it of shelf)it.label.setAttribute('aria-pressed',selected.has(it.id))
    cue('In RarePark, everything is free.  ·  '+count+' in your basket')
    const pack=['E',selected.has('coffee')?'Pack & brew':'Pack my bag',()=>{
      if(selected.has('coffee'))brew()
      else checkout()
    }]
    const all=[count?'A':'E',count===6?'Clear':'Pick all',()=>{
      if(count===6)selected.clear()
      else for(const id of ids)selected.add(id)
      stockButtons();gardenSound.cue('pack')
    }]
    buttons(...(count?[pack,all]:[all]),['Esc','Leave',end])
    if(!count)hotkeys.A=all[2]
  }
  function pick(i){
    if(mode!=='shop')return
    const id=ids[i]
    if(selected.has(id))selected.delete(id)
    else selected.add(id)
    gardenSound.cue('pack')
    stockButtons()
    if(id==='coffee'&&selected.has(id))notes.say('beans',2,notes.has('rose')?'You brought a petal! Pack your bag to start a rose latte.':'Pack your bag to brew. For my special rose latte, catch a petal at Rose Walk.',[],true,6)
  }
  function shop(again=false){
    begin('shop')
    display.visible=false
    stock.visible=true
    counter.hidden=false
    if(!again){
      selected.clear()
      for(const id of picnic.bag)selected.add(id)
      kind=picnic.flavour
    }
    for(const it of shelf)it.amount=selected.has(it.id)?1:0
    notes.say('shop',2,'Tap something on the counter to tuck it in your bag. Tap its name to put it back. I’ll brew the coffee with you.',[],false,9)
    stockButtons()
  }
  function brew(){
    begin('brew')
    display.visible=false
    if(kind==='rose'&&!notes.has('rose'))kind='black'
    cafe.brew(kind)
    auto=false;level=0
    function flavour(k){
      kind=k;level=0;cafe.brew(kind);auto=false
      pourButtons()
    }
    function pourButtons(){
      const label={rose:'Rose latte',black:'Black coffee',milk:'Café latte'}[kind]
      cue(label+'   ·   Hold the pot to pour, or choose Pour.')
      const opts=[['E','Pour',()=>{auto=true}]]
      for(const [k,text] of [['black','Black'],['milk','Latte'],['rose','Rose latte']]){
        if(k!==kind&&(k!=='rose'||notes.has('rose')))opts.push(['',text,()=>flavour(k)])
      }
      buttons(...opts,['Esc','Back',()=>shop(true)])
    }
    pourButtons()
    notes.say('brew',2,notes.has('rose')?'Pick your favourite. I’ll add the foam as you pour.':'Try black coffee or milk. A petal from Rose Walk unlocks my rose latte.',[],false,6)
  }
  function checkout(){
    const coffee=selected.has('coffee')
    cafe.plate.fill(1,kind)
    picnic.pack(selected,kind)
    gardenSound.cue('pack')
    end()
    if(coffee){
      taste('coffee',3,kind)
      if(!notes.mark('coffee')&&!notes.has('lake'))notes.say('cup',2,'Your coffee travels with you. Tuck it away, head to Willow Lake, then open the basket to take a sip.',[],true,9)
    }else openPanel('bag')
  }
  function taste(id,left=3,flavour='black'){
    begin('taste')
    food=id;inBag=id!=='tea'
    cafe.hold(id,left,flavour)
    const bite=id==='bread'||id==='fruit'
    const title={tea:'Jasmine tea',coffee:({black:'Black coffee',milk:'Café latte',rose:'Rose latte'})[flavour],lemonade:'Lemonade',bread:'Crusty bread',fruit:'Peach'}[id]
    cue(title+'  ·  '+left+(bite?' bites':' sips')+' left')
    const list=[['E',bite?'Take a bite':'Sip',()=>cafe.drink()]]
    if(inBag)list.push(['B','My bag',()=>{end();openPanel('bag')}])
    list.push(['Esc',inBag?'Put away':'Set down',end])
    buttons(...list)
  }
  function used(n){
    if(inBag){
      picnic.consume(food,n)
      if(food==='coffee')cafe.plate.fill(n/3,kind)
    }
    if(n===0){
      inBag=false
      end();notice(food==='tea'?'Warm to the last drop.':'There’s always more at the café.')
      return
    }
    const unit=['fruit','bread'].includes(food)?'bite':'sip'
    cue(n+' '+unit+(n===1?'':'s')+' left')
  }

  function down(e){
    if(drag||!mode)return
    canvas.setPointerCapture(e.pointerId)
    const x=e.clientX,y=e.clientY
    drag={id:e.pointerId,x,y,start:clock}
    if(mode==='roses'){
      if(!catchOne(x,y))shake(x,y,x<innerWidth/2?1:-1,.83)
    }else if(mode==='pet')petAt(x,y)
    else if(mode==='shop'){
      ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera)
      const hit=ray.intersectObject(stock,true)[0]
      if(hit){
        let item=hit.object
        while(item.parent&&item.parent!==stock)item=item.parent
        const i=shelf.findIndex(it=>it.group===item)
        if(i>=0)pick(i)
      }
    }else if(mode==='fetch'&&fetch.ready){fetch.toss(clamp(1-y/innerHeight));running()}
    else if(mode==='taste')cafe.drink()
    else if(mode==='brew'&&level>=1)checkout()
  }
  function move(e){
    if(e.pointerId!==drag?.id)return
    const x=e.clientX,y=e.clientY,dx=x-drag.x,dy=y-drag.y
    if(hypot(dx,dy)<14)return
    if(mode==='roses'&&clock-lastAction>.094)shake(x,y,dx<0?-1:1,clamp(hypot(dx,dy)/max(.02,clock-drag.start)/930,.54,1.38))
    if(mode==='pet')petAt(x,y,dx)
    Object.assign(drag,{x,y,start:clock})
  }
  function up(e){if(e.pointerId===drag?.id)drag=null}
  function key(k){
    if(!mode)return false
    if(k.startsWith('Digit')&&mode==='shop'){
      const n=Number(k.slice(5))-1
      if(n>=0&&n<6)pick(n)
    }
    if(k==='Escape')hotkeys.Esc?.()
    else if(k==='Enter'||k==='Space')choices.firstElementChild?.click()
    else hotkeys[k.slice(3)]?.()
    return true
  }
  function aim(x,y,z,u,w,d,half){
    camera.position.set(x,y,z)
    camera.lookAt(u,w,d)
    const dist=hypot(x-u,y-w,z-d)
    camera.fov=2*Math.atan(half/dist)*180/PI
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  function update(dt,reduced){
    clock+=dt
    wind.update(dt,reduced)
    if(notes.party&&player.sitting&&abs(player.x-39)<.3){
      notes.party=false;wind.celebrate()
      notes.say('party',0,'A little of Rose Walk, all the way out here. Thank you for keeping us company.',[],true,6)
    }
    const aspect=camera.aspect
    if(mode==='fetch')fetch.update(dt,aim,cue,fetched)
    if(mode==='roses'){
      aim(0,height(0,19)+1.38,19.59,0,height(0,16)+1.93,16,max(2.08,2.36/aspect))
      if(!brushed)wave()
    }
    if(mode==='pet'){
      actors.greet(pet,2)
      const yaw=atan2(player.x-pet.x,player.z-pet.z)
      const size=pet===actors.dog?1:.53
      const r=size*1.57,base=world.floor(pet.x,pet.z)
      const x=pet.x+sin(yaw)*r,z=pet.z+cos(yaw)*r
      aim(x,max(base+.95*size,world.floor(x,z)+.33),z,pet.x,base+.454*size,pet.z,max(.791,.49/aspect)*size)
    }
    if(mode==='shop'){
      const narrow=aspect<1.13
      aim(9,ground+(narrow?2.27:2.39),narrow?17.42:17.69,9,ground+1.08,16.29,max(.92,1.16/aspect))
      for(const it of shelf){
        const {x,z,group,label,id,size}=it
        const to=selected.has(id)?1:0
        it.amount+=clamp(to-it.amount,-dt*1.91,dt*1.91)
        const f=ease(0,1,it.amount)
        group.position.set(x*(1-f*.53),.37*sin(PI*f)-.21*f,z+f*1.2)
        group.rotation.set(0,-.12+.3*f,-.4*sin(PI*f))
        group.scale.setScalar(size*(1-f))
        group.visible=f<.995
        v.set(9+x,ground+.997,16+z+(z<0?.152:.206)).project(camera)
        label.style.left=((1+v.x)*50)+'%'
        label.style.top=((1-v.y)*50)+'%'
      }
    }
    if(mode==='brew'){
      aim(9.13,ground+1.51,17.28,9.13,ground+1.2,16.53,max(.453,.467/aspect))
      if(level<1){
        const was=level
        level=cafe.pouring(dt,!!drag||auto)
        if(level===1){
          cue('Ready to take with you.')
          buttons(['E','Take my cup',checkout],['Esc','Back',()=>shop(true)])
          gardenSound.cue('cup')
        }else if(level>0&&level!==was)cue('Pouring  ·  '+Math.floor(level*100)+'%')
      }else cafe.pouring(dt,false)
    }
    cafe.update(dt,mode,reduced,used)
  }
  return {care,arch,shop,taste,key,update,end,down,move,up,
    get active(){return mode},get animal(){return pet},get level(){return level},get count(){return catchCount}}
}

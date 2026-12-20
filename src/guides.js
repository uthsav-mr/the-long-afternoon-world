const $=id=>document.getElementById(id)
const hosts=[['Mira','Gardener'],['Kit','Naturalist'],['June','Barista']]
const tips=[
 [0,'The arch is shedding its petals. Brush the roses, then try catching one before it lands. June has a recipe for it.'],
 [2,'My favourite seat faces the roses. Sit down for tea, then take a sip whenever you like.'],
 [0,'Play any of the six bells. Try 1, 3, 5, 3. Record a few notes and loop them while you listen.'],
 [1,'Call the butterflies and wait among the poppies. The rabbits like this part of the hill too.'],
 [1,'Try skipping a stone here. Watch for the little rings where it touches the water.'],
 [0,'The fireflies come out when you sit. Give your eyes a moment, then look between the trees.'],
 [2,'You found my café! Pick things right off the counter. Everything here is free, refills too.'],
 [1,'Sit down and let the lake get quiet. A deer sometimes wanders over. You can save this view with the camera.'],
 [0,'Let the kite climb, then steer across the wind. A little turn goes a long way.'],
 [1,'Paddle out past the lilies. Let go for a moment and the canoe will drift.']
]
export function fieldNotes({sites,travel,visit,openPanel,closePanel,touch}){
 const chat=$('chat'),avatar=chat.querySelector('.portrait'),byline=chat.querySelector('h3')
 const seen=new Set()
 let quiet=false,done={},current='',age=0,limit=0,lastSite=-1
 try{
   const record=JSON.parse(localStorage.getItem('rarepark-notes-v1')||'{}')
   quiet=!!record.quiet
   done=record.done||{}
 }catch{}
 const save=()=>{try{localStorage.setItem('rarepark-notes-v1',JSON.stringify({quiet,done}))}catch{}}
 const hide=()=>{chat.hidden=true;current=''}
 const go=i=>()=>travel(sites[i].arrival)
 const dog=()=>visit('dog')
 const petal=go(0)
 const lake=go(7),cafe=go(6)
 const tasks=[
   ['rose',0,'A petal for June','Catch a petal under the arch.',petal],
   ['friend',1,'Behind the ears','Give the dog or cat three strokes.',dog],
   ['coffee',2,'House special','Pour a cup of coffee at the café.',cafe],
   ['picnic',2,'Lunch on the lawn','Spread your picnic on the grass.',()=>openPanel('bag')],
   ['lake',1,'A quiet minute','Sit on a bench at Willow Lake.',lake]
 ]
 const complete=()=>tasks.every(([key])=>done[key])
 function face(node,who,happy){
    node.style.backgroundPosition=(who*50)+'% '+(happy?100:0)+'%'
 }
 function say(id,who,line,replies=[],happy=false,seconds=12){
   if(quiet)return
   current=id;age=0;limit=seconds
   face(avatar,who,happy)
   face($('trail').firstElementChild,who,happy)
   byline.innerHTML=hosts[who][0]+'<small>'+hosts[who][1]+'</small>'
   chat.querySelector('p').textContent=line
   $('replies').replaceChildren()
   for(const [label,act] of replies){
     const b=document.createElement('button')
     b.textContent=label
     b.onclick=()=>{hide();act()}
     $('replies').append(b)
   }
   chat.hidden=false
 }
 function intro(i=0){
   if(i===0)say('tour',0,'I’m Mira. I planted that arch ahead of you. Want to know a secret about the roses?',[['Tell me',()=>intro(1)],['I’ll wander',hide]],false,24)
   if(i===1)say('tour',0,'Catch a falling petal and June will make you a rose latte. Kit has someone for you to meet first…',[['Meet Kit',()=>intro(2)],['Go to the arch',petal]],true,30)
   if(i===2)say('tour',1,'That golden tail belongs to Biscuit. Rub behind his ears and see which way he leans. You can take him on your walk, too.',[['Find Biscuit',dog],['Meet June',()=>intro(3)]],false,30)
   if(i===3)say('tour',2,'I’m on picnic duty. Take a cup and a blanket to Willow Lake. Our portraits open your field notes whenever you need a tip.',[['To the café',cafe],['Field notes',()=>openPanel('notebook')]],true,30)
 }
 function mark(key){
   if(done[key])return false
   done[key]=true;save()
   if(complete()){
     say('complete',0,'You found all five little detours! I saved a surprise for you by the water. Open your field notes to see it.',[['Field notes',()=>openPanel('notebook')]],true,18)
     return true
   }
   const replies={
     rose:[0,'Got one! June can put a rose on your latte now. She keeps the good cups on the left.',[['Visit June',cafe]]],
     friend:[1,'That little lean means “a bit more, please.” I know someone who does the exact same thing.',[['Meet the cat',()=>visit('cat')],['Meet Biscuit',dog]]],
     coffee:[2,'I’d pick a window seat, if the lake had windows. Your cup stays in the basket while you travel.',[['Willow Lake',lake]]],
     picnic:[2,'My favourite part of a picnic is picking a spot. Tap any snacks you packed to try them right here.'],
     lake:[1,'Take your time. The little camera saves a picture, a thought, and a way back here.']
   }
   say('found',...replies[key].slice(0,2),replies[key][2]||[],true)
   return true
 }
 function leave(){
   if(!['complete','found'].includes(current))hide()
 }
 function show(){
   $('notes').replaceChildren()
   for(const [key,who,title,tip,act] of [...tasks,['party',0,'Petals on the water',complete()?'Play the lakeside surprise.':'Find all five detours to open this note.',()=>go(7)()]]){
     const b=document.createElement('button')
     b.className='row'
     b.innerHTML='<span class="portrait"></span><span><strong>'+title+'</strong><small>'+tip+'</small></span><b>'+(done[key]?'✓ Visit':key==='party'&&!complete()?'Sealed':'Go →')+'</b>'
     face(b.firstElementChild,who,!!done[key])
     b.disabled=key==='party'&&!complete()
     b.onclick=()=>{hide();if(key==='party')api.party=true;act()}
     $('notes').append(b)
   }
   $('quiet').textContent=quiet?'Show guide tips':'Quiet walks'
 }
 $('quiet').onclick=()=>{quiet=!quiet;save();hide();show()}
 $('tour').onclick=()=>{quiet=false;save();closePanel();intro()}
 $('dismiss').onclick=hide
 $('trail').onclick=()=>openPanel('notebook')
 function update(dt,site,busy,animal){
   if(!chat.hidden&&(age+=dt)>limit)hide()
   if(busy||quiet)return
   if(site!==lastSite){
     lastSite=site
     if(current==='site'||current==='pet')hide()
   }
   if(animal&&['cat','dog'].includes(animal.species)&&!seen.has('pet')&&(!current||current==='tour')&&site<0){
     seen.add('pet')
     say('pet',1,'Try a scratch behind the ears. Tap “Pet” and slide your finger or mouse across the fur.')
   }else if(site>=0&&!seen.has(site)&&!['found','complete'].includes(current)){
     seen.add(site)
     say('site',...tips[site])
   }
 }
 const api={intro,show,hide,leave,say,update,mark,has:key=>!!done[key],party:false,
   start(){if(Object.keys(done).length) say('tour',0,'Welcome back! I kept your field notes safe. Where shall we wander today?',[['My notes',()=>openPanel('notebook')],['Surprise me',go([2,3,5,8,9][Math.floor(Math.random()*5)])]],true);else intro()}}
 return api
}

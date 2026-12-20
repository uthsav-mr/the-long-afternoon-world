const $=id=>document.getElementById(id)

// A suggestion always includes a way to reach it. The local hint is a separate
// step, shown only after the player goes there or chooses a different stop.
const ideas=[
 [0,'Catch a petal under the arch to unlock a rose latte.'],
 ['dog','Biscuit loves a game of fetch. He’ll come along for a walk, too.','Find Biscuit'],
 [9,'Paddle past the lilies, then let go and drift.','Find the canoe'],
 [6,'Pack a blanket, a peach and something to drink. It’s all free.'],
 [7,'Pick a bench facing the water. A deer may wander over.'],
 [2,'Record a few notes on the wind chimes and play them back.'],
 ['cat','Pip likes a slow scratch behind the ears.','Find Pip'],
 [8,'Fly a kite above the poppies.'],
 [5,'Sit under the lanterns to bring out the fireflies.'],
 [3,'Call a cloud of butterflies to the hill.'],
 ['deer','Give the deer a name so you can call it back.','Find the deer'],
 [4,'Skip a stone across the pool below the falls.'],
 [1,'Settle in with a cup of jasmine tea.'],
 ['hare','Look for the rabbits in the tall grass.','Find the rabbits'],
 ['fox','Watch the fox stop and listen between steps.','Find the fox']
]
const tips=[
 'Choose “Brush the roses”, then stir the arch and catch a falling petal.',
 'Choose “Sit down for tea”. Take a sip whenever you like.',
 'Play the wind chimes. Try 1, 3, 5, 3, then record your own tune.',
 'Call the butterflies, then look up over the poppies.',
 'Skip a stone and watch where the ripples meet.',
 'Sit with the fireflies. Give them a moment to come out.',
 'Browse the café. Pick Coffee and a blanket, then choose “Pack & brew”.',
 'Choose “Sit by the water”. The camera lets you keep this view.',
 'Fly the kite, then drag across the sky to steer.',
 'Take the canoe. Let go of the controls to drift.'
]
const animalTips={
 dog:'Choose “Pet Biscuit” and scratch behind his ears. He’ll play fetch, too.',
 cat:'Choose “Pet Pip” and try three slow strokes across her fur.',
 deer:'Use the deer button to say hello. Once you’ve named the deer, you can call it from the map.',
 fox:'Choose “Watch fox” for a closer look.',
 hare:'Choose “Watch rabbit”. See if you can spot another pair of ears.'
}
export function fieldNotes({sites,wildlife,travel,visit,openPanel,closePanel,touch,hasFood}){
 const chat=$('chat'),pin=$('mapPick'),seen=new Set()
 let quiet=false,done={},current='',age=0,limit=0,lastSite=-1,target=null,pending=''
 try{
   const record=JSON.parse(localStorage.getItem('rarepark-notes-v1')||'{}')
   quiet=!!record.quiet
   done=record.done||{}
 }catch{}
 const save=()=>{try{localStorage.setItem('rarepark-notes-v1',JSON.stringify({quiet,done}))}catch{}}
 const go=i=>()=>travel(sites[i].arrival)
 const notebook=()=>openPanel('notebook')
 const bag=()=>openPanel('bag')
 const tasks=[
   ['rose','Rose Walk','Catch a petal under the arch.',go(0)],
   ['friend','Behind the ears','Give Biscuit or Pip three strokes.',()=>visit('dog')],
   ['coffee','Picnic Café','Pour a cup of coffee.',go(6)],
   ['picnic','Lunch on the lawn','Lay out a picnic from your bag.',bag],
   ['lake','Willow Lake','Sit on a lakeside bench.',go(7)]
 ]
 const complete=()=>tasks.every(([key])=>done[key])
 function hide(){
   chat.hidden=true;current='';target=null
   $('atlas').classList.remove('suggested')
   pin.hidden=true
   for(const b of $('wild').children)b.classList.remove('suggested')
 }
 function say(id,line,replies=[],seconds=10){
   if(quiet)return
   hide()
   current=id;age=0;limit=seconds
   chat.querySelector('p').textContent=line
   $('replies').replaceChildren()
   for(const [label,act] of replies){
     const b=document.createElement('button')
     b.textContent=label
     b.onclick=act
     $('replies').append(b)
   }
   chat.hidden=false
 }
 function suggest(place,lead='',detail=''){
   if(quiet)return
   const i=ideas.findIndex(([key])=>place===key)
   const name=sites[place]?.name||wildlife[place]
   const how=touch?'Tap the map':'Press M for the map'
   const directions=lead?lead+how+' and choose '+name+'. ':'Choose '+name+' on the map. '
   const line=directions+(detail||ideas[i][1])
   say('route',line,[['Open map',()=>openPanel('mapPage')],['Another idea',()=>suggest(ideas[(i+1)%ideas.length][0])]],35)
   target=place
   $('atlas').classList.add('suggested')
   pin.textContent=(ideas[i][2]||'Go to '+name)+' →'
   for(const b of $('wild').children)b.classList.toggle('suggested',b.textContent===name)
   pin.onclick=sites[place]?go(place):()=>visit(place)
   pin.hidden=false
 }
 function intro(){
   const first=!done.rose?0:!done.coffee?6:!done.friend?'dog':!done.lake?7:!done.picnic?6:9
   suggest(first,Object.keys(done).length?'Welcome back! ':'I’m Kit. ')
 }
 function mark(key){
   if(done[key])return false
   done[key]=true;save()
   // Wait until the player puts the cup down or leaves the activity.
   pending=complete()?'complete':key
   hide()
   return true
 }
 function followUp(key){
   if(key==='complete')say('complete','You found all five detours. Open your field notes for a surprise on the lake.',[['Field notes',notebook]],20)
   if(key==='rose')suggest(6,'','Your petal unlocks a rose latte. Pick Coffee, then “Pack & brew”.')
   if(key==='friend')suggest(done.coffee?7:6)
   if(key==='coffee'){
     if(hasFood())say('route','Open your picnic bag and choose “Find a spot by the lake”. I know a patch of grass there.',[['Picnic bag',bag],['Another idea',()=>suggest('dog')]],25)
     else suggest(7)
   }
   if(key==='grass')say('site','Here’s a good spot. Open the basket and choose “Lay out picnic”.',[['Picnic bag',bag]],18)
   if(key==='picnic')suggest(done.friend?7:'dog')
   if(key==='lake')suggest(9)
 }
 function show(){
   $('notes').replaceChildren()
   const rows=[...tasks,['party','Petals on the water',complete()?'Play the lakeside surprise.':'Find all five detours to open this note.',go(7)]]
   rows.forEach(([key,title,tip,act],i)=>{
     const b=document.createElement('button')
     b.className='row'
     b.disabled=key==='party'&&!complete()
     b.innerHTML='<span class="number">0'+(i+1)+'</span><span><strong>'+title+'</strong><small>'+tip+'</small></span><b>'+(done[key]?'✓ Visit':b.disabled?'Sealed':'Go →')+'</b>'
     b.onclick=()=>{hide();if(key==='party')api.party=true;act()}
     $('notes').append(b)
   })
   $('quiet').textContent=quiet?'Show guide tips':'Quiet walks'
 }
 $('quiet').onclick=()=>{quiet=!quiet;pending='';save();hide();show()}
 $('tour').onclick=()=>{quiet=false;pending='';save();closePanel();intro()}
 $('dismiss').onclick=hide
 $('trail').onclick=notebook
 function depart(arrival){
   if(sites[target]?.arrival===arrival)seen.delete(target)
   hide();pending='';lastSite=null
 }
 function update(dt,site,busy,animal,resting,visiting){
   if(quiet)return
   if(!chat.hidden&&(age+=dt)>limit)hide()
   if(busy)return
   const justTraveled=lastSite===null
   const arrived=site!==lastSite
   lastSite=site
   if(arrived&&current==='site')hide()
   if(current==='pet'&&!animal)hide()
   if(pending){
     if(resting&&pending!=='complete')return
     const key=pending;pending=''
     followUp(key)
     return
   }
   if(resting||current==='complete'||current==='party')return
   if(justTraveled&&visiting&&animal===visiting){
     seen.add(animal.species)
     say('pet',animalTips[animal.species])
   }else if(arrived&&site>=0&&(site===target||!seen.has(site))){
     seen.add(site)
     say('site',tips[site])
   }else if(!current&&animal&&['cat','dog'].includes(animal.species)&&!seen.has(animal.species)){
     seen.add(animal.species)
     say('pet',animalTips[animal.species])
   }
 }
 const api={start:intro,show,hide,depart,say,update,mark,has:key=>!!done[key],party:false,
   get target(){return target},
   picnicSpot(){if(!quiet)pending='grass'},
   leave(){if(current!=='complete')hide()}
 }
 return api
}

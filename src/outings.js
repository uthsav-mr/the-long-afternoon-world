import {makePicnic} from './picnic.js'
import {sin,cos,hypot,abs,lake} from './terrain.js'
const $=id=>document.getElementById(id)
const wares=[
 ['blanket','Gingham blanket','M3 5h16l2 14H5zM9 5l2 14m3-14 2 14M4 10h16M5 15h15M5 19v2m4-2v2m4-2v2m4-2v2m4-2v2'],
 ['basket','Willow basket','M3 10h18l-2 10H5zM6 10C8 1 16 1 18 10M4 14h16m-11 0v4m6-4v4'],
 ['lemonade','Fresh lemonade','M5 7h12l-2 14H7zM6 12h10M11 13l2-9 4-2M7 7a4 4 0 1 0-1 3M15 8l5 1q3 6-4 6','Pour a glass'],
 ['bread','Crusty bread','M4 18C0 14 5 8 12 5S23 7 20 12 8 23 4 18ZM7 8q4-1 5 4m0-7q4 0 5 4M4 12q3-1 4 3','Break bread'],
 ['fruit','Orchard fruit','M12 9C1 2 1 20 10 21l2-1 2 1C23 20 23 2 12 9ZM12 9Q12 4 9 3M12 7Q12 2 19 3 17 7 12 7Z','Have some fruit']
]
export function outings(T,{view,world,plants,player,sites,travel,notice,closePanel,openPanel,free,rest}){
 const spread=makePicnic(T,view.scene,view.textures)
 let spot=null
 const bag=new Set()
 const stock=new Map()
 function row(tag,name,art){
   const el=document.createElement(tag)
   el.className='row'
   el.innerHTML='<svg viewBox="0 0 24 24"><path d="'+art+'"/></svg><span>'+name+'</span>'
   return el
 }
 for(const [id,name,art] of wares){
   const el=row('label',name,art)
   const cb=document.createElement('input')
   cb.type='checkbox'
   cb.onchange=updateOrder
   el.append(cb)
   $('stock').append(el)
   stock.set(id,cb)
 }
 function updateOrder(){
   const count=Array.from(stock.values()).filter(c=>c.checked).length
   $('checkout').disabled=!count
   $('all').textContent=count===stock.size?'Clear selection':'Select all'
 }
 function order(){
   for(const [id,cb] of stock)cb.checked=bag.has(id)||!bag.size
   updateOrder()
 }
 $('all').onclick=()=>{
   const check=Array.from(stock.values()).some(c=>!c.checked)
   for(const cb of stock.values())cb.checked=check
   updateOrder()
 }
 function putAway(){
   if(!spot)return
   spot=null
   plants.coverGrass()
   spread.clear()
   view.renderer.shadowMap.needsUpdate=true
 }
 $('checkout').onclick=()=>{
   putAway()
   bag.clear()
   for(const [id,cb] of stock)if(cb.checked)bag.add(id)
   openPanel('bag')
 }
 $('toCafe').onclick=()=>travel(sites[6].arrival)
 $('toGrass').onclick=()=>travel([34,17.3,-.26,-.16])
 const nearby=()=>!!spot&&hypot(spot.x-player.x,spot.z-player.z)<2.9
 function refresh(){
   if(!bag.size){putAway();return}
   const {x,z,yaw}=spot
   if(bag.has('blanket'))plants.coverGrass(x,z,yaw)
   spread.place(x,world.floor(x,z),z,yaw,Array.from(bag))
   view.renderer.shadowMap.needsUpdate=true
 }
 function unpack(){
   if(spot){putAway();closePanel();notice('Picnic packed away.');return}
   if(!free()){closePanel();notice('Stand on the grass to lay out your picnic.');return}
   const yaw=player.yaw
   for(const a of [0,.58,-.58,1.15,-1.15,1.8,-1.8,Math.PI]){
     const x=player.x-sin(yaw+a)*1.62,z=player.z-cos(yaw+a)*1.62
     const y=world.floor(x,z)
     let ok=world.allowed(x,z)&&lake(x,z)>9.25
     for(let i=0;i<10&&ok;i++){
       const u=x+1.13*sin(i*.6283),v=z+1.13*cos(i*.6283)
       ok=world.allowed(u,v)&&abs(world.floor(u,v)-y)<.38
     }
     if(!ok)continue
     spot={x,z,yaw:yaw+a,seat:[player.x,player.z]}
     refresh()
     closePanel()
     sit()
     notice('Open your bag to have a bite or pack it away.')
     return
   }
   $('bagInfo').textContent='This spot is a little tight. Try level grass, or use the lake shortcut below.'
 }
 function sit(){
   if(!spot)return
   const [x,z]=spot.seat
   rest(x,z,spot.yaw,-.48)
 }
 function show(){
   $('provisions').replaceChildren()
   $('bagInfo').textContent=spot?(nearby()?'Enjoy a bite or pack up when you’re ready.':'Your picnic is still out. Return to it or pack it up from here.'):bag.size?'Find a patch of grass for your picnic. You can refill your bag at the café anytime.':'Your bag is empty. The self-serve café has lemonade, a picnic blanket and something to eat. Everything is free.'
   $('lay').hidden=bag.size===0
   $('lay').textContent=spot?'Pack up':'Lay out picnic'
   $('lay').onclick=unpack
   $('toGrass').hidden=!bag.size
   $('toGrass').textContent=spot?'Return to picnic':'Find a spot by the lake'
   $('toGrass').onclick=()=>travel(spot?[...spot.seat,spot.yaw,-.45]:[34,17.3,-.26,-.16])
   for(const [id,name,art,label] of wares){
     if(!bag.has(id))continue
     const el=row('div',name,art)
     if(label&&(!spot||nearby())){
       const b=document.createElement('button')
       b.className='link'
       b.textContent=label
       b.onclick=()=>{
         bag.delete(id)
         if(spot)refresh()
         closePanel()
         notice({bread:'A crisp crust and a warm, soft middle.',lemonade:'Cold lemonade, with a little mint.',fruit:'A ripe peach, still warm from the sun.'}[id])
       }
       el.append(b)
     }
     $('provisions').append(el)
   }
 }
 return {order,show,nearby,sit}
}


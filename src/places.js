import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {villa} from './villa.js'
import {kiosk} from './kiosk.js'
import {rand,pick,sin,cos,PI,tau,abs,hypot,waterY,height,lake,benches} from './terrain.js'
export function places(view,plants){
 const {scene,textures}=view
 const batches=new Map(),blocks=[],bells=[]
 const {clump,trunks}=plants
 function put(geo,mat,x,y,z,rx=0,ry=0,rz=0){
   const g=geo.index?geo.toNonIndexed():geo.clone()
   g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)))
   g.translate(x,y,z)
   if(!batches.has(mat))batches.set(mat,[])
   batches.get(mat).push(g)
 }
 const mat=(color,map=null)=>new T.MeshLambertMaterial({color,map,side:T.DoubleSide})
 const metal=mat(0x493d2c),stone=mat(0xffe7bb,textures.stone),wood=mat(0xbe9c70,textures.wood)
 const gold=new T.MeshStandardMaterial({color:0xedb55b,metalness:.28,roughness:.37,emissive:0x48230b})
 const box=(m,x,y,z,w,h,d,r=0)=>put(new T.BoxGeometry(w,h,d),m,x,y,z,0,r)
 const block=(x,z,w,d=w,tall=false)=>blocks.push([x,z,w*.5+.19,d*.5+.19,tall])
 const pole=(m,x,y,z,r,h)=>put(new T.CylinderGeometry(r,r*1.06,h,16),m,x,y,z)
 villa(T,textures,put)
 view.display=kiosk(T,textures,put,height(9,16))
 scene.add(view.display)
 block(9,16,3.24,1.6,true)
 block(0,-16,12.1,8.1,true)
 block(0,-9.3,1.25)
 for(const s of [-1,1]){
   block(s*2,-9.6,1.18,.85)
   for(const x of [4.9,3.1])block(s*x,-8.05,.22)
 }
 // White rambling roses threaded over a double iron bower.
 const fy=height(0,16)
 for(const z of [15.58,16.42]){
   put(new T.TorusGeometry(1.68,.045,7,36,PI),metal,0,fy+1.98,z)
   for(const s of [-1,1]){
     pole(metal,s*1.68,fy+.92,z,.055,2.12)
     block(s*1.68,z,.42,.72)
   }
 }
 for(let i=0;i<27;i++){
   const a=i*PI/26,x=1.68*cos(a),y=fy+1.98+1.68*sin(a)
   box(metal,x,y,16,.052,.05,1.12)
   for(let k=0;k<3;k++){
     clump(pick([2,2,2,9]),x+rand(-.19,.19),15.5+k*.5,rand(.58,.99),rand(.62,1.05),3,y-rand(.22,.38))
   }
 }
 for(const s of [-1,1])for(let i=0;i<34;i++){
   clump(pick([9,2,2,2,2,3]),s*rand(1.58,1.91),rand(15.4,16.61),rand(.62,1.2),.94,3,fy-.21+i*.063)
 }
 // Old bell court.
 for(const x of [-21.22,-16.78])for(const z of [-7,-5]){
   block(x,z,.9,.9,true)
   box(stone,x,.14,z,.94,.42,.94)
   pole(stone,x,1.98,z,.32,3.33)
   for(const [y,r,h] of [[.42,.48,.18],[.6,.4,.15],[3.1,.38,.14],[3.27,.43,.14],[3.45,.51,.21]])pole(stone,x,y,z,r,h)
   box(stone,x,3.63,z,1.15,.25,1.04)
   for(let i=0;i<16;i++)clump(pick([9,2,9]),x-.29,z,.6,.66,2,i*.22)
 }
 for(const z of [-7,-5]){
   for(let i=0;i<17;i++)put(new T.TorusGeometry(2.2,.36,8,4,PI/17-.005),stone,-19,3.64,z,0,0,i*PI/17)
   for(let i=0;i<29;i++){
     const a=i*.112
     clump(pick([9,9,2]),-19+2.27*cos(a),z,.75,1.2,2,3.52+2.27*sin(a))
   }
 }
 box(wood,-19,3.92,-6,5.45,.17,.22)
 for(let i=0;i<6;i++){
   const x=-20.28+i*.51,l=1.15-i*.113
   pole(metal,x,3.48,-6,.008,.85)
   const bell=new T.Group()
   bell.position.set(x,3.13,-6)
   const tube=new T.Mesh(new T.CylinderGeometry(.047,.059,l,16),gold)
   tube.position.y=-l/2
   const ball=new T.Mesh(new T.SphereGeometry(.067,12,8),gold)
   ball.position.y=-l-.12
   bell.add(tube,ball)
   scene.add(bell)
   bells.push(bell)
 }
 // Ferns, granite shelves and a small timber landing at the pool.
 const rocks=[mat(0xb5aa90,textures.moss),mat(0x928974,textures.stone),mat(0xb5af92,textures.cliff)]
 function rock(x,y,z,w,h,d){
   const g=new T.IcosahedronGeometry(1,2),p=g.attributes.position
   for(let i=0;i<p.count;i++){
     const a=p.getX(i),b=p.getY(i),c=p.getZ(i)
     const n=1+.09*sin(8*a+4*b)+.064*sin(c*10+6*b+2*a)
     p.setXYZ(i,a*w*n,b*h*n,c*d*n)
   }
   g.computeVertexNormals()
   put(g,pick(rocks),x,y,z,rand(-.19,.19),rand(-.48,.48),rand(-.17,.17))
 }
 for(let i=0;i<75;i++){
   const a=rand(-PI,PI)
   if(sin(a)>.74||cos(a)>.52)continue
   const r=rand(8,9.25),x=20+r*cos(a),z=-4+r*sin(a)
   rock(x,waterY,z,rand(.6,1.7),rand(.26,1.18),rand(.5,1.35))
   clump(11,x,z,rand(.55,1.42),1.35,2,waterY+.5)
 }
 for(let i=0;i<54;i++){
   const u=rand(-8.6,8.6),h=rand(3,7.2)-abs(u)*.33
   const z=-15+rand(-1,1)
   rock(20+u,h-3.58,z,rand(1.3,3.7),4,2.8)
   clump(11,20+u,z+1.1,1.74,2.4,3,h-.27)
 }
 rock(20,2.25,-14.14,3.6,3.82,3.1)
 for(let i=0;i<24;i++){
   const s=pick([-1,1]),u=rand(2.6,7.5)
   rock(20+s*u,-1.6,-10.9,rand(1.1,2),rand(1.3,3.7),1.8)
   clump(11,20+s*u,-9.8,rand(.68,1.53),1.88,2,rand(-.52,.57))
 }
 for(let i=0;i<14;i++)box(wood,20,-1.058,2.15+i*.245,3.05,.13,.232)
 for(const x of [18.6,21.4])for(const z of [2.22,5.2])pole(wood,x,-1.48,z,.099,1.42)
 // Cast iron, rounded oak slats and brass fasteners facing the open water.
 const iron=new T.MeshStandardMaterial({color:0x33382f,roughness:.54,metalness:.36})
 const oak=mat(0xf9f4d6,textures.wood)
 oak.color.multiplyScalar(2.48)
 for(const [x,z,yaw] of benches){
   const y=height(x,z)
   const place=(g,m,u,h,v)=>put(g,m,x+cos(yaw)*u+sin(yaw)*v,y+h,z-sin(yaw)*u+cos(yaw)*v,0,yaw)
   for(let i=0;i<9;i++){
     const back=i>4
     const h=back?.56+(i-5)*.124:.459+.003*(i-2)**2
     const v=back?.248+.18*(h-.54):(i-2)*.109
     const g=new RoundedBoxGeometry(2.14,.044,back?.111:.096,1,.008)
     const uv=g.attributes.uv
     for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getY(j)*.068+.102*i,uv.getX(j)+i*.41)
     if(back)g.rotateX(-PI/2+.178)
     place(g,oak,0,h,v)
     for(const s of [-1,1])place(new T.SphereGeometry(.0125,8,5),gold,s*.875,h+(back?0:.019),v-(back?.019:0))
   }
   for(const s of [-1,1]){
     const u=s*.875
     function rail(r,...points){
       const curve=new T.CatmullRomCurve3(points.map(([h,v])=>new T.Vector3(0,h,v)))
       place(new T.TubeGeometry(curve,22,r,8),iron,u,0,0)
     }
     rail(.032,[-.056,-.267],[.22,-.176],[.377,-.193],[.402,-.239])
     rail(.032,[-.056,.294],[.25,.19],[.43,.253],[.604,.306],[.971,.371])
     rail(.025,[.393,-.255],[.41,.01],[.407,.212],[.479,.284])
     rail(.023,[.417,-.117],[.547,-.173],[.67,-.244],[.702,-.087],[.724,.196],[.754,.329])
     rail(.017,[.556,-.177],[.583,-.068],[.684,-.108])
     for(const v of [-.25,.28])place(new T.CylinderGeometry(.047,.069,.123,12),iron,u,.004,v)
     place(new T.SphereGeometry(.035,10,6),iron,u,.963,.37)
   }
   place(new T.CylinderGeometry(.025,.025,1.75,10).rotateZ(PI/2),iron,0,.319,.206)
 }
 // The seats in the grove surround an open patch of grass.
 for(const [x,z,s] of [[16.8,15,-1],[21.2,15,1]]){
   const y=height(x,z)
   block(x,z,.75,2.14)
   for(let i=-2;i<=2;i++)box(wood,x+i*.145,y+.48,z,.135,.091,2.22)
   for(let i=0;i<3;i++)box(wood,x+s*.37,y+.72+i*.165,z,.091,.142,2.22)
   for(const f of [-1,1]){
     box(metal,x+s*.3,y+.46,z+f*.88,.09,1.25,.091)
     box(metal,x-s*.26,y+.163,z+f*.88,.09,.62,.091)
   }
 }
 const bulbs=[]
 const light=new T.MeshBasicMaterial({color:0xffdc95})
 for(const s of [-1,1]){
   const z=15+2.35*s
   for(const x of [16,22]){
     pole(wood,x,height(19,15)+1.4,z,.07,3.75)
     block(x,z,.15)
   }
   const pts=[]
   for(let i=0;i<=24;i++){
     const x=16+i/4,y=height(19,15)+3.24-.57*sin(PI*i/24)
     pts.push(new T.Vector3(x,y,z))
     if(i%3===0){
       const bulb=new T.Mesh(new T.SphereGeometry(.079,12,10),light)
       bulb.position.set(x,y-.1,z)
       pole(metal,x,y-.04,z,.032,.087)
       scene.add(bulb)
       bulbs.push(bulb)
     }
   }
   put(new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,.009,5),metal,0,0,0)
 }
 for(const [m,parts] of batches){
   const mesh=new T.Mesh(mergeGeometries(parts),m)
   mesh.castShadow=true
   mesh.receiveShadow=true
   scene.add(mesh)
 }
 // The camera can look over benches, chairs and the low edge of the dock.
 // Keep the stricter walking collisions separate from the camera boom.
 const highBlocks=blocks.filter(b=>b[4])
 function blocksView(x,z){
   if(abs(x-20)<9.6&&z<-9.8&&z>-18.4)return true
   if(highBlocks.some(([bx,bz,w,d])=>abs(bx-x)<w&&abs(bz-z)<d))return true
   return trunks.some(([tx,tz,r])=>(x-tx)**2+(z-tz)**2<r*r)
 }
 function allowed(x,z){
   if(x< -38||x>60||z>27||z< -24)return false
   if(lake(x,z)<8.15&&!(abs(x-20)<1.41&&z>2.12))return false
   if(abs(x-20)<9.6&&z<-9.8&&z>-18.4)return false
   for(const [bx,bz,a] of benches){
     const dx=x-bx,dz=z-bz
     if(abs(dx*cos(a)-dz*sin(a))<1.265&&abs(dx*sin(a)+dz*cos(a)-.055)<.527)return false
   }
   if(trunks.some(([tx,tz,r])=>(x-tx)**2+(z-tz)**2<r*r))return false
   return !blocks.some(([bx,bz,w,d])=>abs(bx-x)<w&&abs(bz-z)<d)
 }
 function floor(x,z){
   if(abs(x)<5.35&&z<-7.7&&z>-12)return .08
   if(abs(x-20)<1.51&&z>2&&z<5.48)return -1
   return height(x,z)
 }
 return {allowed,blocksView,floor,bells,bulbs}
}

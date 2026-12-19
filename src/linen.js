import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import { makeSunhat } from './sunhat.js'
import { clamp, ease } from './terrain.js'
const {sin,cos,PI,exp,abs,max,min} = Math

// Group the stitched islands of the rig by common positions, across UV seams.
function panels(g){
 const xyz=g.attributes.position,tri=g.index.array
 const parent=Array.from({length:xyz.count},(_,i)=>i),points=new Map()
 function find(i){
   let k=i
   while(k!==parent[k])k=parent[k]
   while(i!==k){const next=parent[i];parent[i]=k;i=next}
   return k
 }
 for(let i=0;i<xyz.count;i++){
   const key=xyz.getX(i)+','+xyz.getY(i)+','+xyz.getZ(i)
   if(points.has(key))parent[i]=points.get(key)
   else points.set(key,i)
 }
 for(let i=0;i<tri.length;i+=3){
   const k=find(tri[i])
   parent[find(tri[i+1])]=parent[find(tri[i+2])]=k
 }
 const counts=new Map()
 for(let i=0;i<xyz.count;i++)counts.set(find(i),(counts.get(find(i))||0)+1)
 const order=[...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a))
 if(counts.get(order[0])!==5154||counts.get(order[4])!==1293)throw Error('Unexpected clothing topology')
 return Array.from({length:xyz.count},(_,i)=>order.indexOf(find(i)))
}

export function dress(T,root){
 root.updateMatrixWorld(true)
 let body
 root.traverse(o=>{if(o.isSkinnedMesh)body=o})
 body.skeleton.update()
 const g=body.geometry=body.geometry.clone()
 const bones=body.skeleton.bones
 const bone=name=>bones.find(b=>b.name===name)
 const pos=g.attributes.position,parts=panels(g),tri=g.index.array
 const toModel=new T.Matrix4().fromArray(body.skeleton.boneMatrices,bones.indexOf(bone('hips')))
 const rawToMeters=new T.Vector3().setFromMatrixScale(toModel).x
 const v=new T.Vector3(),groups=[[],[],[]]
 const initial=Array.from({length:pos.count},(_,i)=>body.applyBoneTransform(i,new T.Vector3().fromBufferAttribute(pos,i)))
 for(let i=0;i<tri.length;i+=3){
   const a=tri[i],b=tri[i+1],c=tri[i+2],piece=parts[a]
   // Back pack, harness and trouser belt are separate pattern pieces.
   if([4,9,10,13].includes(piece))continue
   if(piece===1&&min(initial[a].y,initial[b].y,initial[c].y)>.57)continue
   const group=piece===0?1:piece===1?2:0
   groups[group].push(a,b,c)
 }
 for(let i=0;i<pos.count;i++){
   const {x,y,z}=initial[i]
   if(parts[i]===0){
     const waist=ease(1.32,1,y)*ease(.29,.16,abs(x))
     const puff=ease(.19,.31,abs(x))*ease(.48,.31,abs(x))
     const fold=(sin(x*98+z*9+y*8)*.002+sin(x*61-z*43-y*7)*.003)*ease(1.49,1.36,y)
     v.fromBufferAttribute(pos,i)
     const collar=ease(1.42,1.509,y)*ease(.135,.09,abs(x))
     v.y-=collar*.059/rawToMeters
     const shoulder=ease(1.18,1.34,y)*ease(.1,.22,abs(x))
     v.x+=(-x*waist*.14+puff*.009*Math.sign(x)-.025*shoulder*Math.sign(x))/rawToMeters
     v.y-=.018*shoulder/rawToMeters
     v.z+=(-z*waist*.16+fold+puff*z*.16)/rawToMeters
     pos.setXYZ(i,v.x,v.y,v.z)
   }
   if(parts[i]===1){
     const dx=x-Math.sign(x)*.098
     v.fromBufferAttribute(pos,i)
     v.x-=dx*.285/rawToMeters;v.z-=z*.28/rawToMeters
     pos.setXYZ(i,v.x,v.y,v.z)
   }
 }
 pos.needsUpdate=true
 g.clearGroups()
 let offset=0
 groups.forEach((list,i)=>{g.addGroup(offset,list.length,i);offset+=list.length})
 g.setIndex(groups.flat())

 const fabric=(color)=>new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:1})
 const linen=fabric(0xffebc9),stockings=fabric(0xc9a786)
 body.material=[body.material,linen,stockings]
 const hat=makeSunhat(T)
 hat.root.position.set(0,1.616,-.02)
 hat.root.rotation.set(-.042,-.06,.044)
 bone('head').attach(hat.root)

 // The skirt hangs from the waist, with the hem trailing the legs.
 const N=88,M=36,rows=M+1
 const shape=new T.BufferGeometry()
 const vertices=new T.BufferAttribute(new Float32Array(N*rows*3),3).setUsage(T.DynamicDrawUsage)
 const colors=[],index=[]
 for(let j=0;j<=M;j++)for(let k=0;k<N;k++){
    const a=k*2*PI/N
    const u=j/M
    const c=new T.Color(j<2?0x905337:j===M-2?0xebbe87:0xffebc9)
    c.multiplyScalar(.92+.07*sin(14*a+.32)+.035*cos(23*a+7*u))
    colors.push(c.r,c.g,c.b)
    if(j===M)continue
    const h=j*N+k,n=j*N+(k+1)%N
    index.push(h,h+N,n,n,h+N,n+N)
 }
 shape.setIndex(index)
 shape.setAttribute('position',vertices)
 shape.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const muslin=fabric(0xffffff)
 muslin.vertexColors=true
 const skirt=new T.Mesh(shape,muslin)
 skirt.receiveShadow=true
 skirt.frustumCulled=false
 root.add(skirt)

 const back=new T.Group()
 const strandColors=[0x321c14,0x482718,0x422317,0x562c18,0x382116]
 const locks=[]
 for(let i=0;i<19;i++){
   const q=i/18*2-1
   const a=q*1.52,sz=.278+.1*(1-q*q)+.014*sin(i*2)
   const points=[]
   for(let j=0;j<=10;j++){
     const f=j/10
     points.push(new T.Vector3(
       sin(a)*(.065+.028*sin(PI*f))+.015*sin(f*12+q*3)*f,
       1.631-sz*f,
       -.028-.083*cos(a)-.078*ease(.06,.72,f)+.014*cos(f*9+q*6)*f))
   }
   const line=new T.CatmullRomCurve3(points)
   const h=new T.TubeGeometry(line,14,.022,6,false)
   const attr=h.attributes.position
   for(let j=0;j<attr.count;j++){
     const f=Math.floor(j/7)/14
     const center=line.getPointAt(f)
     v.fromBufferAttribute(attr,j).sub(center).multiplyScalar(1-.96*ease(.44,1,f)).add(center)
     attr.setXYZ(j,v.x,v.y,v.z)
   }
   const hair=new T.Color(strandColors[(i*3)%5])
   const tint=[]
   for(let j=0;j<attr.count;j++)tint.push(hair.r,hair.g,hair.b)
   h.setAttribute("color",new T.Float32BufferAttribute(tint,3))
   locks.push(h)
 }
 const hair=new T.Mesh(mergeGeometries(locks),new T.MeshStandardMaterial({vertexColors:true,roughness:.79}))
 hair.receiveShadow=true;back.add(hair)
 bone('head').attach(back)
 // Keep the waist fitted during the arm and torso crossfades. Work in local
 // body coordinates so the garment also follows the slope and player heading.
 const inv=new T.Matrix4(),spine=new T.Matrix4(),waist=new T.Vector3()
 const hip=bone('hips'),mid=bone('spine')
 const torsoRest=new T.Matrix4().copy(mid.matrixWorld).invert()
 const left=bone('calf_L'),right=bone('calf_R'),footL=bone('foot_L'),footR=bone('foot_R')
 const p=new T.Vector3(),q=new T.Vector3(),l=new T.Vector3(),r=new T.Vector3()
 let age=0,swing=0,walk=0
 const arms=[bone('upperarm_L'),bone('upperarm_R')].map(b=>({b,q:b.quaternion.clone()}))
 const zAxis=new T.Vector3(0,0,1),spin=new T.Quaternion(),tweak=new T.Quaternion()
 const restore=()=>{for(const arm of arms)arm.b.quaternion.copy(arm.q)}
 const update=(dt,moving)=>{
   for(const {b,q} of arms){
     q.copy(b.quaternion)
     b.parent.updateWorldMatrix(true,false)
     b.parent.getWorldQuaternion(spin)
     spin.invert().multiply(root.quaternion)
     tweak.setFromAxisAngle(zAxis,.102*(b.name.endsWith('_L')?1:-1))
     tweak.premultiply(spin).multiply(spin.invert())
     b.quaternion.premultiply(tweak)
   }
   age+=dt;walk+=(moving-walk)*(1-exp(-6*dt))
   hat.update(dt,walk)
   root.updateMatrixWorld(true)
   inv.copy(root.matrixWorld).invert()
   spine.multiplyMatrices(inv,mid.matrixWorld).multiply(torsoRest)
   waist.setFromMatrixPosition(hip.matrixWorld).applyMatrix4(inv)
   p.setFromMatrixPosition(left.matrixWorld).applyMatrix4(inv)
   q.setFromMatrixPosition(right.matrixWorld).applyMatrix4(inv)
   l.setFromMatrixPosition(footL.matrixWorld).applyMatrix4(inv)
   r.setFromMatrixPosition(footR.matrixWorld).applyMatrix4(inv)
   const stride=clamp((l.z-r.z)*1.6,-1,1)
   swing+=(stride-swing)*(1-exp(-9*dt))
   const billow=.56*sin(age*1.56)+.36*sin(age*.73)+.21*sin(age*2.57)
   for(let j=0;j<=M;j++){
     const u=j/M,t=u*u,flare=u**1.46
     const w=.145+.082*ease(.025,.4,u)+.148*flare
     const depth=.124+.078*ease(.025,.45,u)+.14*flare
     for(let k=0;k<N;k++){
       const a=k*2*PI/N,ax=sin(a),az=cos(a)
       const phase=a+.028*sin(a*4+u*4)+.04*t*billow+.077*t*swing
       const folds=(.006+.105*u)*(.62*sin(phase*14)+.22*sin(phase*19)+.31*sin(phase*7+1))
       const f=1+folds
       const lift=t*(.012*sin(phase*5+age*.92)+.022*billow*ax+.022*swing*ax+.025*abs(stride))
       v.set(ax*w*f,1.063-u*.738+lift,az*depth*f-.004)
       if(j<2){v.x*=1.025;v.z*=1.04}
       const hx=v.x+waist.x+t*(billow*.044+.038*swing)
       const hy=v.y+waist.y-.896
       const hz=v.z+waist.z+t*(.46*(p.z+q.z)+.24*(l.z+r.z)+.12*stride*ax-.088*walk-.019*billow)
       v.applyMatrix4(spine)
       const blend=ease(.025,.46,u)
       vertices.setXYZ(j*N+k,v.x+(hx-v.x)*blend,v.y+(hy-v.y)*blend,v.z+(hz-v.z)*blend)
     }
   }
   vertices.needsUpdate=true
   shape.computeVertexNormals()
 }
 update(0,0)
 update.restore=restore
 return update
}

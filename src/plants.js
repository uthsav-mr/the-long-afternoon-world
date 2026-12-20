import * as T from 'three'
import {sin,cos,PI,tau,abs,max,min,hypot,height,path,clearing,lake,rand,pick,clamp} from './terrain.js'
export function nursery({scene,textures,time,breeze,mobile}){
 const cells=new Map(),trunks=[]
 const blanket={value:new T.Vector4(500,500,1,0)}
 const shake={value:new T.Vector4(0,0,0,0)}
 const mats=['flowers','trees','hedge','hedge'].map((key,i)=>{
   const grass=i===3
   const m=new T.MeshLambertMaterial({map:textures[key],side:T.DoubleSide,alphaTest:.38,vertexColors:true})
   m.customProgramCacheKey=()=>grass?'grass':'foliage'
   m.onBeforeCompile=s=>{
     s.uniforms.time=time
     s.uniforms.breeze=breeze
     s.uniforms.shake=shake
     s.vertexShader='uniform vec4 shake;\n'+s.vertexShader
     // Local arch flex is independent of player distance. The roots stay fixed.
     s.vertexShader='attribute float bend;uniform float time,breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`
       vec3 transformed=position;
       float gust=sin(.62*position.x+.37*position.z-1.82*time)+.54*sin(1.63*position.x-2.23*time+.22*position.y);
       transformed.x+=bend*(breeze+.25)*(.46+gust);
       transformed.z+=bend*.51*cos(position.z*1.76-time*1.8);
       vec3 offset=position-vec3(shake.xy,16.);
       float flex=max(0.,1.-dot(offset,offset)*.24)*bend;
       transformed.xz+=shake.zw*flex;
     `)
     if(grass){
       // Only mask blades directly under a laid blanket, never the surrounding beds.
       s.uniforms.blanket=blanket
       s.vertexShader='uniform vec4 blanket;varying vec2 clothLocal;\n'+s.vertexShader.replace('#include <project_vertex>',`
         vec2 d=transformed.xz-blanket.xy;
         clothLocal=vec2(dot(d,vec2(blanket.z,-blanket.w)),dot(d,blanket.wz));
         #include <project_vertex>
       `)
       s.fragmentShader='varying vec2 clothLocal;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`
         if(all(lessThan(abs(clothLocal),vec2(1.026,.808))))discard;
         #include <alphatest_fragment>
       `)
     }
     s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
       float pale=smoothstep(.044,.27,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));
       diffuseColor.rgb*=1.+pale*2.5;
     `).replace('#include <normal_fragment_begin>',`
       vec3 normal=normalize(mat3(viewMatrix)*vec3(-.05,1.,.1));`)
   }
   return m
 })
 // A curved, leaning spray. Layers cross each other at different depths and inclinations.
 function isShoreTree(x,z){return x>26&&z>19&&x<28}
 function spray(type,x,y,z,w,h,angle=rand(0,tau),lean=rand(-.21,.21),lum=rand(.75,1.15),roll=0){
   if((lake(x,z)<8.32&&y<0&&x>24)||(x<-25&&abs(z-14)<9&&h>2))return
   if(clearing(x,z)&&type<4&&x>5)return
   if(x>5&&x<13&&z>12.6&&z<20.8&&h>.12)return
   if(x>24&&x<56&&z>5&&z<24&&h>1.4&&!isShoreTree(x,z))return
   const atlas=type>>2,idx=type%4
   const key=atlas+':'+Math.floor(x/13)+':'+Math.floor(z/13)+':'+(type===10?'fine':'main')
   if(!cells.has(key))cells.set(key,{atlas,p:[],uv:[],c:[],b:[],elements:[],fine:type===10})
   const {p,uv,c,b,elements}=cells.get(key)
   const isTree=atlas===1
   const base=p.length/3,flip=rand()<.5&&type!==7&&type!==5
   const sx=cos(angle),sz=sin(angle)
   const bow=rand(-.14,.14)*w*(isTree?0:1)
   const amp=isTree?.056:type===8?.085:type===9?.026:type<2||type===10?.081:.044
   const scale=type===5?.15:.495
   const u0=(idx%2)*.5+.25,v0=idx<2?.75:.25
   const width=type===5?w*.30:w
   const rows=isTree?3:2,cols=type===10?1:2
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
     const u=i/cols-.5,v=j/rows
     const a=width*u*cos(roll)-h*(v-.5)*sin(roll)-(type===5?.054*width*v:0)
     const lift=h*(v-.5)*cos(roll)+width*u*sin(roll)+h*.5
     const across=lean*h*v+bow*(1.-u*u*4.)
     p.push(x+sx*a-sz*across,y+lift,z+sz*a+sx*across)
     uv.push(u0+u*scale*(flip?-1:1),v0+(v-.5)*.493)
     const q=lum*(isTree?.68+.44*v:.29+.74*v)
     c.push(q,q*1.01,q*.98)
     b.push(v*v*amp*min(h,1.3))
     if(i&&j){
       const n=base+(cols+1)*j+i
       elements.push(n-cols-2,n-cols-1,n,n,n-1,n-cols-2)
     }
   }
 }
 function clump(t,x,z,h,w=h,num=3,y=height(x,z)-.04,lum=1){
   const a=rand(0,PI)
   for(let i=0;i<num;i++){
     const r=a+i*PI/num+rand(-.13,.13)
     spray(t,x+rand(-.12,.12)*w,y,z+rand(-.12,.12)*w,w*rand(.84,1.12),h*rand(.85,1.15),r,rand(-.26,.26),lum*rand(.81,1.15),rand(-.15,.15))
   }
 }
 function tree(t,x,z,h,width=h,angle=0){
   if(lake(x,z)<8.15||x>24&&x<56&&z>5&&z<24&&!isShoreTree(x,z)||x<-25&&abs(z-14)<9)return
   const y=height(x,z)-.19
   if(!(x<-25&&abs(z-14)<9)&&!clearing(x,z))trunks.push([x,z,t===5?h*.088:.46])
   const count=t===5?4:t===7?1:3
   for(let i=0;i<count;i++)spray(t,x,y,z,width,h*(1+.009*i),angle+i*PI/count,0,rand(.78,1.08))
   if(t===4&&h>8){
     for(let i=0;i<12;i++){
       const a=rand(0,tau),f=rand(.17,.39)
       spray(8,x+cos(a)*width*f,y+h*rand(.26,.67),z+sin(a)*width*f,width*.33,h*.28,rand(0,tau),.08,.78,rand(-1,1))
     }
   }
 }
 function garden(){
   for(let i=0;i<135;i++){
     const a=i*2.39996,r=rand(36,58)
     const x=cos(a)*r,z=sin(a)*r
     if(abs(x)<32&&abs(z)<30)continue
     const h=rand(6,14)*(z<-18?.49:1)
     spray(pick([4,6,6,5]),x,height(x,z)-1,z,h*1.35,h,a+PI/2,0,.67)
   }
   for(let i=0;i<94;i++){
     const side=i%4
     const u=rand(-36,36),v=rand(30,36)
     const x=side===0?-v:side===1?v:u,z=side===2?-v:side===3?v:u
     if(x<-13&&z>8&&z<28||x>24&&z>-20&&z<26)continue
     tree(pick([4,6,5,6]),x,z,rand(6.5,15)*(z<-20?.53:1))
   }
   for(const [t,x,z,h,w] of [
     [5,-7,-13,13],[5,8,-14,11],[5,9.8,-17,13.5],[4,-12,-19,12],[6,11,-20,10],
     [5,-6.3,10.9,10.4],[5,-7.5,6,8],[5,7,3,8.8],[5,-7,20,8],[5,14,23,9.5],
     [6,7,12,5],[4,4,21.5,5.5],[4,-10,18,9],[4,-6,29,13],[6,9,27,11],
     [5,-23,-8,14],[4,-24,-12,12],[6,-14,-10,9],[4,-12,-7,8],
     [4,-25,0,12],[6,-28,-5,10],[5,-16,-16,11],[5,-28,4,12],
     [4,12,-10,10],[4,31,-20,12],[7,25,-13.3,10,13],[7,33,-18.4,8,11],
     [4,26,18,14],[4,15,15,7],[6,26,19,8],[6,19,22,8],
     [4,30,10,12],[5,-10,4,9],[4,-4.6,-3.17,6],[5,-19,25,12]
   ])tree(t,x,z,h,w??h)
   for(let i=0;i<450;i++){
     const a=rand(0,tau),r=rand(27,43)
     const x=r*cos(a),z=r*sin(a)
     if(clearing(x,z)||path(x,z)<2.5||lake(x,z)<10||abs(x)>37||abs(z)>34)continue
     clump(pick([9,9,8,11]),x,z,rand(1.4,3.6),rand(2.6,5),2)
   }
   for(let i=0;i< (mobile?4600:6900);i++){
     const x=rand(-32,32),z=rand(-28,31)
     if(lake(x,z)<8.2||abs(x)<6.4&&z<-7.5&&z>-21)continue
     const d=path(x,z)
     if(d<rand(.91,1.36)||clearing(x,z))continue
     const meadow=x<-10&&z>7
     const band=sin(x*.53+sin(z))+cos(z*.65+x*.6)+rand(-.51,.51)
     const grove=z>11&&x>10
     const dense=abs(x)<4.5&&z>0&&z<26
     if(d>3.5&&band<-.4&&!meadow&&!dense)continue
     let t=pick([10,10,11,9,9,2])
     if(meadow)t=pick([0,1,0,1,10,10])
     else if((band>.27||dense||d<1.9)&&!grove)t=pick([0,1,1,10,2,3,3])
     else if(grove)t=pick([11,9,10,11,2])
     const size=clamp(.48+(d-1)*.47,.45,grove?.75:1.2)
     const h=t===9?rand(1.18,2.18)*size* ((x>16&&x<23&&z>10&&z<18)?.35:1):t===10?rand(.32,.82):t<2?rand(.38,.86):size*rand(.7,1.44)
     clump(t,x,z,h,h*rand(1.,1.4),t<2||t===10?1:2)
   }
   // Deliberate sweeps of color run the length of the lawn.
   for(const s of [-1,1])for(let i=0;i<180;i++){
     const z=rand(-5,27),x=s*rand(1.37,3.9),d=path(x,z)
     if(d<1.22)continue
     const h=rand(.61,1.16)*min(1.28,d*.59)
     const t=pick(sin(z*.85+s)>.14?[3,3,0,1]:[2,1,2,1])
     clump(t,x,z,h,h*1.18,2)
   }
   for(let i=0;i<(mobile?3900:8500);i++){
     const x=rand(-30,30),z=rand(-23,30)
     if(lake(x,z)<8.15||abs(x)<5.8&&z<-7.4&&z>-21)continue
     const d=path(x,z)
     const h=d<.9?rand(.02,.07):rand(.085,.25)
     spray(10,x,height(x,z)-.047,z,h*rand(1.7,2.8),h,rand(0,PI),.12,.81)
   }
   for(const s of [-1,1]){
     for(let i=0;i<35;i++)clump(pick([2,3,9,9,11]),s*rand(5.5,6.9),rand(-19,-8),rand(.7,2.4),1.48,2)
     for(const y of [1.04,4.45])for(let k=-3;k<=3;k++)clump(pick([2,3,3]),3.85*s+k*.2,-11.6,.39,.47,2,y-.07)
     for(let j=0;j<17;j++)clump(pick([9,2,2]),s*4.94,-8.04,.74,.76,3,j*.19)
     for(let j=0;j<21;j++)clump(pick([2,9,9]),s*rand(2.4,5.15),rand(-11,-7.9),.68,1,2,3.24)
   }
 }
 function meadow(){
   // A low bank faces into the open sky on the far side of Poppy Hill.
   for(let i=0;i<610;i++){
     const x=rand(-29,-14),z=rand(10,22)
     if(path(x,z)<1.22||x<-25)continue
     const h=rand(.49,.97)
     clump(pick([0,0,1,1,1,10]),x,z,h,h*1.09,2)
   }
 }
 function finish(){
   meadow()
   for(let i=0;i<52;i++){
     const x=rand(24,66)
     tree(pick([4,6,5,6]),x,rand(-31,-22),rand(7,17))
     if(i<31)tree(pick([4,6,6]),rand(61,69),rand(-22,27),rand(7,14))
     if(i<27)tree(pick([4,6]),x,rand(26,36),rand(7,14))
   }
   for(const [x,z] of [[30,-16],[56,5],[50,-16],[38,-20],[27,21],[55,23]])tree(4,x,z,rand(7,12))
   for(let i=0;i<3500;i++){
     const x=rand(24,61),z=rand(-24,28)
     const d=lake(x,z)
     if(d<7.92||path(x,z)<1.17||z>7&&z<19&&x<54&&d>8.72)continue
     clump(pick(d<9?[10,10,11]:[11,10,9]),x,z,d<9?rand(.21,.8):rand(.42,1.36),rand(.35,1.16),1)
   }
   for(let i=0;i<1800;i++){
     const x=rand(-39,-25),z=rand(6,23)
     if(path(x,z)>1.3)clump(10,x,z,rand(.14,.59),rand(.28,.73),1)
   }
   for(const data of cells.values()){
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.Float32BufferAttribute(data.p,3))
     g.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2))
     g.setAttribute('color',new T.Float32BufferAttribute(data.c,3))
     g.setAttribute('bend',new T.Float32BufferAttribute(data.b,1))
     g.setIndex(data.elements)
     const normal=new Float32Array(data.p.length)
     for(let i=1;i<normal.length;i+=3)normal[i]=1
     g.setAttribute('normal',new T.BufferAttribute(normal,3))
     g.computeBoundingSphere()
     g.boundingSphere.radius+=.25 // allow for wind at the frustum edge
     const m=new T.Mesh(g,mats[data.fine?3:data.atlas])
     m.castShadow=!data.fine
     m.receiveShadow=true
     scene.add(m)
   }
   cells.clear()
 }
 function coverGrass(x=500,z=500,yaw=0){
   blanket.value.set(x,z,cos(yaw),sin(yaw))
 }
 return {clump,garden,finish,trunks,coverGrass,shake}
}

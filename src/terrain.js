import * as T from 'three'
export const {sin,cos,hypot,abs,PI,max,min,pow}=Math
export const tau=2*PI
export const clamp=(t,a=0,b=1)=>min(b,max(a,t))
let seed=201517
export function rand(a=0,b=1){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return a+(b-a)*seed/4294967296
}
export const pick=items=>items[Math.floor(rand(0,items.length))]
export const ease=(a,b,x)=>{const f=clamp((x-a)/(b-a));return f*f*(3-2*f)}
// A narrow inlet joins the falls to the wide, shallow lake.
export function lake(x,z){
  const a=hypot(x-20,z+4),b=hypot((x-39)/17,(z+3)/15)*15-6.88
  const t=max(0,1-abs(a-b)/5)
  return min(a,b)-1.25*t*t
}
export const benches=[[29,11.4,-.56],[39,14.6,0],[50,10.8,.63]]
export const clearing=(x,z)=> (x>24&&x<57&&z>5&&z<25)||(abs(x-9)<4&&abs(z-17)<4.1)||(x<-25&&z>7&&z<23)||(x>-15&&x<-5&&z>-7&&z<6)

export const waterY=-1.44
export function height(x,z){
  const r=lake(x,z)
  const ground=-1.88*ease(-7,18,z)+.19*sin(.32*x)*cos(.33*z)+.13*sin(.35*z+x*.18)+.5*sin(x*.19)
     +2.05*ease(8,23,-x)*ease(3,18,z) + 4*ease(28,47,hypot(min(x,22),z))
  const a=ground*ease(0,5,max(abs(x)-6,-z-21,z+7.5))
  const b=a*ease(2,6,hypot(x+19,z+6))
  const edge=8.12+.18*sin(x*2+z)+.1*cos(z*1.52)
  const shore= -1.14-2.4*ease(edge,edge-1.76,r)
  let level=T.MathUtils.lerp(shore,b,ease(8.7,14,r))
  if(x>21){
    const v=ease(21,29,x)
    const bank=-1.14+.3*ease(9,16,r)+.14*cos(x*.35+z*.4)*ease(10,17,r)
    const high=5*ease(21,32,-z)+3*ease(56,62,x)
    level=T.MathUtils.lerp(level,bank+high,v*ease(8.4,10.5,r))
  }
  level=T.MathUtils.lerp(-1.95,level,ease(2.2,4.5,max(abs(x-9),abs(z-16))))
  const hill=ease(22,33,-x)*ease(1,11,z)*ease(29,20,z)
  return T.MathUtils.lerp(level,4.5+.31*cos(x*.4+z*.4)-.14*max(0,-x-34)**2,hill)
}
export const routes=[
 [[0,29],[0,23],[0,16],[0,7],[0,1],[0,-10]],
 [[0,8],[-7,8],[-13,12],[-18,15],[-24,12],[-25,4],[-19,-1],[-19,-7],[-17,-12],[-10,-13],[-7,-7],[0,-5]],
 [[0,-2],[-9,-1],[-15,-4],[-19,-6]],
 [[0,7],[7,9],[13,14],[19,15],[24,12],[24,7],[20,5],[14,4],[9,0],[8,-6],[4,-7],[0,-6]],
 [[0,23],[8,23],[16,21],[19,15]],
 [[0,23],[-9,23],[-16,20],[-18,15]],
 [[-19,-3],[-13,2],[-12,8],[-13,12]],
 [[-23,12],[-27,14],[-33,14]],
 [[6,23],[9,20],[12,17],[14,14]],
 [[23,9],[29,13.4],[39,17],[51,13],[57,6],[58,-6],[53,-17],[43,-21],[34,-20],[22,-21],[9,-19],[8,-7]],
 [[19,21],[27,23],[36,22],[39,17]]
]
const segments=[]
for(const route of routes){
  const spline=new T.CatmullRomCurve3(route.map(([x,z])=>new T.Vector3(x,0,z)))
  const points=spline.getSpacedPoints(Math.round(spline.getLength()/1.7))
  points.slice(1).forEach(({x,z},i)=>{
    const a=points[i],dx=x-a.x,dz=z-a.z
    segments.push([a.x,a.z,dx,dz,1/(dx*dx+dz*dz)])
  })
}
export function path(x,z){
  let best=100
  if(abs(x)<5.4&&z<-7.5&&z>-21)return 0
  for(let i=0;i<segments.length;i++){
    const a=segments[i]
    const px=x-a[0],pz=z-a[1]
    if(px*px+pz*pz>best+4*Math.sqrt(best)+5)continue
    const t=clamp((px*a[2]+pz*a[3])*a[4])
    const u=px-t*a[2],v=pz-t*a[3]
    best=min(best,u*u+v*v)
  }
  return Math.sqrt(best)
}
export function terrain({scene,textures,walkingShadows}) {
 const geo=new T.PlaneGeometry(146,126,448,390).rotateX(-PI/2)
 const pos=geo.attributes.position
 const cols=[]
 for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),z=pos.getZ(i)
   pos.setY(i,height(x,z))
   let d=x>62||x<-41||abs(z)>34?6:path(x,z)
   const n=sin(1.72*x+z)*.07+sin(2.53*z-.49*x)*.08+sin(3*x+2*z)*.05
   const track=ease(1.22,.27,d+n)*(.66+.12*sin(x*.7+z))* (abs(x)<1.5&&z>2?.36:1)
   const shade=(.87+.14*sin(.7*x+z*.21)+n)*(clearing(x,z)?.92:.58+.42*ease(3,1,d))
   cols.push(track,shade,ease(8.95,8.1,lake(x,z)))
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(cols,3))
 geo.computeVertexNormals()
 const mat=new T.MeshLambertMaterial({map:textures.grass,vertexColors:true})
 mat.onBeforeCompile=s=>{
   s.uniforms.walkerMat=walkingShadows.mat
   s.uniforms.walkerCast=walkingShadows.image
   s.vertexShader='varying vec3 castUv; uniform mat4 walkerMat;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     castUv=(walkerMat*vec4(position,1.)).xyz;
   `)
   s.fragmentShader='varying vec3 castUv;uniform sampler2D walkerCast;\n'+s.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      vec2 u=castUv.xy*.5+.5;
      float edge=max(abs(castUv.x),abs(castUv.y));
      if(edge<1.){
        vec2 p=vec2(.0015,0.);
        float occlusion=texture2D(walkerCast,u).r*.28;
        occlusion+=(texture2D(walkerCast,u+p).r+texture2D(walkerCast,u-p).r+
           texture2D(walkerCast,u+p.yx).r+texture2D(walkerCast,u-p.yx).r)*.18;
        occlusion*=1.-smoothstep(.8,1.,edge);
        reflectedLight.directDiffuse*=1.-.90*occlusion;
        reflectedLight.indirectDiffuse*=1.-.21*occlusion;
      }
   `)
   s.uniforms.trail={value:textures.path}
   s.fragmentShader='uniform sampler2D trail;\n'+s.fragmentShader.replace('#include <map_fragment>',`
     vec2 uvG=vMapUv*39.;
     vec3 lawn=texture2D(map,uvG).rgb * texture2D(map,uvG*.316+vec2(.21,.43)).rgb*vec3(.91,2.75,.85);
     vec3 pathCol=texture2D(trail,vMapUv*54.).rgb;
     float grit=texture2D(map,uvG*2.3).g;
     float weight=smoothstep(.04,.79,vColor.r+grit*.66-.14);
     diffuseColor.rgb=mix(lawn*1.53,pathCol*vec3(.78,.66,.45),weight)*vColor.g;
     diffuseColor.rgb=mix(diffuseColor.rgb,pathCol*.5,vColor.b);
   `).replace('#include <color_fragment>','')
 }
 const mesh=new T.Mesh(geo,mat)
 mesh.receiveShadow=true
 scene.add(mesh)
}

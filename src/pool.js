import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {sin,cos,PI,tau,waterY,lake,height,rand,clamp} from './terrain.js'
export function pool({scene,camera,textures,time,mobile}){
 const simple=Reflector.ReflectorShader
 const mirror=new Reflector(new T.PlaneGeometry(47,33),{
   textureWidth:mobile?384:768,textureHeight:mobile?280:480,multisample:0,
   shader:{uniforms:{...simple.uniforms,t:{value:0},rock:{value:null}},
   vertexShader:`uniform mat4 textureMatrix;
   varying vec4 vUv;
   varying vec3 world;
   void main(){
     vUv=textureMatrix*vec4(position,1.);
     world=(modelMatrix*vec4(position,1.)).xyz;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
   fragmentShader:`uniform sampler2D tDiffuse,rock;
    uniform float t;
    varying vec4 vUv;
    varying vec3 world;
    void main(){
      vec2 p=world.xz;
      // The two basins meet at a narrow channel. Keep the plane off low land.
      float a=length(p-vec2(20.,-4.));
      float b=length((p-vec2(39.,-3.))/vec2(17.,15.))*15.-6.88;
      float channel=max(0.,1.-abs(a-b)*.2);
      float shore=min(a,b)-1.25*channel*channel;
      if(shore>8.63)discard;
      float d=length(p-vec2(20.,-9.35));
      float ripples=sin(16.*d-6.8*t)*exp(-.45*d);
      float quiet=smoothstep(6.,16.,d);
      float phase=t*(1.-.43*quiet);
      vec2 duv=texture2D(rock,p*vec2(.21,.76)+vec2(.015,.045)*phase).rg-.29;
      float nw=sin(p.y*17.+sin(p.x*3.+phase)+phase*1.56)+sin(p.y*39.+p.x*3.-phase*2.)*.4;
      // Occasional rings spread out where a fish rises to the surface.
      float cycle=floor(t/7.);
      vec2 center=vec2(39.,.5)+vec2(9.,4.)*sin(vec2(1.91,2.45)*cycle+vec2(0.,1.));
      float age=mod(t,7.);
      float r=length(p-center)-.72*age;
      float ring=sin(37.*r)*exp(-14.*r*r)*(1.-smoothstep(.8,4.1,age));
      vec2 wave=(duv*vec2(.042,.095)+vec2(.002,.0042)*nw)*(1.-.5*quiet);
      vec2 uv=clamp(vUv.xy/vUv.w+wave+vec2(0.,ripples*.019+ring*.011),.002,.998);
      vec3 ref=texture2D(tDiffuse,uv).rgb;
      float f=abs(normalize(cameraPosition-world).y);
      vec3 floorColor=texture2D(rock,p*.27+duv*.07).rgb*vec3(.053,.26,.207);
      float bank=smoothstep(5.6,8.2,shore);
      vec3 c=mix(vec3(.004,.097,.092)+floorColor*(.5+nw*.18+bank),ref*vec3(.48,.7,.59),.87-.6*f-.15*f*bank);
      c=mix(c,c*vec3(.78,.98,.9)+vec3(.002,.019,.017),quiet);
      c+=smoothstep(.17,.44,duv.g)*max(0.,nw)*.41+.092*max(0.,ring);
      c+=vec3(.81,.79,.75)*clamp((.41+ripples+duv.x)*exp(-d*1.39),0.,1.);
      gl_FragColor=vec4(c,1.);
    }`}
 })
 mirror.material.uniforms.rock.value=textures.moss
 mirror.material.uniforms.t=time
 mirror.rotation.x=-PI/2
 mirror.position.set(34,waterY,-3)
 scene.add(mirror)
 const waterfall=new T.Mesh(new T.PlaneGeometry(1,1,30,46),new T.ShaderMaterial({
   transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{t:time,rock:{value:textures.moss}},
   vertexShader:`varying vec2 v;uniform float t;
   void main(){
     v=uv;
     float a=1.-uv.y;
     vec3 p=vec3(position.x*(1.83+.5*a)+.083*sin(a*7.+t+position.x),-a*a*7.71,2.26*a+.14*cos(uv.x*26.)+.05*sin(t*3.-a*19.));
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
   fragmentShader:`uniform float t;uniform sampler2D rock;varying vec2 v;
    void main(){
      float a=texture2D(rock,vec2(v.x*1.2,v.y*.12+t*.105)).r;
      float b=texture2D(rock,vec2(v.x*.16,v.y*.023+t*.027)).g;
      float l=texture2D(rock,vec2(v.x*.42,v.y*.027+.06*t)).g;
      float f=smoothstep(0.,.17,min(v.x,1.-v.x)+.29*b-.09);
      float brightness=clamp(.18+.79*b+.77*a+.39*l,.0,1.4);
      gl_FragColor=vec4(vec3(1.14,1.1,1.03)*brightness,f*clamp(.31+l+b,0.,.94));
    }`
 }))
 waterfall.position.set(20,6.01,-11.78)
 waterfall.frustumCulled=false
 scene.add(waterfall)
 const sprayG=new T.BufferGeometry(),dots=[]
 for(let i=0;i<700;i++)dots.push(rand(-1,1),rand(),rand())
 sprayG.setAttribute('position',new T.Float32BufferAttribute(dots,3))
 const spray=new T.Points(sprayG,new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{t:time},vertexShader:`
   uniform float t;
   varying float a;
   void main(){
     float age=fract(t*(.63+position.z*.35)+position.y);
     vec3 p=vec3(position.x*(.93+age*1.14),sin(age*3.14)*position.z*1.06,age*position.z*1.78);
     vec4 eye=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*eye;
     a=.22*(1.-age);
     gl_PointSize=(42.+position.z*219.)/max(-eye.z,1.);
   }`,fragmentShader:`varying float a; void main(){
    gl_FragColor=vec4(.87,.855,.778,a*(1.-smoothstep(.02,.49,length(gl_PointCoord-.5))));
   }`
 }))
 spray.position.set(20,-1.33,-9.67)
 scene.add(spray)
 const pads=new T.InstancedMesh(new T.CircleGeometry(1,17,.12,6.01),new T.MeshLambertMaterial({color:0x56814c,side:T.DoubleSide}),224)
 const petal=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshLambertMaterial({color:0xffc1bb,emissive:0x542b1a}),320)
 const piece=new T.Object3D()
 for(let i=0;i<pads.count;i++){
    const pond=i<84
    const a=pond?pickSide(i)+rand(-.22,.22):[1.83,.95,.57,.13,2.25][i%5]+rand(-.088,.088)
    const dist=pond?rand(5.8,7.52):rand(12.73,14.39)
    const x=pond?20+cos(a)*dist:39+cos(a)*dist*17/15,z=(pond?-4:-3)+sin(a)*dist,r=rand(.089,.31)
    piece.rotation.set(-PI/2,0,rand(0,tau))
    piece.scale.set(r,r*.84,1)
    piece.position.set(x,waterY+rand(.009,.037),z)
    piece.updateMatrix()
    pads.setMatrixAt(i,piece.matrix)
    if(i%7===0)for(let j=0;j<10;j++){
       const a=j*2.4
       piece.position.set(x+.058*cos(a),waterY+.078,z+.058*sin(a))
       piece.rotation.set(0,-a,.32+j*.08,'YXZ')
       piece.scale.set(.081,.024,.032)
       piece.updateMatrix()
       petal.setMatrixAt(i/7*10+j,piece.matrix)
    }
 }
 function pickSide(i){return [2.36,.57,3.4,1.02][i%4]}
 scene.add(pads,petal)
 shoreDetail(scene,textures,time)
 const rings=Array.from({length:5},()=>{
   const m=new T.Mesh(new T.RingGeometry(.956,1,64),new T.MeshBasicMaterial({color:0xffefce,transparent:true,opacity:0,depthWrite:false}))
   m.rotation.x=-PI/2
   scene.add(m)
   return m
 })
 const stone=new T.Mesh(new T.SphereGeometry(.067,9,6),new T.MeshLambertMaterial({color:0x716152}))
 stone.visible=false
 scene.add(stone)
 let thrown=-20,last=0,drift=0
 function update(){
   mirror.visible=lake(camera.position.x,camera.position.z)<24
   const age=time.value-thrown
   if(age>5)return
   for(let i=0;i<5;i++){
     const elapsed=age-.55-i*.36
     if(elapsed>=0&&i===last){window.gardenSound.splash(1-.17*i);last++}
     const r=rings[i]
     r.position.set(20+drift*(i+1),waterY+.012, .32-i*1.66)
     r.scale.setScalar(.06+Math.max(0,elapsed)*.89)
     r.material.opacity=elapsed<0?0:.62*clamp(1-elapsed/2.3)
   }
   stone.visible=age<1.99
   if(stone.visible){
     const hop=(age-.55)/.36
     const a=age<.55?age/.55:1+hop
     const lift=age<.55?1.1*(1-a*a):(.76-.16*hop)*Math.abs(sin(hop*PI))
     stone.position.set(20+a*drift,waterY+lift,1.98-a*1.66)
   }
 }
 update.skip=()=>{
   if(time.value-thrown<2)return
   drift=rand(-.5,.5);thrown=time.value;last=0
 }
 return update
}

function shoreDetail(scene,textures,time){
 // Isolate this small shoreline scatter from the random stream used by wildlife.
 let seed=257
 function roll(a,b){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   return a+(b-a)*seed/4294967296
 }
 const pebbles=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),
   new T.MeshLambertMaterial({map:textures.stone,color:0xa49a87}),540)
 const piece=new T.Object3D()
 let count=0
 for(let i=0;i<30;i++){
   const theta=roll(-1.74,2.6)
   if(theta>1.04&&theta<1.46)continue
   for(let j=0;j<18;j++){
     const a=theta+roll(-.061,.061),r=roll(14.5,15.44)
     const x=39+17*r*cos(a)/15,z=-3+r*sin(a)
     const size=roll(.055,.23)*(j<3?1.45:.56)
     const y=height(x,z)
     if(y<waterY-size*.79)continue
     piece.position.set(x,y-size*.15,z)
     piece.rotation.set(roll(-.36,.36),a+roll(-.77,.77),roll(-.26,.26))
     piece.scale.set(size,size*roll(.36,.86),size*roll(.63,1.35))
     piece.updateMatrix()
     pebbles.setMatrixAt(count,piece.matrix)
     pebbles.setColorAt(count,new T.Color().setScalar(roll(.48,1.33)))
     count++
   }
 }
 pebbles.count=count
 pebbles.receiveShadow=pebbles.castShadow=true
 scene.add(pebbles)
 // Tapered leaves and ochre seed heads grow in small clumps just off the bank.
 const stalks=new T.InstancedMesh(new T.CylinderGeometry(.004,.0065,1,5),new T.MeshLambertMaterial({color:0x758238}),80)
 const heads=new T.InstancedMesh(new T.CapsuleGeometry(.016,.125,2,7),new T.MeshLambertMaterial({color:0x763414}),80)
 const points=[],colors=[],indices=[]
 count=0
 for(const theta of [1.89,1.363,.972,.643,-.334,-1.25,-1.684,2.27]){
   for(let k=0;k<10;k++){
     const a=theta+roll(-.034,.034),r=roll(14.39,14.94)
     const x=39+17*r*cos(a)/15,z=-3+r*sin(a)
     const y=Math.min(waterY,height(x,z))-.09
     const h=roll(.53,1.24),angle=roll(-.25,.25)
     piece.rotation.set(0,0,angle)
     piece.position.set(x-.5*h*sin(angle),y+.5*h*cos(angle),z)
     piece.scale.set(1,h,1)
     piece.updateMatrix()
     stalks.setMatrixAt(count,piece.matrix)
     piece.position.set(x-h*sin(angle),y+h*cos(angle),z)
     piece.scale.setScalar(roll(.8,1.27))
     piece.updateMatrix()
     heads.setMatrixAt(count++,piece.matrix)
     for(let j=0;j<12;j++){
       const direction=roll(0,tau),turn=roll(-.54,.54)
       const lean=roll(.15,.45),reach=roll(.39,.94)*h
       const start=points.length/3
       for(let i=0;i<=4;i++){
         const u=i/4,along=lean*u*u,w=.020*(1-u*u*.98)
         const green=.037+.21*u
         for(const s of [-1,1]){
           points.push(x+along*cos(direction)+s*w*sin(direction+turn),
            y+reach*(u-.19*u*u),z+along*sin(direction)-s*w*cos(direction+turn))
           colors.push(green*.65,green,.014)
         }
         if(i){
           const n=start+i*2
           indices.push(n-2,n-1,n,n-1,n+1,n)
         }
       }
     }
   }
 }
 stalks.count=heads.count=count
 const blades=new T.BufferGeometry()
 blades.setAttribute('position',new T.Float32BufferAttribute(points,3))
 blades.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 blades.setIndex(indices)
 blades.computeVertexNormals()
 const leaf=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
 leaf.onBeforeCompile=s=>{
   s.uniforms.time=time
   s.vertexShader='uniform float time;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     vec3 transformed=position;
     float bend=max(0.,position.y+1.44);
     transformed.x+=bend*bend*.14*sin(position.x*.54+position.z*.81-time*1.47);
   `)
 }
 const reeds=new T.Mesh(blades,leaf)
 reeds.castShadow=reeds.receiveShadow=true
 scene.add(stalks,heads,reeds)
}

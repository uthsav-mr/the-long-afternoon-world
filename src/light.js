import * as T from 'three'
export async function createView(canvas) {
  const renderer = new T.WebGLRenderer({canvas, powerPreference:'high-performance',antialias:false, preserveDrawingBuffer:true})
  const textures={}
  const loader=new T.TextureLoader()
  await Promise.all(Object.entries(ART).filter(([key])=>!/^(ref|display|sans|italic)/.test(key)).map(async ([key,url])=>{
    const t=await loader.loadAsync(url)
    t.colorSpace=T.SRGBColorSpace
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.anisotropy=['grass','path','wood','stone','roof'].includes(key)?6:1
    textures[key]=t
  }))
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(55,1,.045,180)
  camera.rotation.order='YXZ'
  const mobile=matchMedia('(pointer:coarse)').matches
  const sun=new T.DirectionalLight(0xffdcaa,5.7)
  // Keep the angle of the afternoon sun while framing both sides of the lake.
  sun.target.position.set(11,3,0)
  sun.position.set(-37,54,30)
  scene.add(sun.target)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-51,right:52,bottom:-42,top:52,near:.5,far:132})
  const shade=Math.min(mobile?2048:4096,renderer.capabilities.maxTextureSize)
  sun.shadow.mapSize.set(shade,shade)
  sun.shadow.bias=-.00023
  sun.shadow.normalBias=.027
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  scene.add(sun,new T.HemisphereLight(0xfff8ed,0xffd098,.78))
  scene.fog=new T.FogExp2(0x908975,.0107)
  const time={value:0}, breeze={value:0.4}
  const sky=new T.Mesh(new T.SphereGeometry(135,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{image:{value:textures.sky},time},
    vertexShader:`varying vec3 direction;
    void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D image;
    uniform float time;
    varying vec3 direction;
    void main(){
      vec3 d=normalize(direction);
      float y=asin(clamp(d.y,-1.,1.));
      vec2 st=vec2(atan(d.z,d.x)/6.283185+.475+time*.00005,.518+y*.305);
      vec3 s=texture2D(image,st).rgb;
      float cloud=smoothstep(.215,.86,s.r);
      vec3 blue=mix(vec3(.057,.116,.19),vec3(.012,.04,.095),smoothstep(.0,.68,d.y));
      vec3 c=mix(blue,vec3(.88,.61,.48),cloud*.96);
      c+=max(0.,s.r-.90)*vec3(4.,3.,1.9);
      c=mix(vec3(.53,.41,.28),c,smoothstep(-.14,.12,d.y));
      gl_FragColor=vec4(c,1.);
    }`
  }))
  sky.renderOrder=3
  scene.add(sky)
  const useHDR=renderer.extensions.has('EXT_color_buffer_float')
  const target=new T.WebGLRenderTarget(1,1,{type:useHDR?T.HalfFloatType:T.UnsignedByteType,depthTexture:new T.DepthTexture(1,1)})
  const postCamera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const post=new T.Scene()
  const res={value:new T.Vector2(1,1)},focus={value:0}
  const closeFocus={value:0}
  const film=new T.ShaderMaterial({
    uniforms:{image:{value:target.texture},depth:{value:target.depthTexture},time,res,focus,closeFocus},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;
    uniform sampler2D image,depth;
    uniform vec2 res;
    uniform float time,focus,closeFocus;
    float grain(vec2 p) {
      vec3 f=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      f+=dot(f,f.yzx+33.33);
      return fract((f.x+f.y)*f.z);
    }
    void main(){
      vec2 off=v-.5;
      float vignette=1.-.58*dot(off,off);
      float dist=.045/(1.00025-texture2D(depth,v).r);
      float radius=.79+(1.-closeFocus)*(1.-smoothstep(.13,1.75,dist))*6.+focus*smoothstep(4.,23.,dist)*4.;
      vec2 pixel=1./res;
      vec3 base=texture2D(image,v).rgb;
      vec3 blur=vec3(0.), glow=vec3(0.);
      vec2 dir=vec2(.7071,.7071);
      for(int i=0;i<8;i++){
        dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
        blur+=texture2D(image,v+dir*pixel*radius*sqrt((float(i)+.5)/8.)).rgb;
        vec3 tap=texture2D(image,v+dir*pixel*(3.+float(i)*1.65)).rgb;
        glow+=max(tap-.24,vec3(0.));
      }
      vec3 c=mix(base,blur*.125,smoothstep(.28,1.,radius)*.94+.06);
      c+=glow*.029*vec3(1.,.74,.47);
      c*=vignette;
      // Film response in display space, keyed off the five reference prints.
      float sky=smoothstep(.002,.048,c.b-c.r);
      float leaf=smoothstep(.0,.07,c.g-c.b)*smoothstep(-.035,.04,c.g-c.r);
      c=mix(c,vec3(.81*c.g+.21*c.r,.83*c.g+.11*c.r,.61*c.b+.063*c.g),leaf*.88);
      vec3 ink=vec3(.161,.149,.081);
      vec3 paper=vec3(1.04,.874,.756);
      vec3 grade=ink+(paper-ink)*(1.-exp(-pow(max(c,vec3(0.)),vec3(.84))*1.90));
      vec3 cool=vec3(.144,.159,.162)+vec3(.66,.68,.73)*(1.-exp(-c*1.37));
      grade=mix(grade,cool,sky);
      float grit=grain(gl_FragCoord.xy+mod(floor(time*16.),151.))+grain(gl_FragCoord.yx+25.91)-1.;
      gl_FragColor=vec4(grade+grit*(.039+.025*grade.g),1.);
    }`
  })
  post.add(new T.Mesh(new T.PlaneGeometry(2,2),film))
  // A second small orthographic pass keeps shadows attached to moving
  // feet, paws and fabric. The full canopy shadow remains cached.
  const size=mobile?448:768
  const silhouettes=new T.WebGLRenderTarget(size,size,{depthBuffer:false})
  const ray=new T.OrthographicCamera(-9,9,9,-9,.05,54)
  ray.layers.set(2)
  const solid=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide})
  const walkingShadows={mat:{value:new T.Matrix4()},image:{value:silhouettes.texture}}
  const key=sun.position.clone().sub(sun.target.position).normalize().multiplyScalar(26)
  const center=new T.Vector3()
  function drawShadows(){
    center.copy(camera.position)
    ray.position.copy(center).add(key)
    ray.lookAt(center)
    ray.updateMatrixWorld()
    walkingShadows.mat.value.multiplyMatrices(ray.projectionMatrix,ray.matrixWorldInverse)
    renderer.setRenderTarget(silhouettes)
    scene.overrideMaterial=solid
    const cache=renderer.shadowMap.needsUpdate
    renderer.shadowMap.needsUpdate=false
    renderer.render(scene,ray)
    renderer.shadowMap.needsUpdate=cache
    scene.overrideMaterial=null
  }
  let quality=1
  function resize(q=quality){
    quality=q
    const w=innerWidth,h=innerHeight
    const scale=Math.min(devicePixelRatio,1.6,Math.sqrt((mobile?1320000:2490000)/(w*h)))*quality
    renderer.setPixelRatio(scale)
    renderer.setSize(w,h,false)
    renderer.getDrawingBufferSize(res.value)
    target.setSize(res.value.x,res.value.y)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize',()=>resize())
  function render(){
    sky.position.copy(camera.position)
    drawShadows()
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(post,postCamera)
  }
  return {renderer,scene,camera,walkingShadows,render,resize,textures,time,breeze,focus,closeFocus,mobile}
}

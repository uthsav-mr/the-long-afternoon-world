// Self-service pantry. Local origin is the centre of the timber frame.
export function kiosk(T, textures, put, ground) {
  const tau = 2*Math.PI
  function cloth(width, height, draw) {
    const canvas=document.createElement('canvas')
    canvas.width=width
    canvas.height=height
    const ctx=canvas.getContext('2d')
    draw(ctx)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    return map
  }
  const material=(tint,map=null,gain=1)=>new T.MeshLambertMaterial({
    color:new T.Color(tint).multiplyScalar(gain),map,side:T.DoubleSide
  })
  const timber=material(0xffe4c0,textures.wood,2.85)
  const walnut=material(0xffdbb7,textures.wood,1.28)
  const ivory=material(0xfff2d7), oxblood=material(0xb73c2c)
  const brass=material(0xd39b50), leaf=material(0x456439)
  const crust=material(0xcf853f), score=material(0xffd291)
  const lemon=material(0xf8c331), orange=material(0xe45915)
  const glass=new T.MeshPhongMaterial({color:0x244c28,specular:0xb6c68c,shininess:58,emissive:0x071708})
  const willow=material(0xe2b474,cloth(512,256,c=>{
    c.fillStyle='#64462f'
    c.fillRect(0,0,512,256)
    for(let j=0;j<32;j++)for(let i=-1;i<32;i++) {
      const x=i*16+(j%2)*8,y=j*8
      const ribbon=c.createLinearGradient(x,y,x+2,y+7)
      ribbon.addColorStop(0,'#cba17f')
      ribbon.addColorStop(.28,'#fff8ca')
      ribbon.addColorStop(1,'#b07d4d')
      c.fillStyle=ribbon
      c.beginPath()
      c.roundRect(x,y,15.5,7.5,3)
      c.fill()
    }
  }))
  const gingham=material(0xfff6eb,cloth(512,256,c=>{
    c.fillStyle='#fff6d7'
    c.fillRect(0,0,512,256)
    c.fillStyle='rgba(155,37,23,.57)'
    for(let i=0;i<512;i+=36) {
      c.fillRect(i,0,18,256)
      c.fillRect(0,i,512,18)
    }
  }))
  const plaque=material(0xffffff,cloth(1024,320,c=>{
    c.fillStyle='#fbefd0'
    c.fillRect(0,0,1024,320)
    c.strokeStyle='#763e29'
    c.lineWidth=5
    c.strokeRect(13,13,998,294)
    c.lineWidth=2
    c.strokeRect(22,22,980,276)
    c.textAlign='center'
    c.fillStyle='#462f20'
    c.font='154px GardenItalic, Georgia, serif'
    c.fillText('Picnic Café',512,167,824)
    c.font='51px GardenSans, sans-serif'
    c.fillText('In RarePark, everything is free',512,266,784)
    for(const x of [80,944]) {
      c.fillStyle='#627040'
      for(let i=0;i<7;i++) {
        c.beginPath()
        c.ellipse(x,154,8,31,tau*i/7,0,tau)
        c.fill()
      }
      c.fillStyle='#c88931'
      c.beginPath()
      c.arc(x,154,11,0,tau)
      c.fill()
    }
  }))
  plaque.emissiveMap=plaque.map
  plaque.emissive.setRGB(.18,.18,.18)
  const display=new T.Group()
  display.position.set(9,ground,16)
  let loose=false
  function place(g,m,x,y,z,rx=0,ry=0,rz=0){
    if(!loose)return put(g,m,x+9,ground+y,z+16,rx,ry,rz)
    const piece=new T.Mesh(g,m)
    piece.position.set(x,y,z)
    piece.rotation.set(rx,ry,rz)
    piece.receiveShadow=true
    display.add(piece)
  }
  const board=(m,x,y,z,w,h,d,rx,ry,rz)=>place(new T.BoxGeometry(w,h,d),m,x,y,z,rx,ry,rz)
  function oval(m,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    place(new T.SphereGeometry(1,12,8).scale(w,h,d),m,x,y,z,rx,ry,rz)
  }
  function turned(m,x,y,z,profile,scaleX=1) {
    const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),24)
    place(g.scale(scaleX,1,1),m,x,y,z)
  }

  // Lower cabinet, counter rail and three open shelves.
  board(walnut,0,.418,0,3.02,.942,1.37)
  for(let j=-8;j<=8;j++) board(timber,j*.179,.46,.697,.173,.86,.033)
  for(const y of [.096,.827])board(walnut,0,y,.717,3.09,.105,.05)
  for(const side of [-1,1]) {
    for(const z of [-.661,.661]) {
      board(timber,side*1.488,1.165,z,.094,2.49,.105)
      board(walnut,side*1.488,.063,z,.144,.221,.14)
      board(timber,side*1.306,2.15,z,.077,.536,.086,0,0,side*.746)
    }
    for(let i=0;i<6;i++)board(timber,side*1.516,.19+i*.119,0,.039,.11,1.25)
  }
  board(timber,0,.928,0,3.24,.092,1.58)
  board(brass,0,.909,.795,3.2,.008,.012)
  board(walnut,0,.494,.752,1.84,.599,.08)
  place(new T.PlaneGeometry(1.785,.558),plaque,0,.494,.796)
  for(const s of [-1,1])for(const y of [.245,.743])oval(brass,s*.862,y,.801,.011,.011,.008)
  for(const y of [1.45,1.89]) {
    board(walnut,0,y-.021,-.504,3.016,.042,.383)
    board(timber,0,y+.037,-.69,2.93,.146,.043)
    for(const s of [-1,1])board(timber,s*1.26,y-.091,-.525,.05,.341,.044,-.86)
  }
  for(const z of [-.677,.677])board(walnut,0,2.345,z,3.28,.133,.138)
  for(const x of [-1.49,0,1.49])board(walnut,x,2.349,0,.135,.128,1.81)

  // Each cloth gore has a round hem, and a slight sag between the trestles.
  const stripe=3.6/13
  for(let i=-6;i<=6;i++) {
    const fabric=i%2===0?oxblood:ivory
    const vertices=[],uv=[],index=[]
    const rows=[[0,2.78],[.46,2.604],[1,2.455],[1.022,2.267],[1.025,2.219]]
    for(let r=0;r<rows.length;r++) {
      const [z,y]=rows[r]
      for(let j=0;j<=12;j++) {
        const u=j/12
        const hem=r===4?.093*Math.sqrt(Math.max(0,1-(u*2-1)**2)):0
        vertices.push((u-.5)*stripe,y-hem,z)
        uv.push(u,r/4)
        if(r&&j) {
          const n=r*13+j
          index.push(n-14,n-1,n,n-14,n,n-13)
        }
      }
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setIndex(index)
    geometry.computeVertexNormals()
    place(geometry,fabric,i*stripe,0,0)
    place(geometry,fabric,i*stripe,0,0,0,Math.PI)
  }
  for(const s of [-1,1]) {
    const x=s*1.791
    const panel=new T.BufferGeometry()
    panel.setAttribute('position',new T.Float32BufferAttribute([0,2.44,-1,0,2.77,0,0,2.44,1],3))
    panel.setAttribute('uv',new T.Float32BufferAttribute([0,0,.5,1,1,0],2))
    panel.setIndex([0,1,2])
    panel.computeVertexNormals()
    place(panel,ivory,x,0,0)
  }

  function basket(x,y,z,scale=1) {
    const r=.168*scale, h=.192*scale
    turned(willow,x,y,z,[[0,0],[r*.81,0],[r*.9,h*.24],[r,h],[r*.92,h],[r*.84,h*.48],[0,h*.45]],1.5)
    for(const level of [.1,.95,1.012]) {
      const edge=new T.TorusGeometry(level<.5?r*.866:r,.009,5,28)
      place(edge.scale(1.5,1,1),crust,x,y+level*h,z,Math.PI/2)
    }
    for(const dz of [-.04,.04]) {
      const handle=new T.TorusGeometry(r*1.45,.013,6,24,Math.PI)
      place(handle,willow,x,y+h*.946,z+dz)
    }
    oval(gingham,x,y+h*.978,z,r*1.39,.046,r*.925)
  }
  function bottle(x,y,z) {
    turned(glass,x,y,z,[[0,0],[.046,0],[.05,.016],[.05,.183],[.045,.211],[.021,.249],
      [.018,.301],[.023,.305],[.023,.319],[.017,.321]])
    turned(ivory,x,y,z,[[.051,.058],[.051,.158]])
    turned(leaf,x,y,z,[[.052,.072],[.052,.081]])
    turned(brass,x,y,z,[[.019,.315],[.019,.331],[0,.331]])
    oval(lemon,x,y+.118,z+.05,.017,.02,.003,0,0,-.31)
    oval(leaf,x+.013,y+.137,z+.05,.009,.004,.004,0,0,.4)
  }
  function blankets(x,y,z,count) {
    for(let i=0;i<count;i++) {
      const tint=i%2?ivory:gingham
      const dx=x+.014*Math.sin(i*7)
      board(tint,dx,y+i*.069+.035,z,.52,.067,.28)
      for(const side of [-1,1]) {
        place(new T.CylinderGeometry(.033,.033,.52,12),tint,dx,y+i*.069+.035,z+side*.139,0,0,Math.PI/2)
      }
    }
  }
  function bread(x,y,z,a) {
    oval(crust,x,y,z,.067,.265,.071,-.25,0,a)
    for(let i=-1;i<=2;i++) {
      const h=i*.065
      oval(score,x-h*Math.sin(a),y+h*Math.cos(a),z+.064-h*.24,.046,.008,.006,0,0,a+.46)
    }
  }
  loose=true
  basket(-1.063,.974,.34,1.21)
  bread(-1.16,1.318,.331,.385)
  bread(-1.015,1.274,.39,.04)
  basket(.149,.974,.349)
  blankets(-.454,.974,.37,4)
  for(const [x,z] of [[.53,.216],[.665,.225],[.595,.386]])bottle(x,.974,z)
  turned(willow,1.076,.974,.394,[[0,0],[.141,0],[.224,.128],[.224,.147],[.211,.147],[.135,.044],[0,.044]],1.166)
  for(let j=0;j<13;j++) {
    const a=j*2.4,r=j<8?.161:.076
    const x=1.076+Math.sin(a)*r*1.12,y=j<8?1.117:1.193,z=.394+Math.cos(a)*r
    oval(j%3?lemon:orange,x,y,z,.061,.052,.053,0,a,.33)
    if(j%3===0)oval(leaf,x+.023,y+.051,z,.041,.011,.018,0,a,.34)
  }
  loose=false
  basket(-1.057,1.45,-.49,.89)
  basket(-.509,1.45,-.49,.89)
  blankets(.071,1.45,-.49,4)
  blankets(1.004,1.89,-.49,3)
  for(let j=0;j<6;j++)bottle(.542+j*.145,1.45,-.504)
  for(let j=0;j<5;j++)bottle(-1.20+j*.145,1.89,-.482)
  basket(.162,1.89,-.49,.91)
  return display
}

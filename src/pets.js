import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The two silhouettes share a walking rig. Measurements below are in retriever
// scale, and the cat has its own ribcage, head, ears, paws and tail proportions.
export function makePet(T, species) {
  const cat = species === 'cat'
  const root = new T.Group()
  const rig = new T.Group()
  root.add(rig)
  if (cat) rig.scale.setScalar(.53)
  const { sin, cos, PI, max, min, sqrt } = Math
  const tau = 2 * PI
  const sat = n => max(0, min(1, n))
  const coat = cat ? 0x28272c : 0xd3934a
  const chest = cat ? 0xfff6dc : 0xf8ce88
  const pale = cat ? 0xfff5de : 0xffdea0
  const dark = cat ? 0x16151b : 0x904418
  const nose = cat ? 0xab675d : 0x201819
  const color = hex => new T.Color(hex)
  const fur = new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide})
  const gloss = new T.MeshPhongMaterial({vertexColors: true, shininess: 80, specular: 0x776255})
  const body = [], face = [], eyes = [], ears = [[], []], jaw = []

  function paint(parts, shape, shade) {
    const positions = shape.attributes.position
    const colors = new Float32Array(positions.count * 3)
    const plain = typeof shade === 'number' && color(shade)
    for (let i = 0; i < positions.count; i++) {
      const c = plain || shade(positions.getX(i), positions.getY(i), positions.getZ(i))
      c.toArray(colors, i * 3)
    }
    shape.setAttribute('color', new T.BufferAttribute(colors, 3))
    shape.deleteAttribute('uv')
    parts.push(shape)
  }
  function mesh(parts, parent = rig, material = fur) {
    const object = new T.Mesh(mergeGeometries(parts), material)
    object.receiveShadow = true
    parent.add(object)
    return object
  }
  function oval(parts, shade, center, size, tilt = 0, yaw = 0, roll = 0) {
    const shape = new T.SphereGeometry(1, 16, 10)
    shape.scale(...size).rotateX(tilt).rotateY(yaw).rotateZ(roll).translate(...center)
    paint(parts, shape, shade)
  }
  function line(parts, shade, points, width) {
    const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
    paint(parts, new T.TubeGeometry(path, points.length * 2, width, 5), shade)
  }
  function surface(rows, sides, point) {
    const positions = [], indices = []
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i < sides; i++) {
        positions.push(...point(j / rows, tau * i / sides))
        if (j) {
          const a = (j - 1) * sides + i, b = (j - 1) * sides + (i + 1) % sides
          indices.push(a, b, a + sides, b, b + sides, a + sides)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }
  // Each cross section gives the axial position, centre in the side view,
  // half-width, half-depth and optional lateral offset. Interpolate the
  // contours as a continuous surface with a softly irregular coat.
  function contour(parts, shade, sections, vertical = false, nap = .008, sides = 22) {
    const n = sections.length - 1
    const sign = vertical && sections[n][0] > sections[0][0] ? -1 : 1
    const shape = surface(n * 3, sides, (v, angle) => {
      const k = min(n - 1, Math.floor(v * n)), t = v * n - k
      function sample(column) {
        const a = sections[max(k - 1, 0)][column] || 0
        const b = sections[k][column] || 0
        const c = sections[k + 1][column] || 0
        const d = sections[min(n, k + 2)][column] || 0
        return b + .5 * t * (c - a + t * (2*a - 5*b + 4*c - d + t * (3*(b - c) + d - a)))
      }
      const radius = 1 + nap * (sin(angle * 7 + v * 9) + .65 * sin(angle * 13 - v * 17))
      const x = sample(4) + max(0, sample(2)) * radius * cos(angle)
      const other = sample(1) + sign * max(0, sample(3)) * radius * sin(angle)
      return vertical ? [x, sample(0), other] : [x, other, sample(0)]
    })
    paint(parts, shape, shade)
  }
  const sides = [-1, 1]
  const coatShade = (x, y, z) => {
    const base = color(coat)
    const light = sat((.44 - y) * 3 + .04 * sin(x * 144 + z * 37 + y * 20))
    const bib = sat((z - .275 + .017 * sin(x * 97 + y * 41)) * 16)
    return base.lerp(color(chest), cat ? bib * sat(1.2 - 8 * Math.abs(x)) : max(bib, light))
      .multiplyScalar(.78 + .28 * sat(y * 2 - .24) + .05 * cos(y * 69 + z * 23 + 44 * x))
  }
  contour(body, coatShade, [
    [-.426,.443,0,0],[-.398,.437,.078,.093],[-.32,.438,.117,.132],
    [-.227,.435,.116,.138],[-.125,.444,.099,.116],[.025,.421,.116,.145],
    [.16,.424,.135,.169],[.239,.435,.132,.178],[.325,.45,.102,.147],
    [.383,.47,.046,.084],[.396,.47,0,0]
  ], false, .009, 32)
  contour(body, coatShade, [
    [.31,.25,.057,.074],[.4,.254,.126,.144],[.48,.268,.142,.154],
    [.556,.285,.12,.138],[.625,.319,.091,.11],[.687,.361,.078,.081],[.714,.379,0,0]
  ], true, .017, 30)
  // Neck band and a small hanging brass tag.
  const band = cat ? 0x972b23 : 0x235747
  // Match the taper of the neck so the underside of the collar lies along the bib.
  const bandHeight=cat?.024:.033
  const collar=surface(6,48,(t,a)=>{
    const y=.57-.038*sin(a)+(.5-t)*bandHeight
    const seam=.0018*cos(2*PI*t)
    const x=(.129-.425*(y-.556)+seam)*cos(a)
    const z=.285+.47*(y-.556)+(.147-.39*(y-.556)+seam)*sin(a)
    return [x,y,z]
  })
  paint(body,collar,(x,y,z)=>color(band).multiplyScalar(.96+.08*sin(720*y)))
  oval(body,0xa36d34,[0,.509,.431],[.006,.013,.006])
  oval(body,0xe2b764,[0,.486,.43],[.019,.022,.006],.18)
  const bodyMesh = mesh(body)
  const head = new T.Group()
  rig.add(head)
  const headY = cat ? .638 : .667
  head.position.set(0,headY,.388)
  function faceShade(x,y,z) {
    const base=color(coat)
    const bridge = cat ? sat((.018-y*.31-Math.abs(x))*110)*sat((z-.045)*30) : sat((z-.06)*4)
    return base.lerp(color(pale),max(bridge,sat((-y-.058)*26))).multiplyScalar(.88+.18*sat(y*6+.4))
  }
  contour(face,faceShade,cat ? [
    [-.111,.018,0,0],[-.093,.021,.075,.073],[-.027,.006,.116,.109],
    [.027,-.001,.119,.106],[.072,-.011,.091,.082],[.096,-.027,.064,.055],
    [.13,-.045,.036,.024],[.14,-.045,0,0]
  ] : [
    [-.114,.012,0,0],[-.09,.009,.065,.073],[-.03,.004,.106,.111],
    [.035,.001,.102,.101],[.075,-.017,.079,.071],[.101,-.029,.062,.044],
    [.16,-.035,.052,.035],[.194,-.04,.042,.024],[.203,-.043,0,0]
  ],false,.007,32)
  const muzzle = cat ? .119 : .164
  const eyeH = cat ? .008 : .009
  for(const s of sides){
    oval(face,pale,[s*.025,-.052,muzzle],cat ? [.031,.026,.027] : [.031,.027,.039])
    const ex=s*(cat?.055:.058), ez=cat?.079:.071
    const r=cat?.020:.015
    const yaw=s*.49
    oval(face,cat?0x110f12:0x97521e,[ex,eyeH,ez],[r*1.42,r*1.09,.011],0,yaw,s*.18)
    const pupil=cat?0xa2b84a:0x48220e
    oval(eyes,pupil,[ex+s*.002,.001,ez+.005],[r,r*.82,.010],0,yaw,s*.18)
    oval(eyes,0x0b0909,[ex+s*.005,.001,ez+.012],[cat?.006:.009,r*.74,.006],0,yaw)
    oval(eyes,0xfffff3,[ex+s*.004,.007,ez+.018],[.0036,.0036,.002])
    if(!cat)oval(face,0xd69853,[ex,.033,ez-.01],[.028,.01,.012],0,yaw,s*.22)
    line(face,0x30201d,[[0,-.06,muzzle+.027],[s*.017,-.072,muzzle+.018],[s*.044,-.07,muzzle-.004]],.0022)
    if(cat){
      for(let i=0;i<4;i++){
        line(face,0xfff7df,[[s*.03,-.048-i*.006,.138],[s*.102,-.042-i*.014,.126],
          [s*(.19-i*.006),-.032-i*.027,.087-i*.012]],.00092)
      }
    }
  }
  const noseZ=cat?.143:.197
  contour(face,nose,[
    [.015,noseZ,0,0],[.01,noseZ,.031,.012],[-.004,noseZ+.005,.032,.017],
    [-.017,noseZ+.008,.016,.011],[-.022,noseZ+.006,0,0]
  ].map(([y,z,w,d])=>[y*(cat?.58:1)-.026,z,w*(cat?.51:1),d*(cat?.56:1)]),true,0,16)
  for(const s of sides)oval(face,0x120e0d,[s*(cat?.009:.018),-.03,noseZ+(cat?.012:.019)],[.005,.004,.003])
  if(!cat){
    oval(jaw,0x281612,[0,-.073,.12],[.048,.016,.075])
    oval(jaw,0xf2c589,[0,-.089,.115],[.046,.018,.072])
    oval(jaw,0xcb726a,[0,-.067,.171],[.031,.009,.045],.23)
  }else oval(face,pale,[0,-.075,.105],[.037,.019,.03])
  mesh(face,head)
  const eyeMesh=mesh(eyes,head,gloss)
  eyeMesh.position.y=eyeH
  const lowerJaw=cat?null:mesh(jaw,head)
  const earMeshes=sides.map((s,index)=>{
    const ear=ears[index]
    if(cat){
      contour(ear,coat,[[0,.008,.052,.031],[.044,.001,.043,.028,s*.014],
        [.092,-.011,.019,.016,s*.033],[.124,-.021,0,0,s*.042]],true)
      contour(ear,0xab6760,[[.019,.034,.028,.005,s*.007],[.051,.025,.028,.006,s*.015],
        [.104,-.002,0,0,s*.038]],true)
    }else{
      contour(ear,(x,y,z)=>color(dark).lerp(color(coat),sat(y*3+.55)),[
        [.023,-.012,0,0],[.006,0,.024,.042],[-.031,.009,.031,.057,s*.024],
        [-.078,.007,.028,.055,s*.038],[-.134,-.002,.023,.044,s*.041],
        [-.157,-.014,.01,.021,s*.034],[-.164,-.016,0,0,s*.031]
      ],true,.031)
    }
    const flap=mesh(ear,head)
    flap.position.set(s*(cat?.072:.079),cat?.061:.058,cat?-.019:-.022)
    return flap
  })
  const legs=[]
  for(const front of [true,false])for(const side of sides){
    const segments=[]
    const legShade=(x,y,z)=>{
      const sock=cat?sat((.121-y+.017*sin(71*x+51*z))*140):sat((.36-y)*2.4)
      return color(coat).lerp(color(pale),sock).multiplyScalar(.87+sat(y*4)*.12)
    }
    const narrow=cat?.76:1
    const rows=front?[
      [.559,-.02,0,0],[.516,0,.047,.074],[.434,.004,.059,.089],
      [.33,-.003,.047,.061],[.261,-.037,.034,.044],[.189,-.021,.028,.033],
      [.107,.005,.024,.028],[.071,.011,.027,.029],[.034,.024,.028,.03],[.019,.034,0,0]
    ]:[
      [.555,-.01,0,0],[.51,-.017,.058,.078],[.417,-.004,.068,.115],
      [.332,.037,.058,.091],[.271,.051,.043,.056],[.201,-.011,.033,.049],
      [.146,-.075,.024,.033],[.11,-.073,.021,.022],[.054,-.048,.019,.024],[.024,-.041,.025,.025],[.012,-.032,0,0]
    ]
    contour(segments,legShade,rows.map(([y,z,w,d])=>[y,z,w*narrow,d*narrow]),true,.012,16)
    const foot=front?.036:-.025
    oval(segments,legShade,[0,.028,foot],[.036*narrow,.029,.051*narrow])
    for(let i=-1;i<=1;i++)oval(segments,legShade,[i*.018*narrow,.016,foot+(.036-.005*Math.abs(i))*narrow],
      [.014*narrow,.015,.023*narrow])
    const limb=mesh(segments)
    limb.position.set(side*(cat?.074:.085),0,front?.235:-.257)
    const geometry=limb.geometry
    geometry.attributes.position.setUsage(T.DynamicDrawUsage)
    geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.28,0),.51)
    legs.push({front,side,positions:geometry.attributes.position,rest:geometry.attributes.position.array.slice()})
  }
  // Deform a continuous leg at shoulder, elbow/stifle, hock, and toes.
  // Feet travel back during stance and arc up only for their return.
  function step(leg,phase,strength,bob){
    const {front,side,positions,rest}=leg
    const t=phase+(side>0?PI:0)+(front?0:PI*.84)
    const lift=max(0,sin(t))*strength
    const reach=-cos(t)*strength*(cat?.165:.17)
    const footUp=lift*lift*.084
    const kneeReach=reach*.43+lift*(front?-.027:.067)
    for(let i=0;i<rest.length;i+=3){
      const y=rest[i+1]
      const upper=sat((.49-y)/.216)
      const lower=sat((.274-y)/.202)
      positions.array[i+1]=y+bob*(1-upper)+upper*footUp*(.32+.68*lower)
      positions.array[i+2]=rest[i+2]+upper*kneeReach+lower*(reach-kneeReach)
    }
    positions.needsUpdate=true
  }
  const plume=[]
  const tailShape=surface(48,14,(t,a)=>{
    const r=cat?.024*(1-.29*t):.016+.026*sin(PI*t)+.022*(1-t)
    const w=r*min(1,sqrt(35*(1-t)))*(1+.05*cos(a*7+t*18))
    const y=cat?.017*t+.607*t*t:-.09*t-.044*sin(PI*t)
    const z=cat?-.158*sin(t*2.84)-.121*t:-.465*t
    const angle=cat?Math.atan2(.017+1.214*t,.449*cos(t*2.84)+.121):-.26
    return [w*cos(a),y-w*sin(a)*cos(angle)*(cat?1:1.32),z-w*sin(a)*sin(angle)]
  })
  paint(plume,tailShape,(x,y,z)=>color(coat).lerp(color(chest),cat?0:sat(-y*5)))
  const tail=mesh(plume)
  tail.position.set(0,.49,-.362)
  let t=0,phase=0,stride=0,attention=0,lean=0,side=0,warmth=0
  function stroke(dx){
    warmth=1
    side=Math.max(-1,Math.min(1,dx))
  }
  function update(dt,moving,happy){
    t+=dt
    stride+=(sat(moving)-stride)*(1-Math.exp(-12*dt))
    attention+=((happy?1:0)-attention)*(1-Math.exp(-6*dt))
    phase+=dt*(cat?12.1:10.1)*(.66+.34*stride)
    const bob=.004*sin(2.4*t)+stride*.011*sin(2*phase)
    warmth*=Math.exp(-1.55*dt)
    lean+=(warmth-lean)*(1-Math.exp(-10*dt))
    bodyMesh.position.y=bob+lean*(cat?.04:-.022)
    bodyMesh.rotation.x=lean*(cat?.067:.095)
    bodyMesh.scale.x=1+.014*sin(t*3.2)
    for(const leg of legs)step(leg,phase,stride,bob)
    head.position.y=headY+bob*.75
    head.rotation.set(.054*sin(1.7*t)+.071*stride*cos(2*phase)-attention*.247,
      (.24*sin(.82*t)+.08*sin(2.55*t))*(1-stride*.75)*(1-.86*attention),
      attention*.14*sin(t*1.53))
    eyeMesh.scale.y=1-.94*max(0,1-Math.abs((t+.7)%4.72-2.36)/.104)
    head.position.y+=lean*(cat?.052:-.035)
    head.rotation.z+=lean*side*.54
    head.rotation.y-=lean*side*.32
    head.rotation.x-=lean*(cat?.48:.24)
    eyeMesh.scale.y*=1-Math.min(.93,lean*1.42)
    if(lowerJaw)lowerJaw.rotation.x=.024+.081*stride+.105*attention+.019*sin(t*6)+.21*lean
    for(let i=0;i<2;i++){
      const ear=earMeshes[i],s=sides[i]
      ear.rotation.z=s*(cat?-.08+.15*attention:.032+stride*(.078+.064*sin(2*phase+i)))
      ear.rotation.y=cat?.19*sin(t*1.7+i*2)+.32*max(0,sin(t*2.8+i))**17:.09*s*stride*sin(phase)
      ear.rotation.z+=s*lean*(.37+.15*sin(t*15))
    }
    tail.position.y=.49+bob
    tail.rotation.y=cat?.25*sin(1.8*t):(.14+.26*stride)*sin(4*t)+.74*attention*sin(9*t)
    tail.rotation.z=cat?.23*sin(1.55*t)+attention*.13*sin(3.7*t):.06*sin(2*t)
    tail.rotation.x=(cat?.06*sin(t*1.91):-.26+.31*stride+.56*attention+.076*sin(t*2.42))+lean*.46
    tail.rotation.y+=lean*(cat?.46:.67)*sin(t*(cat?4:13))
  }
  update(0,0,false)
  function mouth(out){return head.localToWorld(out.set(0,-.077,.203))}
  return {root,update,stroke,mouth}
}

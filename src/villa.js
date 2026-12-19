// The south terrace opens towards +Z. All measurements are metres.
export function villa(T, textures, put) {
  const halfTurn = Math.PI
  const turns = [-1, 1]
  const mat = (tint, map = null, gain = 1, glow = 0x000000) =>
    new T.MeshLambertMaterial({
      color: new T.Color(tint).multiplyScalar(gain), map, emissive: glow
    })
  const plaster = mat(0xffdfa5, textures.plaster, 1.47)
  const trim = mat(0xffedca, textures.stone, 1.36)
  const paving = mat(0xe3caa7, textures.stone)
  const grout = mat(0x746453)
  const roof = mat(0xff9f69, textures.roof, 2.95)
  const firedClay = mat(0xb85a34)
  const clayShade = mat(0x743924)
  const walnut = mat(0xffdfbf, textures.wood, 1.88)
  const cedar = mat(0xffce91, textures.wood, 3.24)
  const recess = mat(0x261d18)
  const glass = mat(0x1c2c2b, null, 1, 0x0e1414)
  const reflectedSky = mat(0x364948, null, 1, 0x1e2328)
  const shutter = mat(0x264537)
  const louver = mat(0x44604a)
  const brass = mat(0xc58f4e)
  const iron = mat(0x29261f)
  const porcelain = mat(0xfff0d5)
  const tea = mat(0x804421)
  const linen = mat(0xe6d2ac)
  const piping = mat(0x808458)
  const light = mat(0xffd6a1, null, 1, 0xffb768)

  const boxes = new Map()
  function block(m, x, y, z, width, height, depth, rx = 0, ry = 0, rz = 0) {
    const key = [width, height, depth].join(',')
    if (!boxes.has(key)) boxes.set(key, new T.BoxGeometry(width, height, depth))
    put(boxes.get(key), m, x, y, z, rx, ry, rz)
  }
  function rod(m, start, end, r, r2 = r, sides = 8) {
    const a = new T.Vector3(...start)
    const b = new T.Vector3(...end)
    const midpoint = a.clone().lerp(b, .5)
    const direction = b.sub(a)
    const geometry = new T.CylinderGeometry(r2, r, direction.length(), sides)
    const rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0), direction.normalize())
    const euler = new T.Euler().setFromQuaternion(rotation)
    put(geometry, m, midpoint.x, midpoint.y, midpoint.z, euler.x, euler.y, euler.z)
  }
  function turned(m, x, y, z, profile, sides = 20) {
    const points = profile.map(([radius, height]) => new T.Vector2(radius, height))
    put(new T.LatheGeometry(points, sides), m, x, y, z)
  }

  // Small variations of depth are important here. The stucco bands catch
  // sunlight, the projecting sill casts a shadow and the glazing sits in shade.
  block(plaster, 0, 3.13, -16, 12, 6.78, 8)
  block(paving, 0, .12, -16, 12.12, .58, 8.15)
  block(trim, 0, .41, -16, 12.19, .09, 8.2)
  block(trim, 0, 3.38, -16, 12.1, .16, 8.11)
  block(trim, 0, 3.48, -16, 12.21, .065, 8.21)
  block(trim, 0, 6.32, -16, 12.13, .095, 8.13)
  block(trim, 0, 6.47, -16, 12.3, .21, 8.3)
  for (const sx of turns) {
    for (const sz of turns) {
      for (let i = 0; i < 14; i++) {
        const length = i % 2 ? .5 : .33
        block(i % 3 ? trim : paving, sx * (6.062 - length/2), .65 + i*.418,
          -16 + sz * (3.891 - (i%2)*.025), length, .405, .33 + (i%2)*.05)
      }
    }
  }

  // A hipped roof with the tile rows following the pitch on each slope.
  const eave = 6.65
  const ridge = 8.57
  const span = 6.62
  const run = 4.62
  const hip = 2
  function roofPlane(points, uv) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv.flat(), 2))
    g.setIndex(points.length === 4 ? [0,1,2, 0,2,3] : [0,1,2])
    g.computeVertexNormals()
    put(g, roof, 0, 0, -16)
  }
  block(walnut, 0, 6.588, -16, span*2-.08, .12, run*2-.08)
  for (const sign of turns) {
    roofPlane([[-sign*span,eave,sign*run],[sign*span,eave,sign*run],
      [sign*hip,ridge,0],[-sign*hip,ridge,0]], [[0,0],[4,0],[2.6,1.3],[1.4,1.3]])
    roofPlane([[sign*span,eave,sign*run],[sign*span,eave,-sign*run],
      [sign*hip,ridge,0]], [[0,0],[2.8,0],[1.4,1.3]])
    for (const side of turns) {
      rod(firedClay, [side*span,eave,-16+sign*run], [side*hip,ridge,-16], .105)
    }
    for (let i = -12; i <= 12; i++) {
      block(cedar, i*.508, 6.486, -16+sign*4.29, .12, .15, .58)
    }
    for (let i = -7; i <= 7; i++) {
      block(cedar, 6.29*sign, 6.486, -16+i*.51, .58, .15, .12)
    }
    rod(clayShade, [-span,6.61,-16+sign*run], [span,6.61,-16+sign*run], .085)
    rod(clayShade, [sign*span,6.61,-16-run], [sign*span,6.61,-16+run], .085)
    rod(clayShade, [sign*5.6,.08,-11.92], [sign*5.6,6.59,-11.92], .058)
    rod(clayShade, [sign*5.6,6.59,-11.92], [sign*5.6,6.59,-11.38], .058)
  }
  rod(firedClay, [-hip,ridge,-16], [hip,ridge,-16], .117)
  for (const [x,z,y] of [[-4.23,-15.6,8.71],[3.64,-17.35,8.27]]) {
    block(plaster, x, y-.92, z, .61, 1.84, .7)
    block(trim, x, y-.1, z, .79, .13, .88)
    block(recess, x, y+.145, z, .51, .36, .6)
    for (const sx of turns) for (const sz of turns) {
      block(plaster, x+sx*.247, y+.145, z+sz*.292, .139, .38, .15)
    }
    for (const sx of turns) {
      block(firedClay, x+sx*.228, y+.44, z, .537, .088, .983, 0, 0, -sx*.36)
    }
  }

  // A bay's local +Z is always outside the building.
  function windowBay(x, y, z, angle, style) {
    const cos = Math.cos(angle), sin = Math.sin(angle)
    function part(material, dx, dy, dz, w, h, d) {
      block(material, x+dx*cos+dz*sin, y+dy, z-dx*sin+dz*cos, w, h, d, 0, angle)
    }
    const door = style === 'door' || style === 'balcony'
    const w = door ? 1.86 : 1.38
    const h = door ? 2.27 : 1.77
    part(recess, 0,h/2,.027, w+.22,h+.19,.068)
    part(glass, 0,h/2,.067, w,h,.021)
    part(reflectedSky, 0,h*.841,.08, w-.06,h*.305,.012)
    part(walnut, 0,h/2,.111, .063,h,.096)
    for (let i = 1; i < 3; i++) part(cedar,0,h*i/3,.104, w,.036,.05)
    if (door) part(walnut,0,.228,.101, w,.451,.093)
    for (const s of turns) {
      part(cedar, s*w*.25,h/2,.107, .028,h,.052)
      part(cedar, s*w*.5,h/2,.107, .086,h,.11)
      part(trim, s*(w*.5+.132),h/2,.097, .163,h+.14,.208)
      if (door) {
        part(cedar,s*w*.25,.243,.15, w*.5-.144,.258,.033)
        part(brass,s*.093,1.05,.169, .036,.214,.06)
      }
      if (style !== 'door') {
        const sx = s*(w*.74+.258)
        const sw = w*.466
        part(shutter, sx,h/2,.074, sw,h,.13)
        for (let row = 0; row < 14; row++) {
          part(louver, sx,(.081+row*.064)*h,.143, sw-.113,.049,.038)
        }
        for (const level of [.08,.55,.92]) part(iron, sx,level*h,.158, sw,.041,.029)
      }
    }
    part(cedar, 0,h,.115, w+.1,.091,.105)
    part(cedar, 0,0,.119, w+.1,.09,.14)
    part(trim, 0,-.084,.145, w+.52,.123,.347)
    if (style === 'door') return
    part(trim,0,h+.12,.104, w+.432,.18,.251)
    part(trim,0,h+.235,.147, w+.612,.069,.337)
    part(paving,0,h+.151,.173, .221,.251,.28)
    if (style === 'flowers') {
      part(clayShade,0,-.034,.342, 1.57,.237,.356)
      part(firedClay,0,.058,.355, 1.64,.07,.414)
      part(recess,0,.094,.356, 1.533,.012,.323)
      for (const sign of turns) part(iron, sign*.54,-.153,.255, .047,.1,.521)
    }
  }
  for (const s of turns) {
    for (const level of [.94,4.35]) {
      windowBay(s*3.85,level,-12,0,'flowers')
      windowBay(s*3.85,level,-20,halfTurn,'plain')
      for (const side of turns) {
        windowBay(s*6,level,-16+side*1.88,s*halfTurn/2,'plain')
      }
    }
  }
  windowBay(0,.128,-12,0,'door')
  windowBay(0,3.69,-12,0,'balcony')
  windowBay(0,4.35,-20,halfTurn,'plain')
  windowBay(0,.94,-20,halfTurn,'plain')
  // Shell-shaped fanlight, glass panes and stone voussoirs.
  const fanY = 2.398
  put(new T.CircleGeometry(.985,36,0,halfTurn), glass, 0,fanY,-11.951)
  put(new T.RingGeometry(.9,1.025,36,1,0,halfTurn), cedar, 0,fanY,-11.864)
  for (let i = 0; i < 13; i++) {
    put(new T.RingGeometry(1.025,1.156,4,1,i*halfTurn/13,halfTurn/13-.007),
      i%3 ? trim : paving, 0,fanY,-11.79)
  }
  for (let i = 1; i < 6; i++) {
    const a = halfTurn*i/6
    rod(cedar,[0,fanY,-11.9],[Math.cos(a)*.91,fanY+Math.sin(a)*.91,-11.9],.019)
  }
  block(trim,0,3.579,-11.695,2.78,.141,.782)
  for (const y of [3.768,4.382,4.526]) {
    block(iron,0,y,-11.33,2.535,.037,.038)
    for (const s of turns) block(iron,s*1.25,y,-11.635,.032,.036,.63)
  }
  for (let i = -8; i <= 8; i++) {
    rod(iron,[i*.155,3.65,-11.33],[i*.155,4.518,-11.33],.013)
    if (i%2 === 0) put(new T.SphereGeometry(.047,6,3),brass,i*.155,4.094,-11.33)
  }
  for (const s of turns) {
    const x = s*1.811
    block(iron,x,2.2,-11.925,.165,.357,.14)
    block(iron,x,2.338,-11.79,.051,.054,.358)
    turned(iron,x,1.861,-11.638,[[0,0],[.11,.069],[.12,.091],[.09,.111]],6)
    turned(light,x,1.86,-11.638,[[.094,.08],[.127,.361]],6)
    turned(iron,x,1.86,-11.638,[[.16,.36],[.16,.382],[.034,.469],[0,.486]],6)
    for (let i = 0; i < 6; i++) {
      const dx = Math.sin(i*halfTurn/3), dz = Math.cos(i*halfTurn/3)
      rod(iron,[x+.094*dx,1.94,-11.638+.094*dz],[x+.127*dx,2.221,-11.638+.127*dz],.008)
    }
  }

  // Terrace paving and grape arbour.
  block(grout,0,-.015,-9.85,10.7,.156,4.3)
  for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) {
    block(paving,(i-4.5)*1.07,.027,-9.85+(j-2.5)*4.3/6,1.062,.106,.709,
      0, (i+j)%2*halfTurn)
  }
  for (const s of turns) {
    for (const [x,z] of [[4.9*s,-8.05],[3.1*s,-8.05],[4.9*s,-11.75]]) {
      block(paving,x,.256,z,.32,.35,.32)
      block(trim,x,.447,z,.351,.065,.351)
      block(cedar,x,1.788,z,.165,2.731,.165)
      block(walnut,x,2.983,z,.247,.084,.247)
      block(cedar,x,3.105,z,.313,.179,.313)
      if (z > -10) {
        block(cedar,x-s*.26,2.92,z,.096,.771,.119,0,0,s*.78)
        block(cedar,x,2.92,z-.264,.117,.768,.11,-.78)
      }
    }
    block(walnut,s*4.91,3.232,-9.927,.169,.188,4.1)
  }
  for (const z of [-11.731,-8.05]) block(walnut,0,3.231,z,10.572,.207,.196)
  for (let i = -10; i <= 10; i++) {
    block(cedar,i*.51,3.406,-9.853,.102,.162,4.27)
    block(walnut,i*.51,3.435,-7.734,.107,.112,.091)
  }
  const bulb = new T.SphereGeometry(.042,10,7)
  for (const [a,b,n] of [[-4.9,-3.1,5],[-3.1,3.1,14],[3.1,4.9,5]]) {
    const wire = t => [a+(b-a)*t,3.179-(b-a)*.217*t*(1-t),-7.938]
    for (let i = 0; i < n; i++) {
      rod(iron,wire(i/n),wire((i+1)/n),.004)
      if (i > 0) {
        const [x,y,z] = wire(i/n)
        rod(iron,[x,y,z],[x,y-.094,z],.011)
        put(bulb,light,x,y-.118,z)
      }
    }
  }

  // Wooden lounge chairs. The cushions have a narrow olive welt.
  for (const x of [-2,2]) {
    for (const s of turns) {
      for (const z of [-9.942,-9.254]) {
        rod(cedar,[x+s*.516,.08,z],[x+s*.47,.739,z],.035,.044,10)
      }
      block(cedar,x+s*.483,.747,-9.6,.09,.063,.872)
      block(walnut,x+s*.483,.421,-9.6,.072,.107,.83)
      block(cedar,x+s*.466,.775,-9.995,.072,.816,.072,-.174)
    }
    block(walnut,x,.407,-9.6,.98,.083,.786)
    block(linen,x,.505,-9.576,.91,.123,.762)
    block(piping,x,.541,-9.576,.922,.013,.771)
    block(linen,x,.849,-9.919,.886,.63,.151,-.174)
    block(piping,x,1.114,-9.969,.897,.016,.161,-.174)
    for (let i = -3; i <= 3; i++) {
      block(cedar,x+i*.116,.804,-10.033,.073,.68,.051,-.174)
    }
    block(cedar,x,1.175,-10.081,1.01,.078,.071,-.174)
  }
  turned(iron,0,.08,-9.3,[[0,0],[.341,0],[.34,.028],[.14,.06],[.084,.11],
    [.039,.227],[.053,.32],[.083,.419],[.269,.481],[0,.482]])
  rod(cedar,[0,.56,-9.3],[0,.634,-9.3],.615,.633,48)
  rod(brass,[0,.597,-9.3],[0,.606,-9.3],.632,.634,48)
  // Tea service, with an ivory spout, loop handles, a finial and gilded rims.
  const table = .635
  turned(porcelain,0,table,-9.43,[[.08,0],[.085,.015],[.126,.055],[.134,.105],
     [.121,.155],[.077,.212],[.082,.226],[.053,.247],[0,.256]],32)
  turned(brass,0,table,-9.43,[[.082,.221],[.084,.228],[.075,.234]])
  put(new T.SphereGeometry(.024,12,8),brass,0,table+.268,-9.43)
  put(new T.TorusGeometry(.084,.014,8,28),porcelain,-.126,table+.12,-9.43)
  rod(porcelain,[.078,table+.08,-9.43],[.17,table+.133,-9.43],.062,.026,14)
  rod(porcelain,[.168,table+.132,-9.43],[.221,table+.235,-9.43],.025,.021,14)
  for (const s of turns) {
    const x = s*.284, z = -9.131
    turned(porcelain,x,table,z,[[0,0],[.071,0],[.118,.017],[.118,.022],[.061,.01],[0,.01]])
    turned(porcelain,x,table,z,[[.037,.01],[.041,.023],[.056,.05],[.065,.111],
      [.061,.111],[.056,.074],[.033,.022],[0,.021]])
    turned(brass,x,table,z,[[.065,.105],[.066,.11],[.061,.113]])
    rod(tea,[x,table+.086,z],[x,table+.09,z],.059,.059,24)
    put(new T.TorusGeometry(.031,.006,8,20),porcelain,x+s*.063,table+.068,z)
  }
}

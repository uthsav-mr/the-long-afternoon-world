import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { height } from './terrain.js'

const { PI, cos, sin, abs, min, max, pow } = Math
const tau = PI * 2

// Warp and weft cross at different shades, with a narrow selvedge on each edge.
function linen(T) {
  const width = 624, depth = 480
  const pixels = new Uint8Array(width * depth * 4)
  const dyes = [[236, 222, 187], [202, 135, 115], [150, 48, 38]]
  const thread = (i, length) => {
    const edge = min(i, length - 1 - i)
    if (edge < 19) return edge < 3 || (edge >= 9 && edge < 14) ? 1 : 0
    return Math.floor((i + 12) / 24) % 2
  }
  for (let y = 0; y < depth; y++) {
    const warp = thread(y, depth)
    for (let x = 0; x < width; x++) {
      const weft = thread(x, width)
      const shade = 0.94 + Math.random() * 0.09 + ((x + y) % 2 ? 0.055 : -0.055)
      const color = dyes[warp + weft]
      const i = (y * width + x) * 4
      for (let k = 0; k < 3; k++) pixels[i + k] = color[k] * shade
      pixels[i + 3] = 255
    }
  }
  const map = new T.DataTexture(pixels, width, depth)
  map.colorSpace = T.SRGBColorSpace
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

export function makePicnic(T, scene, textures) {
  const spread = new T.Group()
  spread.name = 'Picnic'
  const items = new Map()
  const cloth = new T.MeshLambertMaterial({ map: linen(T), side: T.DoubleSide })
  const matte = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const board = new T.MeshLambertMaterial({ map: textures.wood, vertexColors: true })
  const glass = new T.MeshPhongMaterial({
    color: 0xc4e0dc, shininess: 95, specular: 0xffffff,
    transparent: true, opacity: 0.19, depthWrite: false
  })
  glass.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float edge = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
      diffuseColor.a += edge * .67;
      outgoingLight += vec3(.64, .78, .78) * edge;
      #include <opaque_fragment>
    `)
  }
  const shadowData = new Uint8Array(64 * 64)
  for (let i = 0; i < shadowData.length; i++) {
    const r = Math.hypot((i % 64 - 31.5) / 32, (Math.floor(i / 64) - 31.5) / 32)
    shadowData[i] = 255 * pow(max(0, 1 - r * r), 2)
  }
  const gradient = new T.DataTexture(shadowData, 64, 64, T.RedFormat)
  gradient.magFilter = gradient.minFilter = T.LinearFilter
  gradient.needsUpdate = true
  const shade = new T.MeshBasicMaterial({
    map: gradient, blending: T.CustomBlending, blendSrc: T.ZeroFactor,
    blendDst: T.OneMinusSrcColorFactor, color: 0xcccccc, transparent: true, depthWrite: false
  })
  // A red-channel texture supplies the same contact occlusion to each channel.
  shade.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor.rgb *= texture2D(map, vMapUv).rrr;')
  }

  let batches
  function item(name, x, z, yaw, build) {
    batches = new Map()
    build()
    const group = new T.Group()
    group.name = name
    group.position.set(x, 0, z)
    for (const [material, pieces] of batches) {
      const geometry = pieces.length === 1 ? pieces[0] : mergeGeometries(pieces)
      const mesh = new T.Mesh(geometry, material)
      mesh.receiveShadow = !material.transparent
      mesh.castShadow = mesh.receiveShadow && name !== 'blanket'
      group.add(mesh)
    }
    items.set(name, { group, x, z, yaw })
    batches = null
  }

  function put(g, color, x = 0, y = 0, z = 0, material = matte) {
    if (material.vertexColors && !g.attributes.color) {
      const c = new T.Color(color)
      const colors = new Float32Array(g.attributes.position.count * 3)
      for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
      g.setAttribute('color', new T.BufferAttribute(colors, 3))
    }
    g.translate(x, y, z)
    if (!batches.has(material)) batches.set(material, [])
    batches.get(material).push(g)
  }
  function contact(x, z, w, d, h = 0.003) {
    put(new T.PlaneGeometry(w, d).rotateX(-PI / 2), null, x, h, z, shade)
  }
  function lathe(x, z, profile, color, material = matte) {
    const points = profile.map(([r, h]) => new T.Vector2(r, h))
    put(new T.LatheGeometry(points, 36), color, x, 0, z, material)
  }
  function tube(points, radius, color, closed = false, material = matte) {
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), closed)
    put(new T.TubeGeometry(curve, points.length + 1, radius, 6, closed), color, 0, 0, 0, material)
  }
  function ring(x, y, z, r, thickness, color, material = matte) {
    put(new T.TorusGeometry(r, thickness, 6, 36).rotateX(PI / 2), color, x, y, z, material)
  }
  function mottled(shape, sculpt) {
    const vertices = shape.attributes.position
    const colors = new Float32Array(vertices.count * 3)
    for (let i = 0; i < vertices.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(vertices, i)
      const c = sculpt(v)
      c.toArray(colors, i * 3)
      vertices.setXYZ(i, v.x, v.y, v.z)
    }
    shape.computeVertexNormals()
    shape.setAttribute('color', new T.BufferAttribute(colors, 3))
    return shape
  }

  item('blanket', 0, 0, 0, () => {
    put(new T.PlaneGeometry(2.04, 1.6, 88, 70).rotateX(-PI / 2), null, 0, 0, 0, cloth)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 124; i++) {
        const length = 0.046 + 0.01 * sin(i * 2.1)
        const fringe = new T.PlaneGeometry(length, 0.009).rotateX(-PI / 2).rotateY(0.17 * cos(i))
        put(fringe, i % 7 === 2 ? 0xa24934 : 0xddd0b2, side * (1.017 + length * 0.5), 0, (i - 61.5) * 0.0128)
      }
    }
  })
  for (const mesh of items.get('blanket').group.children) {
    const p = mesh.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i)
      p.setX(i, x + 0.007 * sin(16 * z + 2 * x))
      p.setZ(i, z + 0.008 * cos(13 * x - z))
    }
  }

  item('basket', -0.44, -0.3, -0.15, () => {
    contact(0, 0, 0.89, 0.68)
    // Rounded oblong cross-section with interleaved canes.
    const cane = v => Math.sign(v) * abs(v) ** 0.55
    const rim = (y, inset = 0) => Array.from({ length: 64 }, (_, i) => {
      const a = tau * i / 64
      const scale = 0.87 + y * 0.43 + inset
      return [0.284 * cane(cos(a)) * scale, y, 0.184 * cane(sin(a)) * scale]
    })
    const body = new T.CylinderGeometry(1, 0.885, 0.27, 64)
    const verts = body.attributes.position
    for (let i = 0; i < verts.count; i++) {
      const scale = verts.getY(i) > 0 ? 1 : 0.885
      verts.setX(i, 0.28 * cane(verts.getX(i) / scale) * scale)
      verts.setZ(i, 0.18 * cane(verts.getZ(i) / scale) * scale)
    }
    body.computeVertexNormals()
    put(body, 0x7b4422, 0, 0.14, 0)
    const bottom = rim(0.01), top = rim(0.274)
    for (let i = 0; i < 64; i += 2) {
      tube([bottom[i], top[i]], 0.008, 0x9d642e)
    }
    for (let row = 0; row < 16; row++) {
      const loop = rim(0.018 + row * 0.016)
      loop.forEach((p, j) => {
        const bend = 1 + 0.03 * cos(j * PI / 2 + row * PI)
        p[0] *= bend
        p[2] *= bend
      })
      tube(loop, 0.0083, [0xcb9454, 0xc08845, 0xb9793d][row % 3], true)
    }
    tube(bottom, 0.013, 0x8e5229, true)
    tube(top, 0.017, 0xd49c54, true)
    const lid = new T.CylinderGeometry(1, 1, 0.02, 64)
    const lidPos = lid.attributes.position
    for (let i = 0; i < lidPos.count; i++) {
      lidPos.setX(i, 0.277 * cane(lidPos.getX(i)))
      lidPos.setZ(i, 0.18 * cane(lidPos.getZ(i)))
    }
    lid.computeVertexNormals()
    put(lid, 0xe1b180, 0, 0.278, 0, board)
    for (const side of [-1, 1]) {
      const x = side * 0.153
      put(new T.BoxGeometry(0.033, 0.009, 0.346), 0x653116, x, 0.29, 0)
      put(new T.BoxGeometry(0.034, 0.139, 0.013).rotateX(0.1), 0x64351b, x, 0.223, 0.18)
      put(new T.BoxGeometry(0.042, 0.034, 0.014), 0xbd8d40, x, 0.22, 0.192)
      put(new T.BoxGeometry(0.024, 0.021, 0.01), 0x6d3921, x, 0.22, 0.199)
    }
    const handle = Array.from({ length: 33 }, (_, i) => {
      const a = PI * i / 32
      return [0.287 * cos(a), 0.231 + 0.316 * sin(a), 0]
    })
    tube(handle, 0.016, 0xb4793b)
    tube(handle.slice(12, 21), 0.02, 0x743e22)
  })

  item('lemonade', 0.31, -0.25, 0.13, () => {
    const lemon = (x, y, z, rot) => {
      for (const [r, length, color] of [[0.042, 0.01, 0xf7b414], [0.038, 0.011, 0xffedbd]]) {
        put(new T.CylinderGeometry(r, r, length, 28).rotateX(rot), color, x, y, z)
      }
      for (let i = 0; i < 9; i++) {
        const wedge = new T.CylinderGeometry(0.034, 0.034, 0.012, 4, 1, false, i * tau / 9, 0.64)
        put(wedge.rotateX(rot), 0xffcb36, x, y, z)
      }
    }
    contact(0, 0, 0.33, 0.33)
    lathe(0, 0, [[0, 0.005], [0.083, 0.005], [0.101, 0.026], [0.105, 0.14],
      [0.1, 0.2], [0.069, 0.255], [0.054, 0.28], [0.056, 0.32], [0.071, 0.34]], null, glass)
    lathe(0, 0, [[0, 0.014], [0.082, 0.014], [0.096, 0.028], [0.10, 0.14],
      [0.095, 0.201], [0, 0.201]], 0xe8a62e)
    ring(0, 0.34, 0, 0.071, 0.0034, 0xcadbd5)
    ring(0, 0.013, 0, 0.085, 0.006, 0x8aa29b)
    tube([[0.066, 0.256, 0], [0.135, 0.267, 0], [0.162, 0.215, 0],
      [0.149, 0.14, 0], [0.102, 0.095, 0]], 0.012, null, false, glass)
    lemon(-0.028, 0.205, 0.014, 0.08)
    lemon(0.035, 0.213, -0.018, 0.19)
    lemon(0.004, 0.136, 0.098, 1.59)
    for (const [x, z] of [[-0.208, 0.11], [0.11, 0.197]]) {
      contact(x, z, 0.18, 0.18)
      lathe(x, z, [[0, 0.002], [0.04, 0.002], [0.048, 0.124]], null, glass)
      lathe(x, z, [[0, 0.011], [0.036, 0.011], [0.042, 0.084], [0, 0.084]], 0xf8c443)
      ring(x, 0.124, z, 0.048, 0.002, 0xd8e1dc)
      ring(x, 0.006, z, 0.037, 0.004, 0x95afaa)
      lemon(x + 0.038, 0.125, z, 1.65)
    }
  })

  item('fruit', 0.38, 0.252, -0.22, () => {
    contact(0, 0, 0.52, 0.5)
    lathe(0, 0, [[0, 0.004], [0.119, 0.004], [0.183, 0.039], [0.177, 0.045],
      [0.123, 0.02], [0, 0.02]], 0xe9dfbe)
    ring(0, 0.044, 0, 0.176, 0.004, 0x47746b)
    ring(0, 0.036, 0, 0.154, 0.002, 0x44786a)
    for (const [x, z, y, yaw] of [[-0.08, -0.05, 0.08, 0.55], [0.05, -0.058, 0.08, 2.8],
      [-0.066, 0.077, 0.081, -1.9], [0.066, 0.063, 0.081, -0.64], [0, 0, 0.165, 1.25]]) {
      const peach = mottled(new T.SphereGeometry(1, 20, 16), v => {
        const c = new T.Color(0xf9ae47).lerp(new T.Color(0xb02c1d), (v.x + 1) * 0.49)
        const crease = Math.exp(-v.x * v.x * 42) * max(0, v.z)
        v.y -= 0.21 * max(0, v.y) ** 12
        v.multiplyScalar(0.063 - 0.005 * crease)
        return c.multiplyScalar(0.9 + 0.17 * Math.random() - 0.31 * crease)
      })
      put(peach.rotateY(yaw), null, x, y, z)
      put(new T.CylinderGeometry(0.002, 0.003, 0.028, 6), 0x694324, x, y + 0.06, z)
      const leaf = new T.SphereGeometry(1, 9, 5).scale(0.05, 0.004, 0.018)
      leaf.rotateZ(-0.23).translate(0.042, 0, 0).rotateY(yaw)
      put(leaf, 0x496a27, x, y + 0.066, z)
    }
  })

  item('bread', -0.216, 0.208, 0.22, () => {
    contact(0, 0, 0.8, 0.56)
    put(new T.CylinderGeometry(1, 0.99, 0.024, 56).scale(0.30, 1, 0.193), 0xffdcaa, 0, 0.014, 0, board)
    contact(0, 0, 0.57, 0.36, 0.028)
    const loaf = mottled(new T.SphereGeometry(1, 72, 45), v => {
      const slit = abs((v.x - v.z * 0.28) * 3 - Math.round((v.x - v.z * 0.28) * 3))
      const score = max(0, 1 - slit * 4.2) * min(1, max(0, (v.y - 0.42) * 6))
      const crust = new T.Color(0x974713).lerp(new T.Color(0xe69340), 0.45 + 0.24 * v.y)
      crust.lerp(new T.Color(0xffda85), score)
      const grit = Math.random()
      v.x *= 0.24
      v.z *= 0.113
      v.y = max(0, 0.041 + v.y * 0.106 + 0.004 * grit - score * 0.014)
      return crust.multiplyScalar(0.74 + grit * 0.46)
    })
    put(loaf, null, 0, 0.026, 0)
  })

  function place(x, y, z, yaw, selected) {
    const c = cos(yaw), s = sin(yaw)
    const base = height(x, z)
    const level = abs(base - y) > 0.065
    const offset = (u, v) => level ? 0 : height(x + u * c + v * s, z - u * s + v * c) - base
    spread.position.set(x, y, z)
    spread.rotation.y = yaw
    spread.clear()
    for (const [name, { group, x: u, z: v, yaw: angle }] of items) {
      if (!selected.includes(name)) continue
      if (name === 'blanket') {
        for (const mesh of group.children) {
          const g = mesh.geometry, p = g.attributes.position
          for (let i = 0; i < p.count; i++) {
            const a = p.getX(i), b = p.getZ(i)
            const folds = 0.002 * sin(20 * a + 13 * b) + 0.004 * sin(26 * b + 6 * a) * a * a
            p.setY(i, 0.021 + folds + offset(a, b))
          }
          p.needsUpdate = true
          g.computeVertexNormals()
          g.computeBoundingSphere()
        }
      } else {
        const dx = (offset(u + 0.1, v) - offset(u - 0.1, v)) / 0.2
        const dz = (offset(u, v + 0.1) - offset(u, v - 0.1)) / 0.2
        const up = new T.Vector3(0, 1, 0)
        group.quaternion.setFromUnitVectors(up, new T.Vector3(-dx, 1, -dz).normalize())
        group.rotateY(angle)
        group.position.y = offset(u, v) + (selected.includes('blanket') ? 0.023 : 0.009)
      }
      spread.add(group)
    }
    if (spread.children.length) scene.add(spread)
    else clear()
  }
  function clear() {
    spread.removeFromParent()
  }
  const ray=new T.Raycaster()
  function pick(x,y,camera){
    ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera)
    const hit=ray.intersectObjects(spread.children,true).find(h=>h.object.material!==shade)
    let item=hit?.object
    while(item?.parent&&item.parent!==spread)item=item.parent
    return item?.name
  }
  function copy(id){
    const copy=items.get(id).group.clone()
    copy.position.set(0,0,0)
    copy.rotation.set(0,0,0)
    for(const part of copy.children)part.castShadow=false
    return copy
  }
  function include(name,group,x,z){
    group.name=name
    group.position.set(x,0,z)
    items.set(name,{group,x,z,yaw:0})
  }
  return { place, clear, pick, copy, include }
}

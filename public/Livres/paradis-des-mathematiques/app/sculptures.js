// The book supplies the plinth, lift, user rotation and lights. Each mechanism
// works in local coordinates with the surface of the plinth at y = 0.
import {
  Mesh, Group, Object3D, Vector3, InstancedMesh, CylinderGeometry, SphereGeometry,
  BoxGeometry, PlaneGeometry, BufferGeometry, Float32BufferAttribute,
  MeshStandardMaterial, MeshBasicMaterial, Color, EdgesGeometry, TorusGeometry,
  TubeGeometry, CatmullRomCurve3, DoubleSide, TetrahedronGeometry, IcosahedronGeometry,
  OctahedronGeometry, DodecahedronGeometry, CircleGeometry, CanvasTexture,
  SRGBColorSpace, RoundedBoxGeometry
} from './three.js'

const { PI, cos, sin, sqrt } = Math
const turn = 2 * PI
const vec = (x, y, z) => new Vector3(x, y, z)
const up = vec(0, 1, 0)
const clamp = t => Math.max(0, Math.min(1, t))
const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t))
const follow = (value, target, dt) => target + (value - target) * Math.exp(-8 * dt)
const finish = (color, options) => new MeshStandardMaterial({ color, roughness: .32, metalness: .16, ...options })

function workshop() {
  return {
    gold: finish(0xffc15d, { metalness: .56, roughness: .25, emissive: 0x4b2204 }),
    bronze: finish(0xb46a29, { metalness: .55 }),
    ink: finish(0x073647),
    jade: finish(0x00a2ac, { emissive: 0x003740 }),
    ice: finish(0x70fff8, { emissive: 0x158589, roughness: .18 }),
    ivory: finish(0xffedc4, { roughness: .48, metalness: .04 }),
    red: finish(0xff4821, { emissive: 0x690f03, roughness: .19 })
  }
}

function add(parent, object, x = 0, y = 0, z = 0) {
  parent.add(object)
  object.position.set(x, y, z)
  if (object.isMesh) {
    object.castShadow = !object.material.transparent
    object.receiveShadow = true
  }
  return object
}

const part = (parent, x, y, z) => add(parent, new Group(), x, y, z)
const mesh = (parent, shape, mat, ...at) => add(parent, new Mesh(shape, mat), ...at)
const bead = (p, mat, r, ...at) => mesh(p, new SphereGeometry(r, 18, 12), mat, ...at)
const box = (p, mat, w, h, d, r, ...at) =>
  mesh(p, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new BoxGeometry(w, h, d), mat, ...at)
const hoop = (p, mat, r, wire, ...at) => mesh(p, new TorusGeometry(r, wire, 8, 80), mat, ...at)
const disc = (p, mat, r, h, ...at) => {
  const cap = mesh(p, new CylinderGeometry(r, r, h, 72), mat, ...at)
  cap.rotation.x = PI / 2
  return cap
}

function tube(p, mat, points, radius, closed = false) {
  const path = new CatmullRomCurve3(points, closed)
  return mesh(p, new TubeGeometry(path, points.length * 2, radius, 8, closed), mat)
}

// Repeated moving parts share a draw call. Refresh the bounds for both
// frustum culling and ray picking after the instance matrices have changed.
function batch(p, shape, mat, count) {
  const array = add(p, new InstancedMesh(shape, mat, count))
  const item = new Object3D()
  return draw => {
    for (let i = 0; i < count; i++) {
      draw(item, i)
      item.updateMatrix()
      array.setMatrixAt(i, item.matrix)
    }
    array.instanceMatrix.needsUpdate = true
    array.computeBoundingSphere()
  }
}

function join(item, a, b) {
  item.position.lerpVectors(a, b, .5)
  item.scale.y = a.distanceTo(b)
  item.quaternion.setFromUnitVectors(up, direction.subVectors(b, a).normalize())
}
const direction = vec()

function dial(p, m, radius, pivotY) {
  const plate = part(p, 0, pivotY, 0)
  plate.rotation.x = -.87
  hoop(plate, m.bronze, radius, .022)
  hoop(plate, m.gold, radius + .009, .009, 0, 0, .016)
  hoop(plate, m.gold, radius - .027, .005, 0, 0, .016)
  batch(plate, new BoxGeometry(.004, 1, .004), m.ivory, 60)((o, i) => {
    const a = i * turn / 60
    o.position.set(sin(a) * (radius - .01), cos(a) * (radius - .01), .021)
    o.rotation.z = -a
    o.scale.y = i % 5 ? .012 : .026
  })
  for (const sign of [-1, 1]) {
    const x = sign * radius
    mesh(p, new CylinderGeometry(.018, .032, pivotY, 12), m.bronze, x, pivotY / 2, 0)
    bead(p, m.gold, .038, x, pivotY, 0)
    bead(plate, m.red, .017, x, 0, .034)
  }
  return plate
}

function canvasTexture(w, h, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d'), w, h)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

// Fibonacci tiling. Each new square's leading corner is the previous
// quarter-circle endpoint. This keeps both position and tangent continuous.
function golden(group, m) {
  const stand = part(group, 0, .263, 0)
  stand.rotation.x = -.65
  box(stand, m.bronze, .86, .546, .044, .014, 0, 0, -.024)
  box(stand, m.gold, .864, .55, .013, .006, 0, 0, -.003)
  for (const x of [-.32, .32]) {
    mesh(group, new CylinderGeometry(.019, .042, .22, 16), m.bronze, x, .11, -.03)
    bead(group, m.gold, .042, x, .216, -.03)
  }
  const sizes = [1, 1, 2, 3, 5, 8, 13, 21, 34]
  const tiles = []
  const tileShape = new RoundedBoxGeometry(1, 1, .044, 2, .016)
  let x = 0, y = 1
  const side = i => PI + i * PI / 2
  sizes.forEach((s, i) => {
    const a = side(i)
    const cx = x - Math.round(s * cos(a)), cy = y - Math.round(s * sin(a))
    const dx = Math.sign(cos(a + PI / 4)), dy = Math.sign(sin(a + PI / 4))
    const face = mesh(stand, tileShape, i % 2 ? m.ink : m.jade)
    const map = canvasTexture(128, 128, ctx => {
      ctx.font = 'italic bold 82px Georgia, serif'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#ffefbf'
      ctx.fillText(String(s), 64, 91)
    })
    const numeral = mesh(stand, new PlaneGeometry(1, 1), new MeshBasicMaterial({ map, alphaTest: .4 }))
    numeral.castShadow = false
    const arc = mesh(stand, new BufferGeometry(), m.gold)
    tiles.push({ s, cx, cy, dx, dy, face, numeral, arc })
    x = cx + Math.round(s * cos(a + PI / 2))
    y = cy + Math.round(s * sin(a + PI / 2))
  })
  const tracer = bead(stand, m.red, .026)
  let count = 6, phase = 5.55, scale, transform
  function layout() {
    // A quarter turn keeps the long edge on the base as the ratio converges.
    const flip = count % 2
    const cells = tiles.slice(0, count)
    const minX = Math.min(...cells.map(t => t.cx + Math.min(t.s * t.dx, 0)))
    const minY = Math.min(...cells.map(t => t.cy + Math.min(t.s * t.dy, 0)))
    const width = sizes[count - 1] + sizes[count - 2]
    scale = .834 / width
    transform = (u, v, h) => flip
      ? vec((v - minY - width / 2) * scale, (minX + sizes[count - 1] / 2 - u) * scale, h)
      : vec((u - minX - width / 2) * scale, (v - minY - sizes[count - 1] / 2) * scale, h)
    tiles.forEach(({ s, cx, cy, dx, dy, face, numeral, arc }, i) => {
      // Raycaster also traverses invisible children. Detach unused tiles.
      if (i >= count) {
        stand.remove(face, numeral, arc)
        return
      }
      if (!face.parent) stand.add(face, numeral, arc)
      numeral.visible = s * scale > .06
      const size = s * scale
      face.position.copy(transform(cx + dx * s / 2, cy + dy * s / 2, .024))
      face.scale.x = face.scale.y = size - Math.min(.005, size * .09)
      numeral.position.copy(transform(cx + dx * s * .32, cy + dy * s * .32, .0465))
      numeral.scale.setScalar(Math.min(.132, size * .46))
      arc.position.copy(transform(cx, cy, .068))
      arc.rotation.z = side(i) - flip * PI / 2
      arc.geometry.dispose()
      arc.geometry = new TorusGeometry(size, Math.min(.012, size * .13), 8, 32, PI / 2)
    })
  }
  layout()
  return {
    activate() {
      count = count === sizes.length ? 5 : count + 1
      phase = count - 1
      layout()
    },
    update(dt) {
      phase = (phase + dt * .64) % (2 * count)
      const progress = Math.min(phase, 2 * count - phase, count - 1e-8)
      const { s, cx, cy } = tiles[Math.floor(progress)]
      const a = side(progress)
      tracer.position.copy(transform(cx + s * cos(a), cy + s * sin(a), .077))
      tracer.scale.setScalar(Math.min(1, scale * s * 12))
    }
  }
}

function platonic(group, m) {
  const crystal = part(group, 0, .365, 0)
  const solids = [
    new TetrahedronGeometry(.34), new BoxGeometry(.384, .384, .384),
    new OctahedronGeometry(.34), new DodecahedronGeometry(.317), new IcosahedronGeometry(.328)
  ].map(shape => {
    const body = part(crystal)
    const core = mesh(body, shape, finish(0x007e94, {
      emissive: 0x002938, flatShading: true, roughness: .21, metalness: .31
    }))
    core.scale.setScalar(.81)
    mesh(body, shape, finish(0x7affff, {
      emissive: 0x044452, transparent: true, opacity: .46,
      flatShading: true, roughness: .15, depthWrite: false
    }))
    const edges = new EdgesGeometry(shape)
    const positions = edges.getAttribute('position')
    const vertices = new Map()
    const points = []
    for (let i = 0; i < positions.count; i++) {
      const point = vec().fromBufferAttribute(positions, i)
      vertices.set(point.toArray().map(n => Math.round(n * 1e5)).join(), point)
      points.push(point)
    }
    edges.dispose()
    const nodes = [...vertices.values()]
    batch(body, new CylinderGeometry(.0075, .0075, 1, 8), m.gold, points.length / 2)(
      (o, i) => join(o, points[2 * i], points[2 * i + 1]))
    batch(body, new SphereGeometry(.018, 12, 8), m.ivory, nodes.length)(
      (o, i) => o.position.copy(nodes[i]))
    return body
  })
  let current = 4, reveal = 1
  function select(index) {
    if (!solids[index]) return
    if (index !== current) reveal = 0
    current = index
    crystal.clear()
    crystal.add(solids[current])
  }
  select(current)
  crystal.rotation.set(.28, -.54, -.17)
  return {
    select, activate: () => select((current + 1) % solids.length),
    update(dt) {
      reveal = clamp(reveal + dt * 2.8)
      crystal.scale.setScalar(.65 + .35 * ease(reveal))
      crystal.rotation.y += dt * (.41 + (1 - reveal) * 2.2)
    }
  }
}

// Map a square grid continuously onto the disc. The escape time drives both
// the colour of the enamel and the actual depth of the engraved landscape.
function mandelbrot(group, m) {
  const plate = dial(group, m, .402, .31)
  disc(plate, m.ink, .394, .05, 0, 0, -.024)
  const size = 320, divisions = 90
  const map = canvasTexture(size, size, () => {})
  const ctx = map.image.getContext('2d')
  const pixels = ctx.createImageData(size, size)
  const height = new Float32Array(size * size)
  const relief = new PlaneGeometry(2, 2, divisions, divisions)
  const { position, uv } = relief.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i)
    uv.setXY(i, .5 + x * .5 * sqrt(1 - y * y / 2), .5 + y * .5 * sqrt(1 - x * x / 2))
  }
  mesh(plate, relief, finish(0xffffff, { map, emissiveMap: map, emissive: 0x383838, metalness: .05 }))
  const windows = [
    [-.72, 0, 3.08], [-.7436, .1318, .49], [-.74364, .13183, .052],
    [-.743643887, .131825904, .0036]
  ]
  const colours = [[4, 26, 57], [5, 85, 117], [4, 196, 194], [171, 248, 219],
    [255, 190, 71], [185, 87, 30], [20, 51, 77]]
  let level = 0, pulse = 0
  function engrave() {
    const [cx, cy, span] = windows[level]
    const max = 88 + 48 * level
    // The full view is symmetric about the real axis. Cropped views are not.
    for (let row = 0; row < (cy === 0 ? size / 2 : size); row++) {
      const b = cy + (.5 - (row + .5) / size) * span
      const b2 = b * b
      for (let col = 0; col < size; col++) {
        if ((col - size/2) ** 2 + (row - size/2) ** 2 > (size/2 + 3) ** 2) continue
        const a = cx + ((col + .5) / size - .5) * span
        const index = row * size + col
        const q = (a - .25) ** 2 + b2
        let n = 0, x = 0, y = 0
        if (q * (q + a - .25) <= .25 * b2 || (a + 1) ** 2 + b2 <= 1 / 16) n = max
        while (n < max && x * x + y * y <= 4) {
          const nx = x * x - y * y + a
          y = 2 * x * y + b
          x = nx
          n++
        }
        const offset = index * 4
        if (n === max) {
          height[index] = .073
          pixels.data[offset] = 4
          pixels.data[offset + 1] = 19
          pixels.data[offset + 2] = 36
        } else {
          const escape = n + 1 - Math.log2(.5 * Math.log(x * x + y * y))
          const t = (Math.log2(1 + escape) * 1.65 + 5.0 - level * 1.6) % colours.length
          const band = Math.floor(t)
          const base = colours[band], next = colours[(band + 1) % colours.length]
          for (let k = 0; k < 3; k++) {
            pixels.data[offset + k] = base[k] + (next[k] - base[k]) * (t - band)
          }
          height[index] = Math.min(.058, .009 * Math.log2(escape + 1))
        }
        pixels.data[offset + 3] = 255
      }
      if (cy === 0) {
        const source = row * size, target = (size - row - 1) * size
        height.copyWithin(target, source, source + size)
        pixels.data.copyWithin(4 * target, 4 * source, 4 * (source + size))
      }
    }
    ctx.putImageData(pixels, 0, 0)
    map.needsUpdate = true
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i), v = uv.getY(i)
      const index = Math.round((1 - v) * (size - 1)) * size + Math.round(u * (size - 1))
      const x = u - .5, y = v - .5
      position.setXYZ(i, x * .752, y * .752, .005 + height[index] * clamp((.25 - x*x - y*y) * 40))
    }
    position.needsUpdate = true
    relief.computeVertexNormals()
    relief.computeBoundingSphere()
  }
  engrave()
  return {
    activate() {
      level = (level + 1) % windows.length
      engrave()
      pulse = 1
    },
    update(dt) {
      pulse = Math.max(0, pulse - 1.8 * dt)
      plate.rotation.x = -.87 - .19 * sin(PI * pulse)
    }
  }
}

function tesseract(group, m) {
  const cradle = part(group, 0, .37, 0)
  cradle.rotation.set(-.31, .49, .09)
  const points = Array.from({ length: 16 }, () => vec())
  const cubes = [], links = []
  for (let v = 0; v < 16; v++) {
    // Vertices are adjacent iff their four-bit labels differ in just one bit.
    for (const bit of [1, 2, 4, 8]) {
      if (!(v & bit)) (bit === 8 ? links : cubes).push([v, v | bit])
    }
  }
  const bars = (list, material, r) => {
    const rods = batch(cradle, new CylinderGeometry(r, r, 1, 9), material, list.length)
    return () => rods((o, i) => join(o, points[list[i][0]], points[list[i][1]]))
  }
  const drawEdges = bars(cubes, m.ice, .0088)
  const drawLinks = bars(links, m.gold, .009)
  const hardware = batch(cradle, new SphereGeometry(.018, 12, 8), m.bronze, 16)
  const studs = batch(cradle, new IcosahedronGeometry(.021), m.ivory, 16)
  let a = .12, b = -.14, speed = 0
  return {
    activate() { speed = (speed + 1) % 3 },
    update(dt) {
      const delta = dt * [1, 2.7, .28][speed]
      a += delta * .31
      b += delta * .13
      const d = 3.2
      points.forEach((point, i) => {
        const x = (i & 1) ? 1 : -1, y = (i & 2) ? 1 : -1
        const z = (i & 4) ? 1 : -1, w = (i & 8) ? 1 : -1
        const u = x * sin(a) + w * cos(a)
        const depth = y * sin(b) + u * cos(b)
        point.set(x * cos(a) - w * sin(a), y * cos(b) - u * sin(b), z)
        point.multiplyScalar(.134 * d / (d - depth))
      })
      drawEdges()
      drawLinks()
      hardware((o, i) => o.position.copy(points[i]))
      studs((o, i) => o.position.copy(points[i]))
    }
  }
}

// A travelling sinusoid, with phase varying across the depth of the sheet.
// Its seams and the bead use the same function as the surface.
function waves(group, m) {
  const frame = part(group, 0, .288, 0)
  frame.rotation.x = -.45
  const segments = 92, lanes = 20
  const film = new PlaneGeometry(.84, .38, segments, lanes)
  const positions = film.getAttribute('position')
  const colors = new Float32BufferAttribute(new Float32Array(positions.count * 3), 3)
  film.setAttribute('color', colors)
  mesh(frame, film, finish(0xffffff, { vertexColors: true, side: DoubleSide, roughness: .23 }))
  const tint = new Color(), low = new Color(0x003957), high = new Color(0x52fff2)
  const seams = [0, 5, 10, 15, 20].map(j => {
    const border = j === 0 || j === lanes
    const stripe = new PlaneGeometry(.84, 1, segments, 1)
    const mat = (border ? m.gold : m.ice).clone()
    mat.side = DoubleSide
    mesh(frame, stripe, mat)
    return { j, stripe, width: border ? .021 : .008 }
  })
  const marker = bead(frame, m.red, .033)
  const collar = hoop(frame, m.gold, .034, .006)
  box(group, m.ink, .856, .034, .09, .012, 0, .022, 0)
  box(group, m.gold, .86, .007, .093, .003, 0, .035, 0)
  const forks = batch(group, new CylinderGeometry(.009, .015, 1, 10), m.bronze, 2)
  const foot = vec(), tip = vec()
  let cycle = 0, frequency = 1.46, angle = 0
  const wave = (u, v) => sin(turn * u * frequency - angle + (v - .5) * 2.8)
  return {
    activate() { cycle = (cycle + 1) % 4 },
    update(dt) {
      angle += dt * 2.1
      frequency = follow(frequency, [1.46, 2.25, 3.1, .84][cycle], dt)
      for (let j = 0; j <= lanes; j++) {
        for (let i = 0; i <= segments; i++) {
          const k = j * (segments + 1) + i, value = wave(i / segments, j / lanes)
          positions.setXYZ(k, .84 * (i / segments - .5), .139 * value, .38 * (j / lanes - .5))
          tint.copy(low).lerp(high, .5 + .5 * value)
          colors.setXYZ(k, tint.r, tint.g, tint.b)
        }
      }
      colors.needsUpdate = positions.needsUpdate = true
      film.computeVertexNormals()
      for (const { j, stripe, width } of seams) {
        const p = stripe.attributes.position
        for (let i = 0; i <= segments; i++) {
          for (let side = 0; side < 2; side++) {
            const z = .38 * (j / lanes - .5) + width * (side - .5)
            p.setXYZ(i + side * (segments + 1), .84 * (i / segments - .5),
              .139 * wave(i / segments, z / .38 + .5) + .004, z)
          }
        }
        p.needsUpdate = true
        stripe.computeVertexNormals()
        stripe.computeBoundingSphere()
      }
      const u = .5 + .45 * sin(.46 * angle)
      marker.position.set(.84 * (u - .5), .139 * wave(u, .5) + .016, 0)
      collar.position.copy(marker.position)
      forks((o, i) => {
        const x = (i - .5) * .84
        foot.set(x, .033, 0)
        tip.set(x, .139 * wave(i, .5), 0).applyQuaternion(frame.quaternion).add(frame.position)
        join(o, foot, tip)
      })
    }
  }
}


// The same function and derivative as the two calculus experiments.
const f = x => sin(x) + .18 * x
const derivative = x => cos(x) + .18
const samples = (count, sample) => Array.from({ length: count + 1 }, (_, i) => sample(i / count))

function tangent(group, m) {
  const panel = part(group, 0, .282, 0)
  panel.rotation.x = -.72
  const unit = .125
  const scale = part(panel, 0, 0, -.024)
  box(scale, m.bronze, .89, .528, .054, .024)
  box(scale, m.ink, .866, .51, .055, .019, 0, 0, .003)
  for (const x of [-.38, .38]) {
    mesh(group, new CylinderGeometry(.018, .029, .274, 12), m.gold, x, .137, -.036)
    bead(panel, m.gold, .017, x, .204, .012)
    bead(panel, m.gold, .017, x, -.204, .012)
  }
  batch(panel, new BoxGeometry(.002, .468, .002), m.jade, 13)((o, i) => {
    o.position.set((i - 6) * unit / 2, 0, .008)
  })
  batch(panel, new BoxGeometry(.818, .002, .002), m.jade, 7)((o, i) => {
    o.position.set(0, (i - 3) * unit / 2, .008)
  })
  box(panel, m.ivory, .825, .004, .004, 0, 0, 0, .01)
  box(panel, m.ivory, .004, .472, .004, 0, 0, 0, .01)
  tube(panel, m.ice, samples(80, u => {
    const x = (u - .5) * 6.6
    return vec(x * unit, f(x) * unit, .036)
  }), .017)
  const arm = part(panel, 0, 0, .058)
  const ray = box(arm, m.gold, 1, .019, .025, .009)
  const capA = bead(arm, m.ivory, .017)
  const capB = bead(arm, m.ivory, .017)
  hoop(arm, m.gold, .04, .009, 0, 0, .015)
  bead(arm, m.red, .035, 0, 0, .015)
  const points = [.8, 1.75, 2.64, -2.64, -1.75, -.8, 0]
  let index = 0, x = points[0]
  return {
    activate() { index = (index + 1) % points.length },
    update(dt) {
      x = follow(x, points[index], dt)
      const slope = derivative(x), y = f(x)
      arm.position.set(x * unit, y * unit, .058)
      arm.rotation.z = Math.atan(slope)
      // Clip the line to the instrument's frame on both sides of the pin.
      const distance = sign => Math.min(.51,
        (.41 - sign * x * unit) / cos(arm.rotation.z),
        (.234 - Math.sign(sign * slope) * y * unit) / Math.max(.001, Math.abs(sin(arm.rotation.z))))
      const left = -distance(-1), right = distance(1)
      ray.position.x = (left + right) / 2
      ray.scale.x = right - left
      capA.position.x = left
      capB.position.x = right
    }
  }
}

function integral(group, m) {
  const river = part(group, 0, .099, .12)
  river.rotation.x = -.56
  const value = x => f(x) * .34
  const horizontal = x => .215 * (x - 1.9)
  box(river, m.ink, .876, .065, .18, .018, 0, -.035, 0)
  box(river, m.gold, .884, .014, .186, .006, 0, -.006, 0)
  const count = 38
  const from = .4
  tube(river, m.gold, samples(76, u => vec(horizontal(u * 3.8), value(u * 3.8), .019)), .014)
  const bars = batch(river, new BoxGeometry(.0196, 1, .092), m.jade, count)
  const levels = batch(river, new BoxGeometry(.0196, 1, .119), m.ice, count)
  bars((o, i) => {
    const x = (i + .5) / 10
    o.scale.y = value(x)
    o.position.set(horizontal(x), o.scale.y / 2, -.047)
  })
  const pin = part(river, horizontal(from), 0, .045)
  const stem = mesh(pin, new CylinderGeometry(.008, .008, 1, 12), m.gold)
  const head = bead(pin, m.red, .029)
  const bounds = [3.2, 3.8, .9, 1.7, 2.4]
  let index = 0, to = bounds[0]
  return {
    activate() { index = (index + 1) % bounds.length },
    update(dt) {
      to = follow(to, bounds[index], dt)
      levels((o, i) => {
        const x = (i + .5) / 10
        const height = x < from ? 0 : value(x) * ease((to - x) * 8 + .5)
        o.scale.y = Math.max(.001, height)
        o.position.set(horizontal(x), (height - .004) / 2, -.009)
      })
      pin.position.x = horizontal(to)
      stem.scale.y = value(to)
      stem.position.y = stem.scale.y / 2
      head.position.y = stem.scale.y
    }
  }
}

function transforms(group, m) {
  const portal = dial(group, m, .402, .31)
  disc(portal, m.ink, .376, .045, 0, 0, -.026)
  hoop(portal, m.jade, .29, .004)
  hoop(portal, m.jade, .21, .003)
  box(portal, m.gold, .726, .005, .006, 0)
  box(portal, m.gold, .005, .726, .006, 0)
  // Use the asymmetrical F of the matrix experiment so that even a
  // reflection through the horizontal axis is distinguishable by eye.
  function letter(parent, mat) {
    const pieces = [[.14, .7, .28, 1.4], [.565, 1.275, .57, .25], [.5, .725, .44, .25]]
    for (const [x, y, w, h] of pieces) {
      box(parent, mat, w * .235, h * .235, .064, .008, (x - .425) * .235, (y - .7) * .235, 0)
    }
    for (const z of [-.032, .032]) bead(parent, m.red, .016, -.068, -.128, z)
  }
  const ghost = part(portal, -.166, 0, .048)
  const arm = part(portal, .166, 0, .054)
  const copy = part(arm)
  letter(ghost, finish(0xa6fff6, { transparent: true, opacity: .46, emissive: 0x11666a }))
  letter(copy, m.gold)
  const modes = [[.166, .4, 0], [.166, -PI / 2, 0], [.166, 0, PI], [.112, 0, 0]]
  let mode = 0
  arm.rotation.z = modes[mode][1]
  return {
    activate() { mode = (mode + 1) % modes.length },
    update(dt) {
      const [x, rotate, reflect] = modes[mode]
      arm.position.x = follow(arm.position.x, x, dt)
      arm.rotation.z = follow(arm.rotation.z, rotate, dt)
      copy.rotation.x = follow(copy.rotation.x, reflect, dt)
      arm.position.z = .054 + .17 * sin(copy.rotation.x)
      arm.position.y = follow(arm.position.y, mode === 3 ? -.112 : 0, dt)
    }
  }
}

function infinity(group, m) {
  const hotel = part(group, 0, .082, .098)
  hotel.rotation.x = -.63
  box(hotel, m.bronze, .877, .056, .155, .017, 0, -.024, 0)
  box(hotel, m.gold, .86, .016, .169, .007)
  const doors = 5, width = .16, x = i => (i - 2) * width
  batch(hotel, new BoxGeometry(.139, .18, .066), m.ink, doors)((o, i) => {
    o.position.set(x(i), .093, -.014)
  })
  batch(hotel, new CircleGeometry(.07, 32), m.ink, doors)((o, i) => {
    o.position.set(x(i), .181, .019)
  })
  batch(hotel, new TorusGeometry(.077, .012, 8, 24, PI), m.gold, doors)((o, i) => {
    o.position.set(x(i), .18, .025)
  })
  batch(hotel, new CylinderGeometry(.012, .018, .174, 12), m.ivory, doors + 1)((o, i) => {
    o.position.set(x(i - .5), .093, .025)
  })
  batch(hotel, new BoxGeometry(.049, .029, .054), m.gold, doors + 1)((o, i) => {
    o.position.set(x(i - .5), .174, .025)
  })
  const guests = Array.from({ length: doors + 1 }, (_, i) => {
    const guest = part(hotel)
    const mat = i === doors ? m.red : i % 2 ? m.ice : m.gold
    bead(guest, mat, .026, 0, .107, 0)
    mesh(guest, new CylinderGeometry(.022, .039, .065, 12), mat, 0, .043, 0)
    return guest
  })
  const path = a => vec(.298 * cos(a), .408 + .091 * sin(2 * a), .01 + .041 * sin(a))
  const curve = Array.from({ length: 96 }, (_, i) => path(turn * i / 96))
  tube(hotel, m.gold, curve, .024, true)
  tube(hotel, m.ice, curve.map(p => p.clone().add(vec(0, 0, .021))), .011, true)
  const light = bead(hotel, m.ivory, .031)
  let clock = .65, step = 1
  return {
    activate() {
      // k -> k + 1. Only a finite window on the occupied rooms is visible.
      guests.unshift(guests.pop())
      step = 0
    },
    update(dt) {
      clock += dt * .79
      step = clamp(step + dt * 1.14)
      const t = ease(step)
      guests.forEach((g, i) => {
        const size = i === 0 ? t : i === doors ? 1 - t : 1
        g.visible = size > .01
        g.scale.setScalar(size)
        g.position.set(x(i - 1 + t), .013 * sin(PI * t), .055 + .087 * sin(PI * t))
      })
      light.position.copy(path(clock))
      light.position.z += .029
    }
  }
}

function thanks(group, m) {
  const envelope = part(group, 0, .153, .025)
  envelope.rotation.x = -.89
  box(envelope, m.gold, .758, .444, .046, .015)
  box(envelope, m.ivory, .748, .434, .052, .013)
  const fold = new BufferGeometry()
  fold.setAttribute('position', new Float32BufferAttribute([
    -.366, .211, .027, 0, -.044, .049, .366, .211, .027
  ], 3))
  fold.computeVertexNormals()
  mesh(envelope, fold, finish(0xfff5dc, { metalness: 0 }))
  for (const sign of [-1, 1]) {
    const point = vec(.365 * sign, .21, .03)
    const foldEdge = mesh(envelope, new CylinderGeometry(.004, .004, 1, 8), m.gold)
    join(foldEdge, point, vec(0, -.044, .052))
    const lower = mesh(envelope, new CylinderGeometry(.0025, .0025, 1, 8), m.bronze)
    join(lower, vec(.365 * sign, -.207, .03), vec(.058 * sign, .006, .03))
  }

  const seal = part(envelope, 0, -.028, .065)
  const wax = finish(0xab1b27, { emissive: 0x300300, roughness: .36 })
  disc(seal, wax, .107, .03)
  batch(seal, new SphereGeometry(.02, 10, 7), wax, 20)((o, i) => {
    const a = i * turn / 20
    o.position.set(.103 * cos(a), .103 * sin(a), -.003)
  })
  hoop(seal, m.gold, .085, .005, 0, 0, .016)
  const stamp = canvasTexture(192, 192, ctx => {
    ctx.fillStyle = '#9b1722'
    ctx.fillRect(0, 0, 192, 192)
    ctx.font = 'italic bold 82px Georgia, serif'
    ctx.fillStyle = '#ffe597'
    ctx.textAlign = 'center'
    ctx.fillText('FM', 96, 123)
  })
  mesh(seal, new CircleGeometry(.081, 56), new MeshBasicMaterial({ map: stamp }), 0, 0, .016)

  // Each vane is folded along the rachis. Individual barbs sweep toward
  // the tip, leaving a few small natural notches in the feather's profile.
  const pen = part(envelope, .115, -.124, .091)
  const spine = t => vec(.048 * t * t, .562 * t, .055 * sin(t * PI))
  const feathers = []
  for (const sign of [-1, 1]) {
    const outer = t => {
      const p = spine(t)
      const w = Math.pow(Math.max(0, sin(PI * (t - .21) / .79)), .68)
      p.x += sign * w * (sign > 0 ? .076 : .099)
      p.y += w * .068
      p.z -= w * .037
      return p
    }
    const barbs = 26
    for (let i = 0; i < barbs; i++) {
      const a = .21 + i * .79 / barbs
      const b = a + .79 / barbs
      const edge = outer(b - (i % 7 === 4 ? .013 : .0009))
      for (const v of [spine(a), outer(a), edge, edge, spine(b), spine(a)]) {
        feathers.push(v.x, v.y, v.z)
      }
    }
  }
  const feather = new BufferGeometry()
  feather.setAttribute('position', new Float32BufferAttribute(feathers, 3))
  feather.computeVertexNormals()
  mesh(pen, feather, finish(0x0099a6, { side: DoubleSide, flatShading: true, emissive: 0x00252d }))
  tube(pen, m.gold, samples(22, spine), .006)
  const nib = mesh(pen, new CylinderGeometry(.014, .001, 1, 6), m.gold)
  join(nib, spine(0), spine(.155))
  let phase = 0, press = 1
  return {
    activate() { press = 0 },
    update(dt) {
      phase += dt * 1.45
      pen.rotation.z = -.382 + .085 * sin(phase)
      pen.rotation.x = .18 + .035 * cos(phase)
      press = clamp(press + dt * 1.32)
      const lift = sin(PI * clamp(press * 1.45))
      seal.position.z = .065 + .143 * lift
      seal.rotation.z = .35 * lift
      seal.scale.setScalar(1 + .25 * lift + .092 * sin(PI * clamp((press - .69) / .31)))
    }
  }
}

export function makeSculpture(id) {
  const create = { golden, platonic, mandelbrot, tesseract, waves, tangent, integral, transforms, infinity, thanks }[id]
  if (!create) return null
  const group = new Group()
  group.name = id
  const sculpture = create(group, workshop())
  sculpture.update(0, 0)
  // With the book paused, each explicit action still steps to its next pose.
  let changed = false
  return {
    group,
    update(dt, time) {
      if (!dt && !changed) return
      sculpture.update(dt || (id === 'thanks' ? .24 : 1.4), time)
      changed = false
    },
    activate() { sculpture.activate(); changed = true },
    select: sculpture.select && (index => { sculpture.select(index); changed = true })
  }
}

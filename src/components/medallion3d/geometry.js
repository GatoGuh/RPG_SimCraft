import * as THREE from 'three'

// Medidas en unidades de mundo.
export const R_OUT = 2.48 // radio exterior del medallón
export const R_IN = 0.8 // radio interior de las piezas (hueco del botón central)
export const R_BOSS = 0.76 // radio del botón central
export const R_RIM = 2.08 // donde empieza el aro de bronce exterior
export const R_COLLAR = 1.0 // donde acaba el collar de bronce interior
export const PLATE_DEPTH = 0.26 // grosor de la placa de hierro
export const RIM_DEPTH = 0.14 // lo que sobresalen el aro y el collar sobre la placa

// Trazado general de la grieta a 30°, del borde interior al exterior. Las otras dos son la
// misma girada, pero cada una con su propia fractura irregular (ver roughen).
const CRACK_BASE = [
  [0.693, 0.4],
  [1.0, 0.62],
  [1.2, 0.68],
  [1.48, 0.88],
  [1.68, 0.94],
  [2.148, 1.24],
]
const CRACK_BASE_ANGLE = 30

export const CRACK_ANGLES = [30, 150, 270]

export function rotate([x, y], deg) {
  const a = (deg * Math.PI) / 180
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
}

// Generador pseudoaleatorio con semilla: la fractura sale siempre igual.
export function rng(seed) {
  let s = Math.floor(seed) % 2147483647 || 1
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

const norm = (deg) => ((Math.round(deg) % 360) + 360) % 360

// Subdivide cada tramo y desplaza los puntos intermedios a los lados: borde de rotura natural.
function roughen(points, seed, step = 0.045, amp = 0.032) {
  const r = rng(seed)
  const out = [points[0]]
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]
    const [bx, by] = points[i]
    const len = Math.hypot(bx - ax, by - ay)
    const n = Math.max(2, Math.ceil(len / step))
    const px = -(by - ay) / len
    const py = (bx - ax) / len
    for (let k = 1; k < n; k++) {
      const t = k / n
      const o = (r() - 0.5) * 2 * amp * Math.sin(Math.PI * t)
      out.push([ax + (bx - ax) * t + px * o, ay + (by - ay) * t + py * o])
    }
    out.push(points[i])
  }
  return out
}

const crackCache = new Map()
// Grieta en el ángulo dado (-90 y 270 son la misma).
export function crackAt(deg) {
  const key = norm(deg)
  if (!crackCache.has(key)) {
    const base = CRACK_BASE.map((p) => rotate(p, key - CRACK_BASE_ANGLE))
    crackCache.set(key, roughen(base, 1000 + key))
  }
  return crackCache.get(key)
}

/**
 * Fisuras que salen de la grieta hacia las dos piezas: caminos aleatorios que se van
 * afinando y a veces se ramifican. Cada una es una lista de puntos [x, y, grosor].
 */
export function fissuresAt(deg) {
  const r = rng(5000 + norm(deg))
  const crack = crackAt(deg)
  const result = []
  const grow = (x, y, angle, width, steps) => {
    const line = [[x, y, width]]
    for (let i = 0; i < steps; i++) {
      angle += (r() - 0.5) * 0.9
      const len = 0.03 + r() * 0.03
      x += Math.cos(angle) * len
      y += Math.sin(angle) * len
      const rad = Math.hypot(x, y)
      if (rad < R_COLLAR + 0.04 || rad > R_RIM - 0.04) break
      width *= 0.86
      line.push([x, y, width])
      if (width > 0.5 && r() < 0.18) grow(x, y, angle + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.5), width * 0.7, 4)
    }
    if (line.length > 1) result.push(line)
  }
  // Puntos de salida repartidos a lo largo de toda la grieta (por radio, dentro de la placa),
  // con algo de variación, para que no se amontonen en un mismo tramo.
  const N = 8
  const r0 = R_COLLAR + 0.08
  const r1 = R_RIM - 0.08
  for (let i = 0; i < N; i++) {
    const target = r0 + ((i + 0.2 + r() * 0.6) / N) * (r1 - r0)
    let k = 1
    while (k < crack.length - 2 && Math.hypot(...crack[k]) < target) k++
    const [x, y] = crack[k]
    const [nx, ny] = crack[k + 1]
    const along = Math.atan2(ny - y, nx - x)
    // Alternando: la mitad de las fisuras se mete en cada una de las dos piezas.
    const side = i % 2 ? -1 : 1
    grow(x, y, along + side * (Math.PI / 2 - 0.3 + r() * 0.6), 2.4 + r() * 1.6, 5 + Math.floor(r() * 6))
  }
  return result
}

// Las tres piezas: ángulos (grados, antihorario desde la derecha) y destino.
export const SECTIONS = [
  { to: '/juegos', title: 'Seleccionar juego', subtitle: 'Simular y buscar recetas', from: 30, until: 150, mid: 90 },
  { to: '/editor', title: 'Editor de simuladores', subtitle: 'Implementa un juego', from: 150, until: 270, mid: 210 },
  { to: '/peticion', title: 'Petición de adición', subtitle: 'Pide un juego nuevo', from: -90, until: 30, mid: -30 },
]

const len = ([x, y]) => Math.hypot(x, y)

// Tramo de la grieta entre dos radios, con los extremos interpolados.
function clipCrack(points, rA, rB) {
  const at = (r) => {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]
      const b = points[i]
      if (len(b) >= r) {
        const t = (r - len(a)) / (len(b) - len(a))
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      }
    }
    return points[points.length - 1]
  }
  const inner = points.filter((p) => len(p) > rA + 1e-4 && len(p) < rB - 1e-4)
  return [at(rA), ...inner, at(rB)]
}

// Contorno de una pieza entre los radios rA y rB, cortada por sus dos grietas.
export function segmentShape(fromDeg, toDeg, rA, rB) {
  const a = clipCrack(crackAt(fromDeg), rA, rB)
  const b = clipCrack(crackAt(toDeg), rA, rB).reverse()
  const ang = ([x, y]) => Math.atan2(y, x)
  let a0 = ang(a[a.length - 1])
  let a1 = ang(b[0])
  while (a1 <= a0) a1 += Math.PI * 2
  let i0 = ang(b[b.length - 1])
  let i1 = ang(a[0])
  while (i1 >= i0) i1 -= Math.PI * 2

  const shape = new THREE.Shape()
  shape.moveTo(...a[0])
  for (const p of a.slice(1)) shape.lineTo(...p)
  shape.absarc(0, 0, rB, a0, a1, false)
  for (const p of b.slice(1)) shape.lineTo(...p)
  shape.absarc(0, 0, rA, i0, i1, true)
  return shape
}

const BEVEL_SIZE = 0.8 // bevelSize = bevel * BEVEL_SIZE

const extrude = (shape, depth, bevel) =>
  new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * BEVEL_SIZE,
    bevelSegments: 4,
    curveSegments: 64,
  })

// Las tres partes de una pieza: placa de hierro, aro exterior y collar interior de bronce.
export function segmentGeometries(fromDeg, toDeg) {
  return {
    plate: extrude(segmentShape(fromDeg, toDeg, R_IN, R_OUT), PLATE_DEPTH, 0.03),
    rim: extrude(segmentShape(fromDeg, toDeg, R_RIM, R_OUT), RIM_DEPTH, 0.035),
    collar: extrude(segmentShape(fromDeg, toDeg, R_IN, R_COLLAR), RIM_DEPTH, 0.03),
  }
}

/**
 * Paredes incandescentes de las grietas: una tira vertical pegada a cada borde de rotura de
 * la pieza (por el lado del hueco), con color por vértice: al rojo blanco en el centro del
 * grosor y más oscuro hacia las caras. Tapa la pared de hierro, que se veía como un borde negro.
 */
export function crackWallGeometry(fromDeg, toDeg, midDeg, layers) {
  const mid = [Math.cos((midDeg * Math.PI) / 180), Math.sin((midDeg * Math.PI) / 180)]
  const positions = []
  const colors = []
  const indices = []
  const hot = new THREE.Color(2.6, 0.9, 0.18)
  const warm = new THREE.Color(1.2, 0.26, 0.03)
  const ember = new THREE.Color(0.7, 0.12, 0.01)
  for (const { rA, rB, z0, z1, bevel } of layers) {
    // La tira sigue el perfil del borde biselado: pegada al contorno en las caras y separada
    // bevelSize en el lateral. Así tapa también el chaflán, que de frente se veía negro.
    // El chaflán es un cuarto de círculo (como lo hace ExtrudeGeometry): la tira lo sigue con
    // varios puntos y un pelo por fuera; si fuera recta, la curva de hierro asomaría como línea negra.
    const bs = bevel * BEVEL_SIZE
    const zs = []
    const offs = []
    const cs = []
    const STEPS = 4
    for (let i = 0; i <= STEPS; i++) {
      const t = ((i / STEPS) * Math.PI) / 2
      zs.push(z0 + bevel * (1 - Math.cos(t)))
      offs.push(bs * Math.sin(t) + 0.007)
      cs.push(new THREE.Color().lerpColors(ember, warm, i / STEPS))
    }
    for (let i = STEPS; i >= 0; i--) {
      const t = ((i / STEPS) * Math.PI) / 2
      zs.push(z1 - bevel * (1 - Math.cos(t)))
      offs.push(bs * Math.sin(t) + 0.007)
      cs.push(new THREE.Color().lerpColors(warm, hot, i / STEPS).lerp(warm, i === 0 ? 0.6 : 0))
    }
    for (const deg of [fromDeg, toDeg]) {
      const line = clipCrack(crackAt(deg), rA, rB)
      const base = positions.length / 3
      line.forEach(([x, y], i) => {
        const [px, py] = line[Math.min(i + 1, line.length - 1)]
        const [qx, qy] = line[Math.max(i - 1, 0)]
        let nx = -(py - qy)
        let ny = px - qx
        const l = Math.hypot(nx, ny) || 1
        nx /= l
        ny /= l
        // Hacia el hueco: el lado contrario al centro de la pieza.
        if (nx * mid[0] + ny * mid[1] > 0) {
          nx = -nx
          ny = -ny
        }
        zs.forEach((z, k) => {
          positions.push(x + nx * offs[k], y + ny * offs[k], z)
          colors.push(cs[k].r, cs[k].g, cs[k].b)
        })
      })
      for (let i = 0; i < line.length - 1; i++) {
        for (let k = 0; k < zs.length - 1; k++) {
          const a = base + i * zs.length + k
          const b = a + zs.length
          indices.push(a, b, a + 1, a + 1, b, b + 1)
        }
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  return g
}

// Eslabón de cadena: tubo a lo largo de un óvalo alargado (dos semicírculos y dos rectas).
export function chainLinkGeometry() {
  const w = 0.085 // radio de las curvas
  const l = 0.085 // media longitud del tramo recto
  const pts = []
  const N = 16
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI
    pts.push(new THREE.Vector3(Math.cos(a) * w, l + Math.sin(a) * w, 0))
  }
  for (let i = 0; i <= N; i++) {
    const a = Math.PI + (i / N) * Math.PI
    pts.push(new THREE.Vector3(Math.cos(a) * w, -l + Math.sin(a) * w, 0))
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal')
  return new THREE.TubeGeometry(curve, 64, 0.034, 10, true)
}

// Cúpula del botón central, torneada (perfil radio/altura).
export function bossGeometry() {
  const profile = [
    [0, 0.5],
    [0.18, 0.49],
    [0.34, 0.46],
    [0.46, 0.41],
    [0.53, 0.36],
    [0.555, 0.32],
    [0.6, 0.31],
    [0.64, 0.3],
    [0.66, 0.27],
    [0.7, 0.26],
    [0.74, 0.23],
    [0.76, 0.19],
    [0.76, -0.2],
    [0, -0.2],
  ]
    .reverse() // de abajo arriba: así las caras del torno miran hacia fuera
    .map(([r, z]) => new THREE.Vector2(r, z))
  const g = new THREE.LatheGeometry(profile, 96)
  g.rotateX(Math.PI / 2) // el eje del torneado pasa a mirar a cámara (+z)
  g.computeVertexNormals()
  return g
}

import * as THREE from 'three'
import { PLATE_DEPTH, RIM_DEPTH, R_COLLAR, R_IN, R_OUT, R_RIM, crackAt } from './shape.js'

export * from './shape.js'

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

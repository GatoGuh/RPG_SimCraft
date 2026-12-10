// Medidas y trazado de las grietas del medallón, sin three.js: lo usan también las texturas,
// que se generan en un Web Worker.

// Medidas en unidades de mundo.
export const R_OUT = 2.48 // radio exterior del medallón
export const R_IN = 0.8 // radio interior de las piezas (hueco del botón central)
export const R_BOSS = 0.76 // radio del botón central
export const R_RIM = 2.08 // donde empieza el aro de bronce exterior
export const R_COLLAR = 1.0 // donde acaba el collar de bronce interior
export const PLATE_DEPTH = 0.26 // grosor de la placa de hierro
export const RIM_DEPTH = 0.14 // lo que sobresalen el aro y el collar sobre la placa

// Escala del medallón (píxeles por unidad de mundo) según el hueco que tiene en la página. La
// usan la escena 3D y la home (para colocar el fondo sin esperar a que cargue three.js).
export const STAGE_UNITS = 5.6 // unidades que caben en el lado menor del hueco
export const MAX_PX_PER_UNIT = 540 / (R_OUT * 2) // como mucho, 540 px de diámetro
export const medallionScale = (w, h) => Math.min(Math.min(w, h) / STAGE_UNITS, MAX_PX_PER_UNIT)
// Lo mismo en CSS, para usar dentro del hueco (que es un contenedor: 100cqmin = su lado menor).
export const MEDALLION_SCALE_CSS = `min(100cqmin / ${STAGE_UNITS}, ${MAX_PX_PER_UNIT}px)`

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

import * as THREE from 'three'
import { CRACK_ANGLES, R_COLLAR, R_RIM, crackAt, fissuresAt, rng } from './geometry.js'

// Runas (trazos en una caja de 12×12 centrada).
const RUNES = [
  'M0 -6 L0 6 M-4 -2 L4 2',
  'M-3 -6 L3 6 M3 -6 L-3 6',
  'M0 -6 L0 6 M0 -6 L4 0 L0 4',
  'M-3 6 L0 -6 L3 6',
  'M0 -6 L0 6 M0 -6 L4 -3 L0 0',
  'M-3 -6 L-3 6 M-3 -6 L3 0 L-3 6',
  'M0 -6 L0 6 M0 -6 L4 -2 M0 -1 L4 3',
  'M-4 -4 L0 -6 L4 -4 M0 -6 L0 6',
  'M0 -6 L0 6 M0 -3 L-4 -6 M0 -3 L4 -6',
  'M0 -6 L-4 0 L0 6 L4 0 Z',
].map((d) => new Path2D(d))

const MIDS = [90, 210, -30]

function makeCanvas(size) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return [c, c.getContext('2d')]
}

const inZone = (a, list, w) => list.some((z) => Math.abs(((a - z + 540) % 360) - 180) < w)
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)

// Normal map a partir de un mapa de alturas (Sobel). La textura se usa con flipY, así que
// «arriba» en la textura es «arriba» en el canvas.
function heightToNormal(heights, size, strength) {
  const [c, ctx] = makeCanvas(size)
  const img = ctx.createImageData(size, size)
  const h = (x, y) => heights[((y + size) % size) * size + ((x + size) % size)]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx =
        h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1) - h(x - 1, y - 1) - 2 * h(x - 1, y) - h(x - 1, y + 1)
      const dy =
        h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1) - h(x - 1, y - 1) - 2 * h(x, y - 1) - h(x + 1, y - 1)
      let nx = -dx * strength
      let ny = dy * strength
      const inv = 1 / Math.hypot(nx, ny, 1)
      const i = (y * size + x) * 4
      img.data[i] = (nx * inv * 0.5 + 0.5) * 255
      img.data[i + 1] = (ny * inv * 0.5 + 0.5) * 255
      img.data[i + 2] = (inv * 0.5 + 0.5) * 255
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}

function readGray(ctx, size) {
  const d = ctx.getImageData(0, 0, size, size).data
  const out = new Float32Array(size * size)
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4] / 255
  return out
}

// Manchas suaves (óxido, variación de color): se pintan en pequeño y se amplían,
// que difumina igual que un blur pero cuesta mucho menos.
function blobs(size, seed, count, rMin, rMax) {
  const SMALL = 96
  const k = SMALL / size
  const [small, sx] = makeCanvas(SMALL)
  const r = rng(seed)
  sx.fillStyle = '#000'
  sx.fillRect(0, 0, SMALL, SMALL)
  for (let i = 0; i < count; i++) {
    sx.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.35})`
    sx.beginPath()
    sx.arc(r() * SMALL, r() * SMALL, (rMin + r() * (rMax - rMin)) * k, 0, Math.PI * 2)
    sx.fill()
  }
  const [, ctx] = makeCanvas(size)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(small, 0, 0, size, size)
  return readGray(ctx, size)
}

// Baldosa de metal martillado (hoyuelos), repetible.
function hammerTile(seed, size = 256, count = 260) {
  const [c, ctx] = makeCanvas(size)
  const r = rng(seed)
  ctx.fillStyle = 'rgb(128,128,128)'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < count; i++) {
    const x = r() * size
    const y = r() * size
    const rad = 4 + r() * 12
    const a = 0.08 + r() * 0.1
    // Se dibuja también en los bordes opuestos para que la baldosa empalme sin costura.
    for (const [ox, oy] of [[0, 0], [size, 0], [-size, 0], [0, size], [0, -size]]) {
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad)
      g.addColorStop(0, `rgba(0,0,0,${a})`)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(x + ox, y + oy, rad, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  return c
}

/**
 * Texturas de la cara del medallón, en coordenadas de mundo (las UV de la cara de una
 * ExtrudeGeometry son x, y del contorno), así que valen para las tres piezas a la vez:
 * placa de hierro martillado en medio, bronce con pátina en el aro y el collar.
 */
export function makeMedallionTextures() {
  const SIZE = 1024
  const SPAN = 5.2
  const S = SIZE / SPAN
  const C = SIZE / 2
  const P = (x, y) => [C + x * S, C - y * S]
  const r = rng(7)

  // ---- Alturas ----
  const [, hx] = makeCanvas(SIZE)
  hx.fillStyle = 'rgb(128,128,128)'
  hx.fillRect(0, 0, SIZE, SIZE)

  // Martillado: baldosa de hoyuelos repetida por toda la cara.
  hx.fillStyle = hx.createPattern(hammerTile(17), 'repeat')
  hx.fillRect(0, 0, SIZE, SIZE)

  const ring = (ctx, rad, color, width) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.arc(C, C, rad * S, 0, Math.PI * 2)
    ctx.stroke()
  }

  // Aro de bronce: cordón de perlas en el borde, surco y runas grabadas.
  hx.save()
  ring(hx, 2.15, 'rgb(40,40,40)', 4)
  ring(hx, 2.4, 'rgb(60,60,60)', 3)
  for (let a = 0; a < 360; a += 3) {
    const rad = (a * Math.PI) / 180
    const [x, y] = P(Math.cos(rad) * 2.445, Math.sin(rad) * 2.445)
    const g = hx.createRadialGradient(x, y, 0, x, y, 5)
    g.addColorStop(0, 'rgb(235,235,235)')
    g.addColorStop(1, 'rgba(128,128,128,0)')
    hx.fillStyle = g
    hx.beginPath()
    hx.arc(x, y, 5, 0, Math.PI * 2)
    hx.fill()
  }
  for (let a = 0, i = 0; a < 360; a += 7.5) {
    if (inZone(a, CRACK_ANGLES, 8) || inZone(a, MIDS, 13)) continue
    const rad = (a * Math.PI) / 180
    const [x, y] = P(Math.cos(rad) * 2.275, Math.sin(rad) * 2.275)
    hx.save()
    hx.translate(x, y)
    hx.rotate(Math.PI / 2 - rad)
    hx.scale(2.3, 2.3)
    hx.strokeStyle = 'rgb(20,20,20)'
    hx.lineWidth = 1.5
    hx.lineCap = 'round'
    hx.lineJoin = 'round'
    hx.stroke(RUNES[i++ % RUNES.length])
    hx.restore()
  }
  // Remaches a los lados de cada enganche.
  for (const m of MIDS) {
    for (const da of [-9, 9]) {
      const rad = ((m + da) * Math.PI) / 180
      const [x, y] = P(Math.cos(rad) * 2.27, Math.sin(rad) * 2.27)
      const g = hx.createRadialGradient(x - 2, y - 2, 0, x, y, 11)
      g.addColorStop(0, 'rgb(255,255,255)')
      g.addColorStop(0.75, 'rgb(190,190,190)')
      g.addColorStop(1, 'rgb(70,70,70)')
      hx.fillStyle = g
      hx.beginPath()
      hx.arc(x, y, 11, 0, Math.PI * 2)
      hx.fill()
    }
  }
  // Collar interior: muescas radiales.
  for (let a = 0; a < 360; a += 10) {
    if (inZone(a, CRACK_ANGLES, 5)) continue
    const rad = (a * Math.PI) / 180
    hx.strokeStyle = 'rgb(45,45,45)'
    hx.lineWidth = 3
    hx.beginPath()
    hx.moveTo(...P(Math.cos(rad) * 0.86, Math.sin(rad) * 0.86))
    hx.lineTo(...P(Math.cos(rad) * 0.96, Math.sin(rad) * 0.96))
    hx.stroke()
  }
  // Placa: dos líneas grabadas y las fisuras.
  ring(hx, 2.0, 'rgb(70,70,70)', 2)
  ring(hx, 1.1, 'rgb(70,70,70)', 2)
  hx.restore()

  const polyline = (ctx, pts) => {
    ctx.beginPath()
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(...P(x, y)) : ctx.moveTo(...P(x, y))))
    ctx.stroke()
  }
  // Fisura que se afina: cada tramo con su propio grosor (px).
  const fissure = (ctx, pts, widthScale, color) => {
    ctx.strokeStyle = color
    for (let i = 1; i < pts.length; i++) {
      ctx.lineWidth = Math.max(0.6, pts[i][2] * widthScale)
      ctx.beginPath()
      ctx.moveTo(...P(pts[i - 1][0], pts[i - 1][1]))
      ctx.lineTo(...P(pts[i][0], pts[i][1]))
      ctx.stroke()
    }
  }
  const fissures = CRACK_ANGLES.flatMap(fissuresAt)
  hx.lineCap = 'round'
  hx.lineJoin = 'round'
  for (const f of fissures) fissure(hx, f, 1.3, 'rgb(20,20,20)')

  // Grano fino.
  {
    const img = hx.getImageData(0, 0, SIZE, SIZE)
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (r() - 0.5) * 7
      img.data[i] += n
      img.data[i + 1] += n
      img.data[i + 2] += n
    }
    hx.putImageData(img, 0, 0)
  }
  const height = readGray(hx, SIZE)

  // ---- Color, rugosidad y metal ----
  const rust = blobs(SIZE, 101, 160, 14, 60)
  const tone = blobs(SIZE, 202, 260, 24, 95)
  const [aC, ax] = makeCanvas(SIZE)
  const [rmC, rmx] = makeCanvas(SIZE)
  const albedo = ax.createImageData(SIZE, SIZE)
  const rm = rmx.createImageData(SIZE, SIZE)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const k = y * SIZE + x
      const i = k * 4
      const rad = Math.hypot(x - C, y - C) / S
      const h = height[k]
      const cav = clamp01((0.5 - h) * 4) // hundido: grabados, hoyuelos
      const raised = clamp01((h - 0.5) * 3) // en relieve: perlas, remaches
      const v = tone[k] * 0.25
      let R, G, B, rough, metal
      if (rad >= R_RIM - 0.01 || rad <= R_COLLAR + 0.01) {
        // Bronce envejecido: oscuro en los huecos, con pátina verdosa; brillante en lo gastado.
        R = 150 - v * 60
        G = 108 - v * 40
        B = 58 - v * 20
        const wear = 1 + raised * 0.45
        R *= wear
        G *= wear
        B *= wear
        const pat = cav * 0.55 + tone[k] * 0.12
        R = R * (1 - pat) + 48 * pat
        G = G * (1 - pat) + 70 * pat
        B = B * (1 - pat) + 58 * pat
        const dark = 1 - cav * 0.55
        R *= dark
        G *= dark
        B *= dark
        rough = 0.32 + cav * 0.35 + v * 0.3 - raised * 0.12
        metal = 1 - cav * 0.4
      } else {
        // Hierro forjado con algo de óxido.
        const base = 70 - v * 30
        R = base
        G = base * 0.96
        B = base * 0.92
        const ru = clamp01(rust[k] * 1.1 - 0.35) * 0.8
        R = R * (1 - ru) + 96 * ru
        G = G * (1 - ru) + 56 * ru
        B = B * (1 - ru) + 34 * ru
        const dark = 1 - cav * 0.6
        R *= dark
        G *= dark
        B *= dark
        rough = 0.5 + ru * 0.35 + cav * 0.2 + v * 0.2
        metal = 0.85 - ru * 0.6
      }
      albedo.data[i] = R
      albedo.data[i + 1] = G
      albedo.data[i + 2] = B
      albedo.data[i + 3] = 255
      rm.data[i] = 255
      rm.data[i + 1] = clamp01(rough) * 255 // G = rugosidad
      rm.data[i + 2] = clamp01(metal) * 255 // B = metalicidad
      rm.data[i + 3] = 255
    }
  }
  ax.putImageData(albedo, 0, 0)
  rmx.putImageData(rm, 0, 0)

  // ---- Calor (emisivo) ----
  // Los bordes de rotura brillan al rojo y se enfrían hacia dentro de la placa; las fisuras
  // tienen un núcleo fino incandescente. La grieta en sí es un hueco de la geometría.
  const [eC, ex] = makeCanvas(SIZE)
  ex.fillStyle = '#000'
  ex.fillRect(0, 0, SIZE, SIZE)
  ex.lineCap = 'round'
  ex.lineJoin = 'round'
  for (const [w, color] of [
    [34, 'rgba(120,20,0,0.35)'],
    [20, 'rgba(200,50,5,0.45)'],
    [10, 'rgba(255,110,30,0.6)'],
  ]) {
    ex.strokeStyle = color
    ex.lineWidth = w
    for (const a of CRACK_ANGLES) polyline(ex, crackAt(a))
  }
  for (const f of fissures) {
    fissure(ex, f, 2.4, 'rgba(160,35,0,0.5)')
    fissure(ex, f, 0.8, 'rgb(255,150,60)')
  }

  const tex = (c, srgb) => {
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
    t.repeat.set(1 / SPAN, 1 / SPAN)
    t.offset.set(0.5, 0.5)
    t.anisotropy = 8
    return t
  }
  return {
    map: tex(aC, true),
    normalMap: tex(heightToNormal(height, SIZE, 2.2), false),
    roughnessMap: tex(rmC, false),
    emissiveMap: tex(eC, true),
  }
}

// Normal map repetible de metal martillado (laterales, cúpula, enganches).
export function makeHammeredNormal(seed = 3) {
  const SIZE = 256
  const tile = hammerTile(seed, SIZE, 220)
  const t = new THREE.CanvasTexture(heightToNormal(readGray(tile.getContext('2d'), SIZE), SIZE, 1.5))
  t.colorSpace = THREE.NoColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

// Punto de luz difuso para las chispas.
export function makeSparkTexture() {
  const SIZE = 64
  const [c, ctx] = makeCanvas(SIZE)
  const g = ctx.createRadialGradient(SIZE / 2, SIZE / 2, 0, SIZE / 2, SIZE / 2, SIZE / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.6)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, SIZE, SIZE)
  return new THREE.CanvasTexture(c)
}

// Resplandor de la forja detrás del medallón.
export function makeHaloTexture() {
  const SIZE = 256
  const [c, ctx] = makeCanvas(SIZE)
  const g = ctx.createRadialGradient(SIZE / 2, SIZE / 2, 0, SIZE / 2, SIZE / 2, SIZE / 2)
  g.addColorStop(0, 'rgba(255,120,40,0.9)')
  g.addColorStop(0.35, 'rgba(190,70,20,0.4)')
  g.addColorStop(0.7, 'rgba(120,36,10,0.12)')
  g.addColorStop(1, 'rgba(120,36,10,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, SIZE, SIZE)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

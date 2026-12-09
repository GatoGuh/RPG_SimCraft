// Genera el fondo de la web: una forja vista desde arriba, con el crisol de lava en el centro
// (justo debajo del medallón) rodeado por el suelo de losas. Es un SVG estático: se pinta una vez y no cuesta nada después.
//
//   node scripts/generate-forge-bg.mjs
//
// Escribe src/assets/forge-floor.svg. Las medidas están en src/forgeBackground.js: la web
// coloca el centro del crisol bajo el medallón y escala la imagen según el tamaño de este.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { FORGE } from '../src/forgeBackground.js'

const { W, H, CX, CY, R_LAVA } = FORGE
const R_LIP = 352 // borde de hierro del crisol
const R_RIM = 450 // borde exterior de las piedras del brocal
const SEED = 7

let s = SEED
const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
const between = (a, b) => a + rand() * (b - a)
const f = (n) => Math.round(n * 10) / 10

const out = []
const push = (str) => out.push(str)

push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`)
push(`<defs>
  <linearGradient id="bevel" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ffe0c0" stop-opacity="0.13"/>
    <stop offset="0.18" stop-color="#ffe0c0" stop-opacity="0"/>
    <stop offset="0.75" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity="0.5"/>
  </linearGradient>
  <filter id="lava" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
    <feTurbulence type="turbulence" baseFrequency="0.009" numOctaves="4" seed="11" result="t"/>
    <feColorMatrix in="t" type="matrix" values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 1" result="g"/>
    <feComponentTransfer in="g" result="lava">
      <feFuncR type="table" tableValues="1 1 0.95 0.55 0.22 0.1 0.07 0.06"/>
      <feFuncG type="table" tableValues="0.92 0.62 0.3 0.09 0.03 0.02 0.015 0.012"/>
      <feFuncB type="table" tableValues="0.55 0.18 0.04 0.01 0.005 0 0 0"/>
    </feComponentTransfer>
    <feTurbulence type="fractalNoise" baseFrequency="0.004" numOctaves="2" seed="5" result="hot"/>
    <feColorMatrix in="hot" type="matrix" values="0 0 0 0 1  0 0 0 0 0.45  0 0 0 0 0.08  1.6 0 0 0 -0.75" result="hotspots"/>
    <feBlend in="hotspots" in2="lava" mode="screen" result="mix"/>
    <feComposite in="mix" in2="SourceGraphic" operator="in"/>
  </filter>
  <radialGradient id="lavaEdge" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0.82" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#1a0402" stop-opacity="0.85"/>
  </radialGradient>
  <radialGradient id="lavaHeat" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#ffb050" stop-opacity="0.35"/>
    <stop offset="1" stop-color="#ff5010" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="glow" cx="${CX}" cy="${CY}" r="1500" gradientUnits="userSpaceOnUse">
    <stop offset="0.2" stop-color="#ff6a1a" stop-opacity="0.38"/>
    <stop offset="0.38" stop-color="#c2440e" stop-opacity="0.16"/>
    <stop offset="0.65" stop-color="#5a1c08" stop-opacity="0.05"/>
    <stop offset="1" stop-color="#000" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="dome0" cx="0.5" cy="0.5" r="0.62" fx="0.80" fy="0.50">
    <stop offset="0" stop-color="#ffd9b0" stop-opacity="0.1"/>
    <stop offset="0.45" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity="0.45"/>
  </radialGradient>
  <radialGradient id="dome1" cx="0.5" cy="0.5" r="0.62" fx="0.71" fy="0.71">
    <stop offset="0" stop-color="#ffd9b0" stop-opacity="0.1"/>
    <stop offset="0.45" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity="0.45"/>
  </radialGradient>
  <radialGradient id="dome2" cx="0.5" cy="0.5" r="0.62" fx="0.50" fy="0.80">
    <stop offset="0" stop-color="#ffd9b0" stop-opacity="0.1"/>
    <stop offset="0.45" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity="0.45"/>
  </radialGradient>
  <radialGradient id="dome3" cx="0.5" cy="0.5" r="0.62" fx="0.29" fy="0.71">
    <stop offset="0" stop-color="#ffd9b0" stop-opacity="0.1"/>
    <stop offset="0.45" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity="0.45"/>
  </radialGradient>
  <radialGradient id="dome4" cx="0.5" cy="0.5" r="0.62" fx="0.20" fy="0.50">
    <stop offset="0" stop-color="#ffd9b0" stop-opacity="0.1"/>
    <stop offset="0.45" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity="0.45"/>
  </radialGradient>
  <radialGradient id="dome5" cx="0.5" cy="0.5" r="0.62" fx="0.29" fy="0.29">
    <stop offset="0" stop-color="#ffd9b0" stop-opacity="0.1"/>
    <stop offset="0.45" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity="0.45"/>
  </radialGradient>
  <radialGradient id="dome6" cx="0.5" cy="0.5" r="0.62" fx="0.50" fy="0.20">
    <stop offset="0" stop-color="#ffd9b0" stop-opacity="0.1"/>
    <stop offset="0.45" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity="0.45"/>
  </radialGradient>
  <radialGradient id="dome7" cx="0.5" cy="0.5" r="0.62" fx="0.71" fy="0.29">
    <stop offset="0" stop-color="#ffd9b0" stop-opacity="0.1"/>
    <stop offset="0.45" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity="0.45"/>
  </radialGradient>
  <radialGradient id="basinShadow" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0.75" stop-color="#000" stop-opacity="0.85"/>
    <stop offset="1" stop-color="#000" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="dark" cx="${CX}" cy="${CY}" r="1700" gradientUnits="userSpaceOnUse">
    <stop offset="0.3" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity="0.88"/>
  </radialGradient>
</defs>`)

// ---- Suelo de ladrillo ----
// Aparejo a soga (matajunta): hiladas de igual altura y cada una desplazada medio ladrillo.
// Los ladrillos miden casi lo mismo; la variación es pequeña (largo, esquinas gastadas,
// lados algo ondulados, tono de cada pieza), como en un muro de ladrillo hecho a mano.
const r = Math.round
const BH = 84 // alto de hilada
const BL = 270 // largo nominal del ladrillo
const GAP = 13 // junta de mortero

function roughEdge(p, q) {
  const len = Math.hypot(q[0] - p[0], q[1] - p[1])
  const nx = -(q[1] - p[1]) / len
  const ny = (q[0] - p[0]) / len
  const steps = Math.max(2, Math.round(len / 22))
  const pts = []
  for (let k = 1; k < steps; k++) {
    const t = k / steps
    const o = (rand() - 0.5) * 3
    pts.push([p[0] + (q[0] - p[0]) * t + nx * o, p[1] + (q[1] - p[1]) * t + ny * o])
  }
  return pts
}

function slabPath(x0, y0, x1, y1) {
  const j = () => between(-2, 2)
  const c = [
    [x0 + j(), y0 + j()],
    [x1 + j(), y0 + j()],
    [x1 + j(), y1 + j()],
    [x0 + j(), y1 + j()],
  ]
  const toward = (p, q, dist) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
    return [p[0] + ((q[0] - p[0]) / l) * dist, p[1] + ((q[1] - p[1]) / l) * dist]
  }
  let d = ''
  for (let k = 0; k < 4; k++) {
    const p = c[k]
    const prev = c[(k + 3) % 4]
    const next = c[(k + 1) % 4]
    const wear = between(4, 9)
    const a = toward(p, prev, wear)
    const b = toward(p, next, wear)
    d += `${k ? 'L' : 'M'}${f(a[0])} ${f(a[1])}Q${f(p[0])} ${f(p[1])} ${f(b[0])} ${f(b[1])}`
    for (const [ex, ey] of roughEdge(b, toward(next, p, wear))) d += `L${f(ex)} ${f(ey)}`
  }
  return d + 'Z'
}

// Vetas y grietas finas en la cara del ladrillo (como las marcas del molde).
function scratches(x0, y0, x1, y1) {
  let d = ''
  const n = r(between(1, 4))
  for (let i = 0; i < n; i++) {
    let x = between(x0 + 12, x1 - 60)
    let y = between(y0 + 12, y1 - 12)
    d += `M${f(x)} ${f(y)}`
    const segs = r(between(3, 7))
    for (let k = 0; k < segs; k++) {
      x += between(8, 18)
      y = Math.min(y1 - 8, Math.max(y0 + 8, y + between(-3, 3)))
      d += `L${f(x)} ${f(y)}`
    }
  }
  return d
}

push(`<rect width="${W}" height="${H}" fill="#1b1512"/>`) // mortero
const stoneDefs = []
let stoneId = 0
const stonesAt = out.length // las definiciones se insertan aquí al acabar
push('<g>')
let row = 0
for (let y = -BH / 2; y < H; y += BH, row++) {
  let x = (row % 2 ? -BL / 2 : -BL) + between(-6, 6)
  while (x < W) {
    const w = BL + between(-14, 14)
    const hJit = between(-2.5, 2.5)
    const x0 = x + GAP / 2
    const x1 = x + w - GAP / 2
    const y0 = y + GAP / 2 + hJit
    const y1 = y + BH - GAP / 2 + hJit
    const cx = (x0 + x1) / 2
    const cy = (y0 + y1) / 2
    x += w
    const dist = Math.hypot(cx - CX, cy - CY)
    if (dist < R_LIP) continue // tapado por el crisol
    // Tono propio de cada ladrillo; alguno requemado. Más oscuros cerca del crisol.
    const heat = Math.max(0, 1 - (dist - R_RIM) / 420)
    const burnt = rand() < 0.12
    const light = (burnt ? between(9, 11.5) : between(13, 20)) - heat * 4
    const hue = burnt ? between(8, 16) : between(14, 30)
    const sat = between(12, 24)
    const id = `s${stoneId++}`
    stoneDefs.push(`<path id="${id}" d="${slabPath(x0, y0, x1, y1)}"/>`)
    // Relieve iluminado por la lava: la cara que mira al crisol recibe un filo de luz cálida y la
    // opuesta queda en sombra, que cae sobre la junta. Cuanto más cerca, más fuerte la luz.
    const ux = (CX - cx) / dist
    const uy = (CY - cy) / dist
    const glow = Math.max(0, 1 - (dist - R_RIM) / 1300)
    const lit = 2 + glow * 1.6 // grosor del filo de luz
    const oct = (Math.round((Math.atan2(uy, ux) / (Math.PI * 2)) * 8) + 8) % 8
    const P = (k) => `x="${f(ux * k)}" y="${f(uy * k)}"`
    push(
      `<use href="#${id}" fill="#000" opacity=".75" ${P(-6)}/>` +
        `<use href="#${id}" fill="#000" opacity=".5" ${P(-3)}/>` +
        `<use href="#${id}" fill="hsl(${r(hue + 4)} ${r(sat + 20)}% ${f(light + 7 + glow * 11)}%)" ${P(lit)}/>` +
        `<use href="#${id}" fill="hsl(${r(hue)} ${r(sat)}% ${f(light)}%)"/>` +
        `<use href="#${id}" fill="url(#dome${oct})"/>` +
        `<path d="${scratches(x0, y0, x1, y1)}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1.4" stroke-linecap="round"/>`,
    )
  }
}
push('</g>')
out.splice(stonesAt, 0, `<defs>${stoneDefs.join('')}</defs>`)

// ---- Crisol de lava ----
push(`<circle cx="${CX + 18}" cy="${CY + 22}" r="${R_RIM + 60}" fill="url(#basinShadow)"/>`)
// Piedras del brocal
const N = 24
for (let i = 0; i < N; i++) {
  const a0 = (i / N) * Math.PI * 2 + 0.012
  const a1 = ((i + 1) / N) * Math.PI * 2 - 0.012
  const ro = R_RIM - between(0, 14)
  const P = (a, r) => `${f(CX + Math.cos(a) * r)} ${f(CY + Math.sin(a) * r)}`
  const d = `M ${P(a0, R_LIP)} L ${P(a0, ro)} A ${ro} ${ro} 0 0 1 ${P(a1, ro)} L ${P(a1, R_LIP)} A ${R_LIP} ${R_LIP} 0 0 0 ${P(a0, R_LIP)} Z`
  push(`<path d="${d}" fill="hsl(${f(between(16, 26))} 10% ${f(between(10, 14))}%)" stroke="#060404" stroke-width="4"/>`)
  push(`<path d="${d}" fill="url(#bevel)"/>`)
  // Luz cálida desde la lava: cara interior encendida, exterior en sombra.
  push(`<path d="M ${P(a0, R_LIP + 6)} A ${R_LIP + 6} ${R_LIP + 6} 0 0 1 ${P(a1, R_LIP + 6)}" fill="none" stroke="#ff7a2a" stroke-opacity="0.55" stroke-width="10"/>`)
  push(`<path d="M ${P(a0, ro - 4)} A ${ro - 4} ${ro - 4} 0 0 1 ${P(a1, ro - 4)}" fill="none" stroke="#000" stroke-opacity="0.45" stroke-width="8"/>`)
}
// Aro de hierro con remaches
push(`<circle cx="${CX}" cy="${CY}" r="${R_LIP - 6}" fill="none" stroke="#1a1614" stroke-width="22"/>`)
push(`<circle cx="${CX}" cy="${CY}" r="${R_LIP - 14}" fill="none" stroke="#ff8a3a" stroke-opacity="0.5" stroke-width="3"/>`)
for (let i = 0; i < 36; i++) {
  const a = (i / 36) * Math.PI * 2
  push(`<circle cx="${f(CX + Math.cos(a) * (R_LIP - 5))}" cy="${f(CY + Math.sin(a) * (R_LIP - 5))}" r="4.5" fill="#3a3430" stroke="#000" stroke-width="1"/>`)
}
// Lava
push(`<circle cx="${CX}" cy="${CY}" r="${R_LAVA}" fill="#fff" filter="url(#lava)"/>`)
push(`<circle cx="${CX}" cy="${CY}" r="${R_LAVA}" fill="url(#lavaHeat)"/>`)
push(`<circle cx="${CX}" cy="${CY}" r="${R_LAVA}" fill="url(#lavaEdge)"/>`)

// ---- Luz y atmósfera ----
push(`<rect width="${W}" height="${H}" fill="url(#glow)"/>`)
push(`<rect width="${W}" height="${H}" fill="url(#dark)"/>`)
push('</svg>')

const file = fileURLToPath(new URL('../src/assets/forge-floor.svg', import.meta.url))
writeFileSync(file, out.join('\n'))
console.log(`Fondo generado: ${file} (${Math.round(out.join('\n').length / 1024)} KB)`)

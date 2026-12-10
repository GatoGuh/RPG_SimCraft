// Fotografía el medallón 3D (cerrado y abierto) para usarlo como imagen: se ve mientras carga
// el 3D y sustituye al 3D en equipos sin GPU (ver MedallionPoster.jsx).
//
//   npm run build && npx vite preview --port 4188
//   node scripts/capture-medallion-poster.mjs          # URL=… y CHROME_PATH=… opcionales
//
// Necesita un navegador con GPU (con WebGL por software la web ya no carga el 3D). Escribe
// src/assets/medallion-{closed,open}-{s,l}.webp y medallion-poster.json (encuadre y textos).
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { medallionScale } from '../src/components/medallion3d/shape.js'

const URL_ = process.env.URL || 'http://localhost:4188/'
const executablePath =
  process.env.CHROME_PATH ||
  (process.platform === 'win32'
    ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
    : process.platform === 'darwin'
      ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
      : '/usr/bin/google-chrome')

// Encuadre en unidades del medallón (centro = 0, y hacia arriba): herramientas y cadenas.
const BOX = { x0: -10, x1: 10, y0: -7.5, y1: 8 }
const SCALE = 1.5 // píxeles de imagen por píxel de pantalla al tamaño máximo del medallón
// El brillo (bloom) se difumina en proporción a la pantalla: el medallón se fotografía en una
// ventana normal, donde se ve igual que en la web, y cadenas y herramientas en una enorme.
// Las dos tienen el medallón al tamaño máximo (mismos píxeles por unidad) y se funden en un
// anillo alrededor de él.
const NEAR_VIEW = { width: 1440, height: 900 }
const FAR_VIEW = { width: 2600, height: 2600 }
const BLEND = [2.6, 2.95] // radios (unidades) entre los que se pasa de una foto a la otra
const SIZES = { l: 1, s: 0.5 } // versión grande y pequeña (pantallas con menos píxeles)
const QUALITY = 0.82
const asset = (name) => fileURLToPath(new URL(`../src/assets/${name}`, import.meta.url))

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'],
})
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// Abre la home en una ventana, fotografía el lienzo 3D cerrado y abierto (PNG con
// transparencia) y anota dónde quedan los textos.
async function capture(view) {
  const page = await browser.newPage()
  await page.setViewport({ ...view, deviceScaleFactor: SCALE })
  // Sin balanceo, parpadeo ni chispas: una foto quieta.
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await page.goto(URL_, { waitUntil: 'load' })
  await page.waitForSelector('.m3d canvas', { timeout: 20000 })
  // Solo el lienzo 3D: fuera fondo, cabecera, textos y el propio póster.
  await page.addStyleTag({
    content: `html, body, .layout { background: none !important; }
      .layout::before, .site-header, .site-footer, .home__head, .donation, .m3d__overlay, .m3d__overlay *, .poster { visibility: hidden !important; }`,
  })
  await wait(4000)
  const stage = await page.evaluate(() => {
    const r = document.querySelector('.home__stage').getBoundingClientRect()
    return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height }
  })
  const u = medallionScale(stage.w, stage.h)
  // Lo que cabe del encuadre en esta ventana (en la grande, todo).
  const vh = await page.evaluate(() => document.documentElement.clientHeight)
  const x0 = Math.max(BOX.x0, -stage.cx / u)
  const x1 = Math.min(BOX.x1, (view.width - stage.cx) / u)
  const y1 = Math.min(BOX.y1, stage.cy / u)
  const y0 = Math.max(BOX.y0, -(vh - stage.cy) / u)
  const clip = { x: stage.cx + x0 * u, y: stage.cy - y1 * u, width: (x1 - x0) * u, height: (y1 - y0) * u }
  const shot = () => page.screenshot({ clip, omitBackground: true, encoding: 'base64' })

  const closed = await shot()
  await page.evaluate(() => document.querySelector('.m3d-center').click())
  await wait(3000)
  const open = await shot()
  // Dónde pone la escena cada texto abierto, en unidades respecto al centro del medallón.
  const labels = await page.evaluate(() => {
    const wrap = document.querySelector('.m3d').getBoundingClientRect()
    return [...document.querySelectorAll('.m3d .m3d-label')].map((el) => {
      const [, x, y] = el.style.transform.match(/translate\(([-\d.]+)px, ([-\d.]+)px\)/)
      return [el.getAttribute('href'), wrap.left + +x, wrap.top + +y]
    })
  })
  await page.close()
  const round = (n) => Math.round(n * 1000) / 1000
  return {
    u,
    area: { x0, x1, y0, y1 },
    closed,
    open,
    labels: Object.fromEntries(labels.map(([to, x, y]) => [to, [round((x - stage.cx) / u), round((stage.cy - y) / u)]])),
  }
}

const near = await capture(NEAR_VIEW)
if (Math.min(-near.area.x0, near.area.x1, near.area.y1, -near.area.y0) < BLEND[1]) throw new Error(`La foto cercana no cubre el medallón: ${JSON.stringify(near.area)}`)
const far = await capture(FAR_VIEW)
if (Math.abs(near.u - far.u) > 0.01) throw new Error(`El medallón no sale al mismo tamaño: ${near.u} / ${far.u}`)
const u = far.u

// Mezcla (en un canvas del navegador) y codifica en WebP.
const page = await browser.newPage()
async function compose(name) {
  for (const [size, k] of Object.entries(SIZES)) {
    const dataUrl = await page.evaluate(
      async ({ farPng, nearPng, near, box, blend, ppu, k, q }) => {
        const load = async (png) => {
          const img = new Image()
          img.src = `data:image/png;base64,${png}`
          await img.decode()
          return img
        }
        const [farImg, nearImg] = await Promise.all([load(farPng), load(nearPng)])
        const W = farImg.width
        const H = farImg.height
        // Centro del medallón en la foto grande, y la foto cercana colocada encima.
        const cx = -box.x0 * ppu
        const cy = box.y1 * ppu
        const nx = cx + near.x0 * ppu
        const ny = cy - near.y1 * ppu
        const layer = () => {
          const c = new OffscreenCanvas(W, H)
          return [c, c.getContext('2d')]
        }
        const mask = (ctx, inside) => {
          const g = ctx.createRadialGradient(cx, cy, blend[0] * ppu, cx, cy, blend[1] * ppu)
          g.addColorStop(0, `rgba(0,0,0,${inside ? 1 : 0})`)
          g.addColorStop(1, `rgba(0,0,0,${inside ? 0 : 1})`)
          ctx.globalCompositeOperation = 'destination-in'
          ctx.fillStyle = g
          ctx.fillRect(0, 0, W, H)
        }
        // Grande × (1 − m) + cercana × m, sumadas: así se reemplaza una por otra sin que la
        // transparencia de una deje ver la otra.
        const [a, ax] = layer()
        ax.drawImage(farImg, 0, 0)
        mask(ax, false)
        const [b, bx] = layer()
        bx.drawImage(nearImg, nx, ny, nearImg.width, nearImg.height)
        mask(bx, true)
        const out = document.createElement('canvas')
        out.width = Math.round(W * k)
        out.height = Math.round(H * k)
        const ox = out.getContext('2d')
        ox.imageSmoothingQuality = 'high'
        ox.drawImage(a, 0, 0, out.width, out.height)
        ox.globalCompositeOperation = 'lighter'
        ox.drawImage(b, 0, 0, out.width, out.height)
        return out.toDataURL('image/webp', q)
      },
      {
        farPng: far[name],
        nearPng: near[name],
        near: near.area,
        box: BOX,
        blend: BLEND,
        ppu: u * SCALE,
        k,
        q: QUALITY,
      },
    )
    const buf = Buffer.from(dataUrl.split(',')[1], 'base64')
    writeFileSync(asset(`medallion-${name}-${size}.webp`), buf)
    console.log(`medallion-${name}-${size}.webp  ${(buf.length / 1024).toFixed(0)} KB`)
  }
}
await compose('closed')
await compose('open')

const meta = {
  box: BOX,
  labels: near.labels,
  // píxeles de imagen por unidad de cada versión, para elegir cuál usar
  pxPerUnit: Object.fromEntries(Object.entries(SIZES).map(([s, k]) => [s, Math.round(u * SCALE * k * 1000) / 1000])),
}
writeFileSync(asset('medallion-poster.json'), JSON.stringify(meta, null, 2) + '\n')
console.log('Ahora: node scripts/crop-medallion-mobile.mjs (versión recortada para móvil)')
console.log(meta)
await browser.close()

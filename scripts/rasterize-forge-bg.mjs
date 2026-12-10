// Pasa el fondo de la forja (src/assets/forge-floor.svg) a WebP en dos tamaños.
//
//   node scripts/generate-forge-bg.mjs     # si se ha cambiado el dibujo
//   node scripts/rasterize-forge-bg.mjs    # CHROME_PATH=… si Chrome/Edge no está en la ruta de siempre
//
// El SVG tiene miles de losas, degradados y un filtro de turbulencia para la lava: el navegador
// tardaba casi un segundo en pintarlo al cargar (más en móvil). Como imagen ya pintada cuesta
// poco, y pesa menos. La home elige el tamaño según lo grande que se vea el fondo (Home.jsx).
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const SIZES = [1800, 3600]
const QUALITY = 0.8
const asset = (name) => fileURLToPath(new URL(`../src/assets/${name}`, import.meta.url))

const executablePath =
  process.env.CHROME_PATH ||
  (process.platform === 'win32'
    ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
    : process.platform === 'darwin'
      ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
      : '/usr/bin/google-chrome')

const svg = readFileSync(asset('forge-floor.svg')).toString('base64')
const browser = await puppeteer.launch({ executablePath, headless: true })
const page = await browser.newPage()
for (const size of SIZES) {
  // El navegador dibuja el SVG en un canvas y lo codifica en WebP.
  const dataUrl = await page.evaluate(
    async (svg, size, quality) => {
      const img = new Image()
      img.src = `data:image/svg+xml;base64,${svg}`
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      canvas.getContext('2d').drawImage(img, 0, 0, size, size)
      return canvas.toDataURL('image/webp', quality)
    },
    svg,
    size,
    QUALITY,
  )
  const out = Buffer.from(dataUrl.split(',')[1], 'base64')
  writeFileSync(asset(`forge-floor-${size}.webp`), out)
  console.log(`forge-floor-${size}.webp  ${(out.length / 1024).toFixed(0)} KB`)
}
await browser.close()

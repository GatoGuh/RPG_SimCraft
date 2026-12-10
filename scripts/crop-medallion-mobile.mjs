// Recorta la foto del medallón para pantallas estrechas: en un móvil solo se ve la parte central
// (las herramientas quedan fuera), así que no hace falta descargar el resto. Parte de las fotos
// grandes de capture-medallion-poster.mjs; ejecutarlo después de él.
//
//   node scripts/crop-medallion-mobile.mjs
//
// Escribe src/assets/medallion-{closed,open}-m{s,l}.webp y añade `mobileBox` a medallion-poster.json.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

// Encuadre para móvil, en unidades del medallón: de sobra para un móvil en vertical u horizontal.
const MOBILE_BOX = { x0: -6, x1: 6, y0: -4.5, y1: 7 }
const QUALITY = 80

const asset = (name) => fileURLToPath(new URL(`../src/assets/${name}`, import.meta.url))
const meta = JSON.parse(readFileSync(asset('medallion-poster.json'), 'utf8'))
const { box } = meta

for (const name of ['closed', 'open']) {
  const src = sharp(asset(`medallion-${name}-l.webp`))
  const { width } = await src.metadata()
  const ppu = width / (box.x1 - box.x0) // píxeles por unidad de la foto grande
  const region = {
    left: Math.round((MOBILE_BOX.x0 - box.x0) * ppu),
    top: Math.round((box.y1 - MOBILE_BOX.y1) * ppu),
    width: Math.round((MOBILE_BOX.x1 - MOBILE_BOX.x0) * ppu),
    height: Math.round((MOBILE_BOX.y1 - MOBILE_BOX.y0) * ppu),
  }
  const crop = await src.extract(region).toBuffer()
  for (const [size, k] of [['ml', 1], ['ms', 0.5]]) {
    const out = await sharp(crop)
      .resize(Math.round(region.width * k))
      .webp({ quality: QUALITY, alphaQuality: 90, effort: 6 })
      .toBuffer()
    writeFileSync(asset(`medallion-${name}-${size}.webp`), out)
    console.log(`medallion-${name}-${size}.webp  ${(out.length / 1024).toFixed(0)} KB`)
  }
}
meta.mobileBox = MOBILE_BOX
writeFileSync(asset('medallion-poster.json'), JSON.stringify(meta, null, 2) + '\n')

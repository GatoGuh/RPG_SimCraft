// Web Worker: dibuja las texturas de la cara del medallón fuera del hilo principal y las
// devuelve como ImageBitmap (se transfieren sin copiar).
import { drawMedallionFace } from './faceCanvas.js'

// three no puede girar un ImageBitmap al subirlo (flipY), así que se gira aquí.
function flipped(src) {
  const out = new OffscreenCanvas(src.width, src.height)
  const ctx = out.getContext('2d')
  ctx.translate(0, src.height)
  ctx.scale(1, -1)
  ctx.drawImage(src, 0, 0)
  return out.transferToImageBitmap()
}

self.onmessage = () => {
  try {
    const canvases = drawMedallionFace()
    const bitmaps = Object.fromEntries(Object.entries(canvases).map(([k, c]) => [k, flipped(c)]))
    self.postMessage(bitmaps, Object.values(bitmaps))
  } catch {
    self.postMessage(null) // el hilo principal lo dibuja por su cuenta
  }
}

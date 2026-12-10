import * as THREE from 'three'
import { FACE_SPAN, drawMedallionFace, hammerTile, heightToNormal, makeCanvas, readGray } from './faceCanvas.js'

const FACE_KEYS = ['map', 'normalMap', 'roughnessMap', 'emissiveMap']
const SRGB = { map: true, emissiveMap: true }

// Texturas de la cara del medallón, en coordenadas de mundo (las UV de la cara de una
// ExtrudeGeometry son x, y del contorno), así que valen para las tres piezas a la vez.
function faceTexture(key, image, flipY) {
  const t = flipY ? new THREE.CanvasTexture(image) : new THREE.Texture(image)
  t.flipY = flipY
  t.needsUpdate = true
  t.colorSpace = SRGB[key] ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.repeat.set(1 / FACE_SPAN, 1 / FACE_SPAN)
  t.offset.set(0.5, 0.5)
  t.anisotropy = 8
  return t
}

function drawOnMainThread() {
  const canvases = drawMedallionFace()
  return Object.fromEntries(FACE_KEYS.map((k) => [k, faceTexture(k, canvases[k], true)]))
}

/**
 * Genera las texturas de la cara en un Web Worker: son ~1 s de cálculo píxel a píxel que, en el
 * hilo principal, congelaban la página al cargar. Si el navegador no tiene OffscreenCanvas o el
 * worker falla, se dibujan aquí como antes.
 */
let facePromise = null
export function loadMedallionTextures() {
  return (facePromise ??= new Promise((resolve) => {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') {
      resolve(drawOnMainThread())
      return
    }
    const worker = new Worker(new URL('./faceWorker.js', import.meta.url), { type: 'module' })
    const fallback = () => {
      worker.terminate()
      resolve(drawOnMainThread())
    }
    worker.onerror = fallback
    worker.onmessage = ({ data }) => {
      worker.terminate()
      if (!data) return fallback()
      // El worker ya da las imágenes giradas en vertical (ImageBitmap no admite flipY).
      resolve(Object.fromEntries(FACE_KEYS.map((k) => [k, faceTexture(k, data[k], false)])))
    }
    worker.postMessage(null)
  }))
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

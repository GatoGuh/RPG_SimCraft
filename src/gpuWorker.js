// Web Worker: comprueba si hay WebGL por hardware sin bloquear la página (ver gpuCheck.js).
import { checkHardwareWebGL } from './gpuDetect.js'

const canvas = new OffscreenCanvas(1, 1)
const supported = typeof canvas.getContext === 'function' && 'WebGLRenderingContext' in self
self.postMessage(supported ? checkHardwareWebGL(canvas) : null)

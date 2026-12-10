// ¿Hay WebGL con aceleración por hardware? El 3D solo compensa con GPU: sin ella el navegador
// cae a un WebGL por software (SwiftShader, llvmpipe…) que tarda segundos en cada fotograma.
//
// Crear (y destruir) un contexto WebGL de prueba ya cuesta: con WebGL por software, más de un
// segundo de bloqueo. Por eso se comprueba en un Web Worker con OffscreenCanvas y la página no
// lo nota; si el navegador no lo permite, se hace aquí.

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software/i

// `failIfMajorPerformanceCaveat` hace que, sin GPU, el contexto ni siquiera se cree.
export function checkHardwareWebGL(canvas) {
  try {
    const opts = { failIfMajorPerformanceCaveat: true }
    const gl = canvas.getContext('webgl2', opts) || canvas.getContext('webgl', opts)
    if (!gl) return false
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
    return !SOFTWARE.test(renderer)
  } catch {
    return false
  }
}

let result = null
export function hasHardwareWebGL() {
  return (result ??= new Promise((resolve) => {
    const onMainThread = () => resolve(checkHardwareWebGL(document.createElement('canvas')))
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return onMainThread()
    let worker
    try {
      worker = new Worker(new URL('./gpuWorker.js', import.meta.url), { type: 'module' })
    } catch {
      return onMainThread()
    }
    worker.onmessage = ({ data }) => {
      worker.terminate()
      // null: el worker no tiene WebGL en OffscreenCanvas (Safari antiguo): se mira aquí.
      if (data === null) onMainThread()
      else resolve(data)
    }
    worker.onerror = () => {
      worker.terminate()
      onMainThread()
    }
  }))
}

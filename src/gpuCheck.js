// ¿Hay WebGL con aceleración por hardware? El 3D solo compensa con GPU: sin ella el navegador
// cae a un WebGL por software (SwiftShader, llvmpipe…) que tarda segundos en cada fotograma.
//
// Crear (y destruir) un contexto WebGL de prueba ya cuesta: con WebGL por software, más de un
// segundo de bloqueo. Por eso se comprueba en un Web Worker con OffscreenCanvas y la página no
// lo nota; si el navegador no lo permite, se hace aquí.

// El worker va dentro del propio JS (?worker&inline): una petición menos al cargar la página.
import GpuWorker from './gpuWorker.js?worker&inline'
import { checkHardwareWebGL } from './gpuDetect.js'

let result = null
export function hasHardwareWebGL() {
  return (result ??= new Promise((resolve) => {
    const onMainThread = () => resolve(checkHardwareWebGL(document.createElement('canvas')))
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return onMainThread()
    let worker
    try {
      worker = new GpuWorker()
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

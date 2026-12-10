// Detección de WebGL por hardware sobre un canvas. La usan el worker (gpuWorker.js) y, si el
// navegador no puede usar el worker, gpuCheck.js en el hilo principal.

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

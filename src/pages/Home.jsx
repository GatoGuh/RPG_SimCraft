import { Suspense, lazy, useLayoutEffect, useRef, useState } from 'react'
import DonationPanel from '../components/DonationPanel.jsx'
import ErrorBoundary from '../components/ErrorBoundary.jsx'
import ForgeSign from '../components/ForgeSign.jsx'
import Medallion from '../components/Medallion.jsx'
import { FORGE, LAVA_TO_MEDALLION } from '../forgeBackground.js'
import './Home.css'

// Three.js pesa bastante: se carga aparte, solo en la home.
const Medallion3D = lazy(() => import('../components/medallion3d/Medallion3D.jsx'))

const R_MEDALLION = 2.48 // radio del medallón en unidades de la escena 3D

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}
const WEBGL = typeof document !== 'undefined' && hasWebGL()

/**
 * Coloca el fondo de la forja para que el crisol de lava quede justo debajo del medallón
 * y crezca o encoja con él. Escribe variables CSS en <html> que usa el fondo del layout.
 */
function useForgeUnderMedallion(stageRef, unit) {
  useLayoutEffect(() => {
    if (!unit) return
    const root = document.documentElement
    const place = () => {
      const r = stageRef.current.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      const vw = window.innerWidth
      const vh = window.innerHeight
      // Escala: la lava mide LAVA_TO_MEDALLION veces el medallón. Si con eso la imagen no llegara
      // a algún borde de la ventana estando centrada en el medallón, se agranda lo justo; así el
      // crisol nunca se separa del medallón (antes se recolocaba la imagen y en móvil se movía).
      const k = Math.max(
        (R_MEDALLION * unit * LAVA_TO_MEDALLION) / FORGE.R_LAVA,
        cx / FORGE.CX,
        (vw - cx) / (FORGE.W - FORGE.CX),
        cy / FORGE.CY,
        (vh - cy) / (FORGE.H - FORGE.CY),
      )
      const w = FORGE.W * k
      const h = FORGE.H * k
      const x = Math.min(0, Math.max(vw - w, cx - FORGE.CX * k))
      const y = Math.min(0, Math.max(vh - h, cy - FORGE.CY * k))
      root.style.setProperty('--forge-size', `${w}px ${h}px`)
      root.style.setProperty('--forge-pos', `${x}px ${y}px`)
      root.style.setProperty('--forge-cx', `${cx}px`)
      root.style.setProperty('--forge-cy', `${cy}px`)
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(stageRef.current)
    window.addEventListener('resize', place)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', place)
      for (const v of ['--forge-size', '--forge-pos', '--forge-cx', '--forge-cy']) root.style.removeProperty(v)
    }
  }, [stageRef, unit])
}

// Las secciones aún no existen: pulsar una parte del medallón no lleva a ningún sitio.
const stayHere = () => {}

// P01 · Inicio
export default function Home({ donationOpen, setDonationOpen, donateRequest }) {
  const stageRef = useRef(null)
  const [unit, setUnit] = useState(0) // píxeles por unidad del medallón 3D
  // Si el 3D no está disponible o falla al cargar, se usa el medallón 2D.
  const [use3D, setUse3D] = useState(WEBGL)

  useForgeUnderMedallion(stageRef, unit)

  return (
    <main className="home">
      {use3D && (
        <ErrorBoundary
          onError={() => {
            setUse3D(false)
            setUnit(0)
          }}
        >
          <Suspense fallback={null}>
            <Medallion3D stageRef={stageRef} onNavigate={stayHere} onUnit={setUnit} />
          </Suspense>
        </ErrorBoundary>
      )}

      <DonationPanel
        open={donationOpen}
        onToggle={() => setDonationOpen((o) => !o)}
        focusRequest={donateRequest}
      />

      <header className="home__head">
        <h1 className="home__title">
          <ForgeSign />
        </h1>
        <p className="home__tagline">
          Simula la fabricación de objetos sin gastar recursos y comparte la receta paso a paso.
        </p>
      </header>

      {/* Hueco que ocupa el alto sobrante: el medallón 3D se coloca encima.
          Sin WebGL, o si el 3D falla, se muestra el medallón 2D del mockup. */}
      <div ref={stageRef} className="home__stage">
        {!use3D && <Medallion />}
      </div>
    </main>
  )
}

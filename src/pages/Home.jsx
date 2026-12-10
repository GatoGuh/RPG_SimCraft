import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import DonationPanel from '../components/DonationPanel.jsx'
import ErrorBoundary from '../components/ErrorBoundary.jsx'
import ForgeSign from '../components/ForgeSign.jsx'
import MedallionPoster from '../components/MedallionPoster.jsx'
import { R_OUT, medallionScale } from '../components/medallion3d/shape.js'
import { FORGE, LAVA_TO_MEDALLION } from '../forgeBackground.js'
import { hasHardwareWebGL } from '../gpuCheck.js'
import floorSmall from '../assets/forge-floor-1800.webp'
import floorLarge from '../assets/forge-floor-3600.webp'
import './Home.css'

// Three.js pesa bastante: se carga aparte, solo en la home.
const Medallion3D = lazy(() => import('../components/medallion3d/Medallion3D.jsx'))

// La comprobación de GPU empieza en cuanto carga el módulo, antes de pintar la home.
if (typeof window !== 'undefined') hasHardwareWebGL()

/**
 * Coloca el fondo de la forja para que el crisol de lava quede justo debajo del medallón
 * y crezca o encoja con él. Escribe variables CSS en <html> que usa el fondo del layout.
 */
function useForgeUnderMedallion(stageRef) {
  useLayoutEffect(() => {
    const root = document.documentElement
    const dpr = window.devicePixelRatio || 1
    // La imagen grande solo si la pequeña se vería borrosa (en píxeles reales de pantalla). Se
    // empieza siempre con la pequeña: la grande se descarga y decodifica cuando la página ya ha
    // cargado y el navegador está libre (decodificarla cuesta mucho en móvil y retrasaba el
    // primer pintado), y entonces se cambia. Una vez puesta no se vuelve a la pequeña.
    let large = false
    let upgrading = false
    let cancelled = false
    const upgrade = () => {
      const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 200))
      const go = () =>
        idle(() => {
          const img = new Image()
          img.src = floorLarge
          img.decode().then(() => {
            if (cancelled) return
            large = true
            root.style.setProperty('--forge-img', `url(${floorLarge})`)
          }, () => {})
        }, { timeout: 4000 })
      if (document.readyState === 'complete') go()
      else window.addEventListener('load', go, { once: true })
    }
    const setImage = (drawnPx) => {
      if (!large && !upgrading && drawnPx * dpr > 1800 * 1.25) {
        upgrading = true
        upgrade()
      }
      root.style.setProperty('--forge-img', `url(${large ? floorLarge : floorSmall})`)
    }
    // El fondo es de la página entera (.layout) y se desplaza con ella: todo se mide respecto
    // a esa caja, no a la ventana.
    const page = stageRef.current.closest('.layout')
    const place = () => {
      const r = stageRef.current.getBoundingClientRect()
      const box = page.getBoundingClientRect()
      const cx = r.left - box.left + r.width / 2
      const cy = r.top - box.top + r.height / 2
      const vw = box.width
      const vh = box.height
      // Misma escala que usará el medallón 3D: se calcula aquí para no esperar a que cargue.
      const unit = medallionScale(r.width, r.height)
      // Escala: la lava mide LAVA_TO_MEDALLION veces el medallón. Si con eso la imagen no llegara
      // a algún borde de la página estando centrada en el medallón, se agranda lo justo; así el
      // crisol nunca se separa del medallón (antes se recolocaba la imagen y en móvil se movía).
      const k = Math.max(
        (R_OUT * unit * LAVA_TO_MEDALLION) / FORGE.R_LAVA,
        cx / FORGE.CX,
        (vw - cx) / (FORGE.W - FORGE.CX),
        cy / FORGE.CY,
        (vh - cy) / (FORGE.H - FORGE.CY),
      )
      const w = FORGE.W * k
      const h = FORGE.H * k
      const x = Math.min(0, Math.max(vw - w, cx - FORGE.CX * k))
      const y = Math.min(0, Math.max(vh - h, cy - FORGE.CY * k))
      setImage(w)
      root.style.setProperty('--forge-size', `${w}px ${h}px`)
      root.style.setProperty('--forge-pos', `${x}px ${y}px`)
      root.style.setProperty('--forge-cx', `${cx}px`)
      root.style.setProperty('--forge-cy', `${cy}px`)
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(stageRef.current)
    ro.observe(page)
    window.addEventListener('resize', place)
    return () => {
      cancelled = true
      ro.disconnect()
      window.removeEventListener('resize', place)
      for (const v of ['--forge-img', '--forge-size', '--forge-pos', '--forge-cx', '--forge-cy']) root.style.removeProperty(v)
    }
  }, [stageRef])
}

// Las secciones aún no existen: pulsar una parte del medallón no lleva a ningún sitio.
const stayHere = () => {}

// P01 · Inicio
export default function Home({ donationOpen, setDonationOpen, donateRequest }) {
  const stageRef = useRef(null)
  // Medallón 3D si hay GPU; si no, o si falla al cargar, el 2D. null mientras se comprueba
  // (unos milisegundos, en un worker).
  const [use3D, setUse3D] = useState(null)
  useEffect(() => {
    let alive = true
    hasHardwareWebGL().then((ok) => alive && setUse3D((v) => v ?? ok))
    return () => {
      alive = false
    }
  }, [])

  // Abierto o cerrado: lo comparten la foto del medallón y el 3D.
  const [open, setOpen] = useState(false)
  // 'loading' → 'ready' (el 3D ya se ve: la foto se desvanece) → 'gone' (foto quitada).
  const [poster, setPoster] = useState('loading')
  const on3DReady = useCallback(() => setPoster((p) => (p === 'loading' ? 'ready' : p)), [])
  useEffect(() => {
    if (poster !== 'ready') return
    const t = setTimeout(() => setPoster('gone'), 600)
    return () => clearTimeout(t)
  }, [poster])

  useForgeUnderMedallion(stageRef)

  return (
    <main className="home">
      {use3D && (
        <ErrorBoundary
          onError={() => {
            setUse3D(false)
            setPoster('loading') // vuelve la foto
          }}
        >
          <Suspense fallback={null}>
            <Medallion3D stageRef={stageRef} onNavigate={stayHere} open={open} setOpen={setOpen} onReady={on3DReady} />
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
        {/* Propuesta de valor en tres claves: qué es, qué da y cuánto cuesta */}
        <ul className="home__perks">
          <li>Simulador de crafteo para RPG</li>
          <li>Recetas paso a paso</li>
          <li>Gratis y sin publicidad</li>
        </ul>
      </header>

      {/* Descripción de la web para lectores de pantalla y agentes (no se ve: el medallón ya lo
          cuenta con imágenes). Va en el HTML prerenderizado, sin esperar al JS. */}
      <section className="sr-only" aria-labelledby="home-about">
        <h2 id="home-about">Qué es RPG SimCraft</h2>
        <p>
          RPG SimCraft es un simulador de crafteo para videojuegos RPG: un simulador de fabricación de
          objetos que permite probar recetas de crafteo sin gastar los recursos del juego y compartir
          cada receta paso a paso con otros jugadores.
        </p>
        <p>
          Es una herramienta gratuita y no oficial, creada como proyecto académico. Los juegos y sus
          marcas pertenecen a sus respectivos autores.
        </p>
        <h2>Secciones</h2>
        <ul>
          <li>Seleccionar juego: elegir un juego para simular su sistema de fabricación y buscar recetas.</li>
          <li>Editor de simuladores: implementar el sistema de crafteo de un juego nuevo.</li>
          <li>Petición de adición: pedir que se añada un juego que todavía no está.</li>
        </ul>
        <p>Estas secciones están en desarrollo; por ahora solo está disponible la página de inicio.</p>
      </section>

      {/* Hueco que ocupa el alto sobrante: el medallón 3D se coloca encima. Dentro va la foto
          del medallón: mientras carga el 3D, o en su lugar si no hay GPU. */}
      <div ref={stageRef} className="home__stage">
        {poster !== 'gone' && (
          <MedallionPoster
            open={open}
            setOpen={setOpen}
            leaving={poster === 'ready'}
            keepOpenImage={use3D === false}
          />
        )}
      </div>
    </main>
  )
}

import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { SECTIONS, medallionScale } from './medallion3d/shape.js'
import useStageLayout from './useStageLayout.js'
import meta from '../assets/medallion-poster.json'
import closedS from '../assets/medallion-closed-s.webp'
import closedL from '../assets/medallion-closed-l.webp'
import openS from '../assets/medallion-open-s.webp'
import openL from '../assets/medallion-open-l.webp'
import './medallion3d/Medallion3D.css'
import './MedallionPoster.css'

// Pantallas que reciben la foto grande. Igual que en el <link rel="preload"> de index.html.
const LARGE_MEDIA = '(max-width: 960px) and (min-resolution: 2.5dppx), (min-width: 961px) and (min-resolution: 1.5dppx)'

/**
 * El medallón 3D en foto (scripts/capture-medallion-poster.mjs), cerrado y abierto. Se ve
 * mientras carga el 3D y se funde con él cuando está listo (`leaving`); en equipos sin GPU se
 * queda: «Iniciar» cambia a la foto abierta y aparecen los mismos textos que en el 3D.
 */
export default function MedallionPoster({ stageRef, open, setOpen, leaving, keepOpenImage }) {
  const wrapRef = useRef(null)
  const layout = useStageLayout(wrapRef, stageRef)
  // La foto abierta solo se descarga si hace falta: sin GPU, o si se abre antes de que cargue el 3D.
  // Una vez pedida no se quita.
  const [wantOpen, setWantOpen] = useState(false)
  if ((open || keepOpenImage) && !wantOpen) setWantOpen(true)

  // Escape vuelve a cerrar el medallón (como en el 3D).
  useEffect(() => {
    if (!open || leaving) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, leaving, setOpen])

  const u = layout ? medallionScale(layout.w, layout.h) : 0
  // La versión pequeña de la foto (pesa y tarda en decodificarse bastante menos: es lo primero
  // grande que se pinta), salvo en pantallas muy densas. Se decide en el momento de cargar,
  // con los mismos media que la precarga de index.html.
  const [large] = useState(() => window.matchMedia(LARGE_MEDIA).matches)
  const { x0, x1, y0, y1 } = meta.box
  const frame = layout && {
    left: layout.cx + x0 * u,
    top: layout.cy - y1 * u,
    width: (x1 - x0) * u,
    height: (y1 - y0) * u,
  }
  const at = ([x, y]) => ({ transform: `translate(${layout.cx + x * u}px, ${layout.cy - y * u}px) translate(-50%, -50%)` })

  return (
    <div
      ref={wrapRef}
      className={`m3d poster${leaving ? ' is-leaving' : ''}${open ? ' is-open' : ''}`}
      style={{ '--u': `${u}px` }}
      aria-hidden={leaving || undefined}
    >
      {frame && (
        <>
          <img className="poster__img" src={large ? closedL : closedS} alt="" style={frame} fetchPriority="high" />
          {wantOpen && (
            <img className="poster__img poster__img--open" src={large ? openL : openS} alt="" style={frame} />
          )}
          <div className="m3d__overlay">
            {SECTIONS.map((s) => (
              <Link
                key={s.to}
                to={s.to}
                className={`m3d-label${open ? ' is-open' : ''}`}
                tabIndex={open ? 0 : -1}
                aria-hidden={!open}
                onClick={(e) => e.preventDefault()}
                style={at(meta.labels[s.to])}
              >
                <span className="m3d-label__title">{s.title}</span>
                <span className="m3d-label__sub">{s.subtitle}</span>
              </Link>
            ))}
            <button
              type="button"
              className={`m3d-center${open ? ' is-open' : ''}`}
              aria-expanded={open}
              aria-label={open ? 'Cerrar el medallón' : undefined}
              onClick={() => setOpen((o) => !o)}
              style={at([0, 0])}
            >
              <span className="m3d-center__start">Iniciar</span>
              <span className="m3d-center__logo" aria-hidden="true">
                SC
              </span>
            </button>
          </div>
        </>
      )}
    </div>
  )
}

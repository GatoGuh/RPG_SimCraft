import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MEDALLION_SCALE_CSS, SECTIONS } from './medallion3d/shape.js'
import meta from '../assets/medallion-poster.json'
import closedS from '../assets/medallion-closed-s.webp'
import closedL from '../assets/medallion-closed-l.webp'
import openS from '../assets/medallion-open-s.webp'
import openL from '../assets/medallion-open-l.webp'
import './medallion3d/Medallion3D.css'
import './MedallionPoster.css'

// Pantallas que reciben la foto grande. Igual que en el <link rel="preload"> de index.html.
const LARGE_MEDIA = '(max-width: 960px) and (min-resolution: 2.5dppx), (min-width: 961px) and (min-resolution: 1.5dppx)'

// Posición respecto al centro del hueco, en unidades del medallón (y hacia arriba).
const at = (x, y) => ({ left: `calc(50% + ${x} * var(--u))`, top: `calc(50% - ${y} * var(--u))` })
const { x0, x1, y0, y1 } = meta.box
const FRAME = { ...at(x0, y1), width: `calc(${x1 - x0} * var(--u))`, height: `calc(${y1 - y0} * var(--u))` }

// <picture>: el navegador elige la versión sin JavaScript, con los mismos media que la precarga.
function Photo({ small, large, className }) {
  return (
    <picture>
      <source media={LARGE_MEDIA} srcSet={large} />
      <img className={className} src={small} alt="" style={FRAME} decoding="async" />
    </picture>
  )
}

/**
 * El medallón 3D en foto (scripts/capture-medallion-poster.mjs), cerrado y abierto. Va dentro
 * del hueco del medallón y se coloca solo con CSS, así que viene ya en el HTML prerenderizado
 * y es lo primero que se ve. Se funde con el 3D cuando este está listo (`leaving`); en equipos
 * sin GPU se queda: «Iniciar» cambia a la foto abierta y aparecen los mismos textos que en el 3D.
 */
export default function MedallionPoster({ open, setOpen, leaving, keepOpenImage }) {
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

  return (
    <div
      className={`poster${leaving ? ' is-leaving' : ''}${open ? ' is-open' : ''}`}
      style={{ '--u': MEDALLION_SCALE_CSS }}
      aria-hidden={leaving || undefined}
    >
      <Photo className="poster__img" small={closedS} large={closedL} />
      {wantOpen && <Photo className="poster__img poster__img--open" small={openS} large={openL} />}
      <div className="poster__overlay">
        {SECTIONS.map((s) => (
          <Link
            key={s.to}
            to={s.to}
            className={`m3d-label${open ? ' is-open' : ''}`}
            tabIndex={open ? 0 : -1}
            aria-hidden={!open}
            onClick={(e) => e.preventDefault()}
            style={at(...meta.labels[s.to])}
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
          style={at(0, 0)}
        >
          <span className="m3d-center__start">Iniciar</span>
          <span className="m3d-center__logo" aria-hidden="true">
            SC
          </span>
        </button>
      </div>
    </div>
  )
}

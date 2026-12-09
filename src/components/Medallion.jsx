import { Link } from 'react-router-dom'
import medallionSvg from '../assets/medallion.svg?raw'
import './Medallion.css'

// Las tres secciones del medallón y su posición sobre el dibujo (en % del lienzo 520×660).
const SECTIONS = [
  { to: '/juegos', title: 'Seleccionar juego', subtitle: 'Simular y buscar recetas', left: 35.2, top: 25.8, big: true },
  { to: '/editor', title: 'Editor de simuladores', subtitle: 'Implementa un juego', left: 6, top: 67.1 },
  { to: '/peticion', title: <>Petición de<br />adición</>, subtitle: 'Pide un juego nuevo', left: 63.1, top: 67.7 },
]

export default function Medallion() {
  return (
    <nav aria-label="Secciones" className="medallion">
      {/* SVG decorativo copiado del mockup; se inserta en línea para que carguen sus filtros y fuentes */}
      <div className="medallion__art" dangerouslySetInnerHTML={{ __html: medallionSvg }} />

      {SECTIONS.map((s) => (
        <Link
          key={s.to}
          to={s.to}
          className={`medallion__link${s.big ? ' medallion__link--big' : ''}`}
          onClick={(e) => e.preventDefault()}
          style={{ left: `${s.left}%`, top: `${s.top}%` }}
        >
          <span className="medallion__title">{s.title}</span>
          <span className="medallion__subtitle">{s.subtitle}</span>
        </Link>
      ))}
    </nav>
  )
}

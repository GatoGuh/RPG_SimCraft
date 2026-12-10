import { Link } from 'react-router-dom'

// Pantalla provisional para las rutas que aún no están implementadas (y, sin `code`, la de
// página no encontrada).
export default function Placeholder({ code, title }) {
  return (
    <main style={{ flex: 1, display: 'grid', placeContent: 'center', gap: 12, padding: 48, textAlign: 'center' }}>
      {code && <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>{code}</span>}
      <h1 className="inlay" style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 48 }}>{title}</h1>
      <p style={{ margin: 0, color: 'var(--text-muted)' }}>
        {code ? 'Esta pantalla todavía no está implementada.' : 'La dirección que buscas no existe en RPG SimCraft.'}
      </p>
      <Link to="/">Volver al inicio</Link>
    </main>
  )
}

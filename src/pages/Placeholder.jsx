import { Link } from 'react-router-dom'

// Pantalla provisional para las rutas que aún no están implementadas.
export default function Placeholder({ code, title }) {
  return (
    <main style={{ flex: 1, display: 'grid', placeContent: 'center', gap: 12, padding: 48, textAlign: 'center' }}>
      {code && <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>{code}</span>}
      <h1 style={{ margin: 0, fontFamily: 'var(--font-title)', color: 'var(--gold-title)' }}>{title}</h1>
      <p style={{ margin: 0, color: 'var(--text-muted)' }}>Esta pantalla todavía no está implementada.</p>
      <Link to="/">Volver al inicio</Link>
    </main>
  )
}

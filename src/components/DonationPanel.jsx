import { useEffect, useRef, useState } from 'react'
import './DonationPanel.css'

const AMOUNTS = [3, 5, 10]

// Desplegable «Mantén la forja encendida» (P01). La pasarela de pago aún no está conectada.
export default function DonationPanel({ open, onToggle, focusRequest }) {
  const [amount, setAmount] = useState(5)
  const [custom, setCustom] = useState('')
  const toggleRef = useRef(null)

  // Al pulsar «Donar» en el header, llevamos el foco y la vista al panel.
  useEffect(() => {
    if (focusRequest > 0) {
      toggleRef.current?.focus()
      toggleRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }, [focusRequest])

  const customValue = Number(custom)
  const total = custom !== '' && customValue > 0 ? customValue : amount

  return (
    <aside className="donation" aria-labelledby="donation-title">
      <button
        ref={toggleRef}
        type="button"
        className="donation__toggle"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls="donation-panel"
      >
        {/* Brasa en su hueco de hierro */}
        <span className="donation__ember" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="#ffb060" stroke="#ff6a1a" strokeWidth="1.5" strokeLinejoin="round">
            <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-1 1-3 0-9z" />
          </svg>
        </span>
        <span className="donation__heading">
          <span id="donation-title" className="donation__title">Mantén la forja encendida</span>
          <span className="donation__hint">Apoya el proyecto con una donación</span>
        </span>
        <span className="donation__chevron" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </span>
      </button>

      {/* Siempre en el DOM para poder animar el despliegue; cerrado es inerte (ni foco ni lector) */}
      <div className={`donation__drawer${open ? ' is-open' : ''}`} inert={!open}>
        <div className="donation__drawer-inner">
          <form id="donation-panel" className="donation__panel" onSubmit={(e) => e.preventDefault()}>
            <p className="donation__text">
              RPG SimCraft es gratuito. Las donaciones ayudan a pagar el servidor y a añadir nuevos juegos.
            </p>

            <div role="radiogroup" aria-label="Cantidad" className="donation__amounts">
              {AMOUNTS.map((value) => {
                const checked = custom === '' && amount === value
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    className={`donation__amount${checked ? ' is-checked' : ''}`}
                    onClick={() => {
                      setAmount(value)
                      setCustom('')
                    }}
                  >
                    <span className="donation__coin">
                      <span className="donation__coin-value">{value}</span>
                      <span className="donation__coin-unit">€</span>
                    </span>
                  </button>
                )
              })}
            </div>

            <label className="donation__custom">
              Otra cantidad
              <input
                type="number"
                min="1"
                inputMode="decimal"
                placeholder="€"
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
              />
            </label>

            <button type="submit" className="btn btn--bronze donation__submit">
              Donar {total} €
            </button>
            <span className="donation__note">Pago seguro con [plataforma de pago] · no requiere cuenta</span>
          </form>
        </div>
      </div>
    </aside>
  )
}

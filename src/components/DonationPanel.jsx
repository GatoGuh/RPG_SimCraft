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
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#e07a34" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-1 1-3 0-9z" />
        </svg>
        <span id="donation-title" className="donation__title">Mantén la forja encendida</span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#a8894f" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={open ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
        </svg>
      </button>

      {open && (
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
                  {value} €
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
      )}
    </aside>
  )
}

// Título de la home: solo letras, de hierro negro, recortadas contra el resplandor de la lava
// que tienen detrás (contraluz). Se usa en la home y, en pequeño (forge-title--small), en la cabecera.
import './ForgeSign.css'

export default function ForgeSign({ className = '' }) {
  return (
    <span className={`forge-title ${className}`}>
      <span className="forge-title__rpg">RPG</span>{' '}
      {/* el espacio no se ve (es un flex en columna), pero el lector de pantalla dice «RPG SimCraft» */}
      <span className="forge-title__name">SimCraft</span>
    </span>
  )
}

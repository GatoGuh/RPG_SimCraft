import { useState } from 'react'
import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import Placeholder from './pages/Placeholder.jsx'

// Rutas de las pantallas del mockup (P01–P09).
// De momento solo P01 · Inicio está implementada; el resto muestra un aviso.
export default function App() {
  // El header puede abrir el desplegable de donaciones que vive en la home.
  const [donationOpen, setDonationOpen] = useState(false)
  // Sube cada vez que se pulsa «Donar» en el header, para llevar el foco al panel.
  const [donateRequest, setDonateRequest] = useState(0)

  function handleDonate() {
    setDonationOpen(true)
    setDonateRequest((n) => n + 1)
  }

  return (
    <Routes>
      <Route element={<Layout onDonate={handleDonate} />}>
        <Route
          index
          element={
            <Home
              donationOpen={donationOpen}
              setDonationOpen={setDonationOpen}
              donateRequest={donateRequest}
            />
          }
        />
        <Route path="juegos" element={<Placeholder code="P03" title="Seleccionar juego" />} />
        <Route path="editor" element={<Placeholder code="P04" title="Editor de simuladores" />} />
        <Route path="peticion" element={<Placeholder code="P05" title="Petición de adición" />} />
        <Route path="login" element={<Placeholder code="P02" title="Iniciar sesión" />} />
        <Route path="registro" element={<Placeholder code="P02" title="Crear cuenta" />} />
        <Route path="*" element={<Placeholder title="Página no encontrada" />} />
      </Route>
    </Routes>
  )
}

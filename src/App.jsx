import { useState } from 'react'
import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import Placeholder from './pages/Placeholder.jsx'
import { AboutPage, ContactPage, PrivacyPage } from './pages/InfoPages.jsx'
import { NOT_FOUND_TITLE, PLACEHOLDER_PAGES } from './site.js'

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
        {PLACEHOLDER_PAGES.map(({ path, code, title }) => (
          <Route key={path} path={path} element={<Placeholder code={code} title={title} />} />
        ))}
        <Route path="about" element={<AboutPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="*" element={<Placeholder title={NOT_FOUND_TITLE} />} />
      </Route>
    </Routes>
  )
}

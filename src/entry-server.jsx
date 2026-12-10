// Entrada para prerenderizar la home al compilar (scripts/prerender.mjs): su HTML va ya dentro
// de index.html, así título, panel y foto del medallón se pintan antes de que cargue el JS.
import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import App from './App.jsx'
import { POSTER_PRELOADS } from './components/posterImages.js'

// Devuelve el HTML de la página y las fotos del medallón que hay que precargar.
export function render(url) {
  const html = renderToString(
    <StrictMode>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </StrictMode>,
  )
  return { html, preloads: POSTER_PRELOADS }
}

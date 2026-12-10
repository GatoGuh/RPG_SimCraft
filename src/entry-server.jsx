// Entrada para prerenderizar la home al compilar (scripts/prerender.mjs): su HTML va ya dentro
// de index.html, así título, panel y foto del medallón se pintan antes de que cargue el JS.
import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import App from './App.jsx'

export function render(url) {
  return renderToString(
    <StrictMode>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </StrictMode>,
  )
}

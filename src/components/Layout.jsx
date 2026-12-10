import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import ForgeSign from './ForgeSign.jsx'
import { INFO_PAGES } from '../site.js'
import './Layout.css'

// De momento las secciones no están hechas: los enlaces no llevan a ninguna parte.
const stay = (e) => e.preventDefault()

export default function Layout({ onDonate }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  // El desplegable de donaciones está en la home: si no estamos en ella, vamos allí.
  function handleDonate() {
    onDonate()
    if (pathname !== '/') navigate('/')
  }

  return (
    <div className="layout">
      <header className="site-header">
        <Link to="/" className="site-header__logo" aria-label="RPG SimCraft, inicio">
          <ForgeSign className="forge-title--small" />
        </Link>

        <nav aria-label="Principal" className="site-header__nav">
          <NavLink to="/juegos" onClick={stay}>Seleccionar juego</NavLink>
          <NavLink to="/editor" onClick={stay}>Editor de simuladores</NavLink>
          <NavLink to="/peticion" onClick={stay}>Petición de adición</NavLink>
          <button type="button" className="site-header__donate" onClick={handleDonate}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-1 1-3 0-9z" />
            </svg>
            Donar
          </button>
        </nav>

        <div className="site-header__auth">
          <Link to="/registro" className="btn btn--iron" onClick={stay}>
            Registrarse
          </Link>
          <Link to="/login" className="btn btn--bronze" onClick={stay}>
            Iniciar sesión
          </Link>
        </div>
      </header>

      <Outlet />

      <footer className="site-footer">
        <span>RPG SimCraft · proyecto académico</span>
        <nav aria-label="Información" className="site-footer__links">
          {INFO_PAGES.map(({ path, link }) => (
            <NavLink key={path} to={`/${path}`}>
              {link}
            </NavLink>
          ))}
        </nav>
        <span>Herramienta no oficial. Los juegos pertenecen a sus respectivos autores.</span>
      </footer>
    </div>
  )
}

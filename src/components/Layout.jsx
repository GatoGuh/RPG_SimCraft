import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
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
        <Link to="/" className="site-header__logo">
          RPG SimCraft
        </Link>

        <nav aria-label="Principal" className="site-header__nav">
          <NavLink to="/juegos" onClick={stay}>Seleccionar juego</NavLink>
          <NavLink to="/editor" onClick={stay}>Editor de simuladores</NavLink>
          <NavLink to="/peticion" onClick={stay}>Petición de adición</NavLink>
          <button type="button" className="site-header__donate" onClick={handleDonate}>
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
        <span>Herramienta no oficial. Los juegos pertenecen a sus respectivos autores.</span>
      </footer>
    </div>
  )
}

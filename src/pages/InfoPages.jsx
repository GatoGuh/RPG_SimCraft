// Páginas de información: Acerca de, Contacto y Privacidad. Se prerenderizan al compilar
// (scripts/prerender.mjs), así su texto está en el HTML sin esperar al JS.
import { Link } from 'react-router-dom'
import { CONTACT, INFO_PAGES } from '../site.js'
import './InfoPages.css'

const titleOf = (path) => INFO_PAGES.find((p) => p.path === path).title
const Mail = () => <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>

function InfoPage({ path, children }) {
  return (
    <main className="info-page">
      <article className="info-page__body">
        <h1 className="inlay info-page__title">{titleOf(path)}</h1>
        {children}
        <p className="info-page__back">
          <Link to="/">Volver al inicio</Link>
        </p>
      </article>
    </main>
  )
}

export function AboutPage() {
  return (
    <InfoPage path="about">
      <p>
        RPG SimCraft es un simulador de crafteo para videojuegos RPG. Sirve para simular la fabricación
        de objetos sin gastar los recursos del juego y para compartir cada receta paso a paso con otros
        jugadores.
      </p>
      <h2>Un proyecto académico</h2>
      <p>
        RPG SimCraft es un proyecto académico de desarrollo de aplicaciones web. Es gratuito, no tiene
        publicidad y no es una herramienta oficial de ningún juego: los juegos y sus marcas pertenecen
        a sus respectivos autores.
      </p>
      <h2>Estado del proyecto</h2>
      <p>Por ahora solo está disponible la página de inicio. Estas secciones están en desarrollo:</p>
      <ul>
        <li>Seleccionar juego: elegir un juego para simular su sistema de fabricación y buscar recetas.</li>
        <li>Editor de simuladores: implementar el sistema de crafteo de un juego nuevo.</li>
        <li>Petición de adición: pedir que se añada un juego que todavía no está.</li>
      </ul>
      <p>
        Las donaciones ayudarán a pagar el servidor y a añadir nuevos juegos. Si quieres proponer algo
        o avisar de un error, escribe a <Mail /> (más detalles en <Link to="/contact">Contacto</Link>).
      </p>
    </InfoPage>
  )
}

export function ContactPage() {
  return (
    <InfoPage path="contact">
      <p>
        Para cualquier duda sobre RPG SimCraft, para avisar de un error o para proponer un juego que
        quieras ver en el simulador de crafteo, escribe a <Mail />.
      </p>
      <h2>Qué incluir en el mensaje</h2>
      <ul>
        <li>Si es un error: qué página usabas, qué esperabas que pasara y qué pasó, y tu navegador.</li>
        <li>Si es una propuesta de juego: el nombre del juego y, si puedes, cómo funciona su sistema de fabricación.</li>
      </ul>
      <p>
        RPG SimCraft es un proyecto académico, así que la respuesta puede tardar unos días. Tu dirección de correo solo se usa para contestarte (ver{' '}
        <Link to="/privacy">Política de privacidad</Link>).
      </p>
      <h2>Ubicación</h2>
      <p>
        {CONTACT.postalCode} {CONTACT.locality} ({CONTACT.region}), {CONTACT.countryName}.
      </p>
    </InfoPage>
  )
}

export function PrivacyPage() {
  return (
    <InfoPage path="privacy">
      <p>Última actualización: 10 de diciembre de 2026.</p>
      <h2>Responsable</h2>
      <p>
        RPG SimCraft, proyecto académico con sede en {CONTACT.locality} ({CONTACT.region}),{' '}
        {CONTACT.countryName}. Contacto: <Mail />.
      </p>
      <h2>Qué datos se recogen</h2>
      <p>
        Ninguno a través de la propia web. RPG SimCraft no usa cookies, ni almacenamiento en el
        navegador, ni analítica, ni publicidad, ni servicios de terceros: las fuentes y las imágenes se
        sirven desde el mismo servidor. Las cuentas de usuario y las donaciones aún no funcionan, así
        que esos formularios no envían ningún dato. Cuando se activen, esta política se actualizará
        antes.
      </p>
      <h2>Alojamiento</h2>
      <p>
        La web está alojada en Vercel. Como cualquier servidor, registra datos técnicos de cada
        petición (dirección IP, navegador, fecha y página pedida) para servir la web y por seguridad,
        según su{' '}
        <a href="https://vercel.com/legal/privacy-policy" rel="noopener">
          política de privacidad
        </a>
        .
      </p>
      <h2>Correo electrónico</h2>
      <p>
        Si escribes a <Mail />, tu dirección y tu mensaje solo se usan para responderte y no se ceden a
        nadie.
      </p>
      <h2>Tus derechos</h2>
      <p>
        Según el Reglamento General de Protección de Datos (RGPD) puedes pedir acceso, rectificación o
        supresión de tus datos escribiendo a <Mail />. También puedes reclamar ante la Agencia Española
        de Protección de Datos (aepd.es).
      </p>
    </InfoPage>
  )
}

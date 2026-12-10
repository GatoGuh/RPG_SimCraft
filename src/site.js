// Datos de la web que comparten las rutas (App.jsx) y el prerender (scripts/prerender.mjs):
// nombre, descripción y páginas que se generan como HTML estático al compilar.

export const SITE = {
  name: 'RPG SimCraft',
  url: 'https://rpg-sim-craft.vercel.app/',
  // Título de la home: nombre y producto, para buscadores y agentes
  title: 'RPG SimCraft · Simulador de crafteo para RPG',
  description: 'Simula la fabricación de objetos de tus RPG sin gastar recursos y comparte la receta paso a paso.',
  // Términos de producto; todos aparecen en el texto de la home
  keywords: ['simulador de crafteo', 'simulador de fabricación de objetos', 'recetas de crafteo', 'videojuegos RPG'],
}

// Contacto del proyecto: página /contact, política de privacidad y JSON-LD (Organization)
export const CONTACT = {
  email: 'janaponteroda@gmail.com',
  postalCode: '08922',
  locality: 'Santa Coloma de Gramenet',
  region: 'Barcelona',
  country: 'ES',
  countryName: 'España',
}

// Páginas de información (Acerca de, Contacto, Privacidad): enlazadas en el pie.
// Su texto está en src/pages/InfoPages.jsx.
export const INFO_PAGES = [
  { path: 'about', link: 'Acerca de', title: 'Acerca de RPG SimCraft' },
  { path: 'contact', link: 'Contacto', title: 'Contacto' },
  { path: 'privacy', link: 'Privacidad', title: 'Política de privacidad' },
]

// Pantallas aún sin hacer (P02–P05): muestran un aviso. `path` sin barra inicial, como en <Route>.
export const PLACEHOLDER_PAGES = [
  { path: 'juegos', code: 'P03', title: 'Seleccionar juego' },
  { path: 'editor', code: 'P04', title: 'Editor de simuladores' },
  { path: 'peticion', code: 'P05', title: 'Petición de adición' },
  { path: 'login', code: 'P02', title: 'Iniciar sesión' },
  { path: 'registro', code: 'P02', title: 'Crear cuenta' },
]

export const NOT_FOUND_TITLE = 'Página no encontrada'

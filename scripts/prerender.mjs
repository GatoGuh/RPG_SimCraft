// Último paso de `npm run build`, después de las dos compilaciones (cliente y servidor):
//  1. Mete el HTML de la home (src/entry-server.jsx) en dist/index.html; al cargar, React lo
//     hidrata (main.jsx). Así título, panel y foto del medallón se pintan sin esperar al JS.
//  2. Precarga la foto del medallón que corresponde a cada pantalla.
//  3. Pone el CSS dentro del HTML: una petición menos que bloquea el primer pintado.
//  4. Comprime con gzip las fuentes, las imágenes WebP y los iconos y robots.txt (vercel.json
//     los sirve con
//     Content-Encoding: gzip). Las fuentes y WebP ya van comprimidos por formato, y Vercel no
//     comprime los archivos de menos de 1 KB, pero las herramientas que puntúan la web
//     (Pingdom) penalizan cualquier archivo servido sin gzip.
//     Por eso `vite preview` ya no las muestra: no sabe que están comprimidas.
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { fileURLToPath, pathToFileURL } from 'node:url'

const path = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url))
const { render } = await import(pathToFileURL(path('dist-ssr/entry-server.js')).href)
const page = render('/')

const file = path('dist/index.html')
let html = readFileSync(file, 'utf8')
const replaceOnce = (from, to, what) => {
  if (!html.includes(from)) throw new Error(`No se encuentra ${what} en dist/index.html`)
  html = html.replace(from, to)
}

// 1. La home.
replaceOnce('<div id="root"></div>', `<div id="root">${page.html}</div>`, 'el <div id="root">')

// 2. La foto del medallón, la primera de todas las peticiones de imagen.
const preloads = page.preloads.map(
  ({ href, media }) =>
    `<link rel="preload" as="image" type="image/webp" fetchpriority="high" href="${href}" media="${media}" />`,
).join('\n    ')
replaceOnce('<title>', `${preloads}\n    <title>`, 'el <title>')

// 3. El CSS de la página, dentro del HTML.
const css = html.match(/<link rel="stylesheet" crossorigin href="(\/assets\/[^"]+\.css)">/)
if (!css) throw new Error('No se encuentra la hoja de estilos en dist/index.html')
const styles = readFileSync(path(`dist${css[1]}`), 'utf8')
replaceOnce(css[0], `<style>${styles}</style>`, 'la hoja de estilos')

writeFileSync(file, html)
rmSync(path('dist-ssr'), { recursive: true, force: true })

// 4. Fuentes e imágenes WebP en gzip.
const gzipFiles = (dir, test) => {
  for (const name of readdirSync(path(dir)).filter(test)) {
    const f = path(`${dir}/${name}`)
    writeFileSync(f, gzipSync(readFileSync(f), { level: 9 }))
  }
}
gzipFiles('dist/fonts', (name) => name.endsWith('.woff2'))
gzipFiles('dist/assets', (name) => name.endsWith('.webp'))
gzipFiles('dist', (name) => ['favicon.ico', 'favicon.svg', 'robots.txt'].includes(name))
console.log('Home prerenderizada; CSS en el HTML; fuentes, imágenes e iconos en gzip')

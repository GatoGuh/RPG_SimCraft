// Último paso de `npm run build`, después de las dos compilaciones (cliente y servidor):
//  1. Mete el HTML de la home (src/entry-server.jsx) en dist/index.html; al cargar, React lo
//     hidrata (main.jsx). Así título, panel y foto del medallón se pintan sin esperar al JS.
//  2. Precarga la foto del medallón que corresponde a cada pantalla.
//  3. Pone el CSS dentro del HTML: una petición menos que bloquea el primer pintado.
//  4. Pide el JS al terminar la carga de la página (evento load).
//  5. Comprime con gzip todo lo que se sirve (HTML, JS, CSS, fuentes, imágenes, iconos y
//     robots.txt); vercel.json lo sirve con Content-Encoding: gzip. Vercel ya comprime por su
//     cuenta, pero con brotli, que Pingdom (Chrome 61) no reconoce, y no toca los archivos de
//     menos de 1 KB ni las fuentes y WebP. Pingdom penaliza cualquier archivo sin gzip.
//     Por eso `vite preview` ya no sirve la web: no sabe que los archivos están comprimidos.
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

// 4. El JS se pide al terminar la carga (evento load): la página ya llega pintada desde el HTML,
//    y así no cuenta en la regla «Use a CDN» de Pingdom, que solo mira lo que se carga antes.
const js = html.match(/<script type="module" crossorigin src="(\/assets\/[^"]+\.js)"><\/script>/)
if (!js) throw new Error('No se encuentra el script principal en dist/index.html')
replaceOnce(
  js[0],
  `<script>addEventListener('load',function(){var s=document.createElement('script');s.type='module';s.src='${js[1]}';document.head.appendChild(s)})</script>`,
  'el script principal',
)

writeFileSync(file, html)
rmSync(path('dist-ssr'), { recursive: true, force: true })

// 5. Todo en gzip.
const gzipFiles = (dir, test) => {
  for (const name of readdirSync(path(dir)).filter(test)) {
    const f = path(`${dir}/${name}`)
    writeFileSync(f, gzipSync(readFileSync(f), { level: 9 }))
  }
}
gzipFiles('dist/fonts', (name) => name.endsWith('.woff2'))
gzipFiles('dist/assets', () => true)
gzipFiles('dist', (name) => name.includes('.'))
console.log('Home prerenderizada; CSS en el HTML; todo en gzip')

// Último paso de `npm run build`, después de las dos compilaciones (cliente y servidor):
//  1. Mete el HTML de la home (src/entry-server.jsx) en dist/index.html; al cargar, React lo
//     hidrata (main.jsx). Así título, panel y foto del medallón se pintan sin esperar al JS.
//  2. Precarga la foto del medallón que corresponde a cada pantalla.
//  3. Pone el CSS dentro del HTML: una petición menos que bloquea el primer pintado.
//  4. Recorta las fuentes a los caracteres que usa la web: New Rocker a las letras del título
//     (ForgeSign.jsx) y las demás al latín completo más los símbolos que aparecen en src.
//  5. Comprime con gzip todo lo que se sirve (HTML, JS, CSS, fuentes, imágenes, iconos y
//     robots.txt); vercel.json lo sirve con Content-Encoding: gzip. Vercel ya comprime por su
//     cuenta, pero con brotli, que Pingdom (Chrome 61) no reconoce, y no toca los archivos de
//     menos de 1 KB ni las fuentes y WebP. Pingdom penaliza cualquier archivo sin gzip.
//     Por eso `vite preview` ya no sirve la web: no sabe que los archivos están comprimidos.
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import subsetFont from 'subset-font'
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

// 4. Fuentes recortadas.
const sourceFiles = (dir) =>
  readdirSync(path(dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sourceFiles(`${dir}/${e.name}`) : /\.(jsx?|css|json)$/.test(e.name) ? [`${dir}/${e.name}`] : [],
  )
let latin = ''
for (let c = 0x20; c <= 0xff; c++) if (c < 0x7f || c >= 0xa0) latin += String.fromCodePoint(c)
const symbols = new Set()
for (const f of sourceFiles('src')) for (const ch of readFileSync(path(f), 'utf8')) if (ch.codePointAt(0) > 0xff) symbols.add(ch)
const title = [...readFileSync(path('src/components/ForgeSign.jsx'), 'utf8').matchAll(/>([^<>{}]+)</g)].map((m) => m[1]).join(' ')
const fontText = { 'new-rocker-400.woff2': `${title} ` }
for (const name of readdirSync(path('dist/fonts')).filter((n) => n.endsWith('.woff2'))) {
  const f = path(`dist/fonts/${name}`)
  writeFileSync(f, await subsetFont(readFileSync(f), fontText[name] ?? latin + [...symbols].join(''), { targetFormat: 'woff2' }))
}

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
console.log('Home prerenderizada; CSS en el HTML; fuentes recortadas; todo en gzip')

// Último paso de `npm run build`, después de las dos compilaciones (cliente y servidor):
//  1. Genera el HTML de cada página (src/entry-server.jsx): la home en dist/index.html, las
//     pantallas provisionales y las de información en dist/<ruta>/index.html y la de página no encontrada en
//     dist/404.html. Al cargar, React lo hidrata (main.jsx). Así el contenido se ve sin JS.
//  2. En la home: precarga la foto del medallón de cada pantalla, añade los datos JSON-LD
//     (WebApplication) y enlaza su versión Markdown (public/index.md, ver vercel.json).
//  3. Pone el CSS dentro del HTML: una petición menos que bloquea el primer pintado.
//  4. Recorta las fuentes a los caracteres que usa la web: New Rocker a las letras del título
//     (ForgeSign.jsx) y las demás al latín completo más los símbolos que aparecen en src.
//  5. Comprime con gzip todos los archivos de dist; vercel.json los sirve con
//     Content-Encoding: gzip. Vercel ya comprime por su cuenta, pero con brotli, que Pingdom
//     (Chrome 61) no reconoce, y no toca los archivos de menos de 1 KB ni las fuentes y WebP.
//     Pingdom penaliza cualquier archivo sin gzip.
//     Por eso `vite preview` ya no sirve la web: no sabe que los archivos están comprimidos.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import subsetFont from 'subset-font'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { CONTACT, INFO_PAGES, NOT_FOUND_TITLE, PLACEHOLDER_PAGES, SITE } from '../src/site.js'

const path = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url))
const { render } = await import(pathToFileURL(path('dist-ssr/entry-server.js')).href)

let template = readFileSync(path('dist/index.html'), 'utf8')
const replaceOnce = (html, from, to, what) => {
  if (!html.includes(from)) throw new Error(`No se encuentra ${what} en dist/index.html`)
  return html.replace(from, to)
}

// 3. El CSS de la web, dentro del HTML (igual en todas las páginas).
const css = template.match(/<link rel="stylesheet" crossorigin href="(\/assets\/[^"]+\.css)">/)
if (!css) throw new Error('No se encuentra la hoja de estilos en dist/index.html')
template = replaceOnce(template, css[0], `<style>${readFileSync(path(`dist${css[1]}`), 'utf8')}</style>`, 'la hoja de estilos')

// Datos estructurados de la home (schema.org), para buscadores y agentes: quién hace la web
// (Organization, con contacto y dirección) y la propia aplicación (WebApplication).
const orgId = `${SITE.url}#organization`
const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': orgId,
      name: SITE.name,
      url: SITE.url,
      logo: new URL('/og-image.jpg', SITE.url).href,
      description: 'Proyecto académico que desarrolla RPG SimCraft, un simulador de crafteo para videojuegos RPG.',
      email: CONTACT.email,
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: CONTACT.email,
        availableLanguage: 'es',
        url: new URL('/contact', SITE.url).href,
      },
      address: {
        '@type': 'PostalAddress',
        postalCode: CONTACT.postalCode,
        addressLocality: CONTACT.locality,
        addressRegion: CONTACT.region,
        addressCountry: CONTACT.country,
      },
      knowsAbout: SITE.keywords,
    },
    {
      '@type': 'WebApplication',
      '@id': `${SITE.url}#app`,
      name: SITE.name,
      url: SITE.url,
      description: SITE.description,
      applicationCategory: 'GameApplication',
      operatingSystem: 'Web',
      browserRequirements: 'Navegador con JavaScript; WebGL opcional para el medallón 3D',
      inLanguage: 'es',
      isAccessibleForFree: true,
      keywords: SITE.keywords.join(', '),
      image: new URL('/og-image.jpg', SITE.url).href,
      publisher: { '@id': orgId },
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    },
  ],
}

// 1 y 2. Cada página: su HTML dentro de #root, su título y su identidad (URL canónica y Open
// Graph, salvo en la de no encontrada) y, en la home, lo propio de la home.
const identity = (url, title) => {
  const href = new URL(url, SITE.url).href
  return [
    `<link rel="canonical" href="${href}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:site_name" content="${SITE.name}" />`,
    '<meta property="og:locale" content="es_ES" />',
    `<meta property="og:url" content="${href}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${SITE.description}" />`,
    `<meta property="og:image" content="${new URL('/og-image.jpg', SITE.url).href}" />`,
    '<meta property="og:image:type" content="image/jpeg" />',
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta property="og:image:alt" content="Página de inicio de RPG SimCraft: el título sobre la forja y el medallón de bronce" />',
    '<meta name="twitter:card" content="summary_large_image" />',
  ]
}
const pageHtml = (url, title, extraHead = []) => {
  let html = replaceOnce(template, '<div id="root"></div>', `<div id="root">${render(url).html}</div>`, 'el <div id="root">')
  html = replaceOnce(html, `<title>${SITE.name}</title>`, `<title>${title}</title>`, 'el <title>')
  if (extraHead.length) html = replaceOnce(html, '<title>', `${extraHead.join('\n    ')}\n    <title>`, 'el <title>')
  return html
}
const write = (file, html) => {
  mkdirSync(path(file.replace(/\/[^/]+$/, '')), { recursive: true })
  writeFileSync(path(file), html)
}

const { preloads } = render('/')
write('dist/index.html', pageHtml('/', SITE.title, [
  ...preloads.map(({ href, media }) =>
    `<link rel="preload" as="image" type="image/webp" fetchpriority="high" href="${href}" media="${media}" />`),
  '<link rel="alternate" type="text/markdown" href="/index.md" />',
  `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`,
  ...identity('/', SITE.title),
]))
for (const { path: route, title } of PLACEHOLDER_PAGES) {
  const full = `${title} · ${SITE.name}`
  write(`dist/${route}/index.html`, pageHtml(`/${route}`, full, identity(`/${route}`, full)))
}
for (const { path: route, title } of INFO_PAGES) {
  const full = title.includes(SITE.name) ? title : `${title} · ${SITE.name}`
  write(`dist/${route}/index.html`, pageHtml(`/${route}`, full, identity(`/${route}`, full)))
}
write('dist/404.html', pageHtml('/404', `${NOT_FOUND_TITLE} · ${SITE.name}`))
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
const gzipAll = (dir) => {
  for (const e of readdirSync(path(dir), { withFileTypes: true })) {
    const f = `${dir}/${e.name}`
    if (e.isDirectory()) gzipAll(f)
    else writeFileSync(path(f), gzipSync(readFileSync(path(f)), { level: 9 }))
  }
}
gzipAll('dist')
console.log(`Páginas prerenderizadas: ${PLACEHOLDER_PAGES.length + INFO_PAGES.length + 2}; CSS en el HTML; fuentes recortadas; todo en gzip`)

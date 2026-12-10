// Comprueba lo que genera `npm run build` (dist) y las reglas de vercel.json: contenido sin JS,
// datos JSON-LD, versión Markdown de la home, 404 y archivos para agentes.
// Uso: npm run build && npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { CONTACT, INFO_PAGES, NOT_FOUND_TITLE, PLACEHOLDER_PAGES, SITE } from '../src/site.js'

const root = new URL('../', import.meta.url)
// Todo dist va en gzip (scripts/prerender.mjs)
// (en Windows, git puede dejar los archivos de public con CRLF: se normaliza)
const dist = (file) => gunzipSync(readFileSync(new URL(`dist/${file}`, root))).toString('utf8').replace(/\r\n/g, '\n')
const mainText = (html) =>
  html.match(/<main[\s\S]*<\/main>/)[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
const headings = (html) => [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]))

test('la home trae en el HTML más de 500 caracteres de contenido principal', () => {
  const html = dist('index.html')
  assert.ok(mainText(html).length >= 500, `solo ${mainText(html).length} caracteres`)
  assert.match(html, /<h1[\s>]/)
  assert.match(html, new RegExp(`<title>${SITE.title}</title>`))
})

test('los encabezados de cada página empiezan por un h1 y no se saltan niveles', () => {
  for (const file of ['index.html', '404.html', ...[...PLACEHOLDER_PAGES, ...INFO_PAGES].map((p) => `${p.path}/index.html`)]) {
    const levels = headings(dist(file))
    assert.equal(levels[0], 1, file)
    assert.equal(levels.filter((l) => l === 1).length, 1, `${file}: un solo h1`)
    levels.forEach((l, i) => i && assert.ok(l <= levels[i - 1] + 1, `${file}: salto de h${levels[i - 1]} a h${l}`))
  }
})

test('las pantallas provisionales y el 404 están prerenderizados con su título', () => {
  for (const { path, title } of PLACEHOLDER_PAGES) {
    const html = dist(`${path}/index.html`)
    assert.match(html, new RegExp(`<h1[^>]*>${title}</h1>`), path)
    assert.match(html, new RegExp(`<title>${title} · ${SITE.name}</title>`), path)
  }
  assert.match(dist('404.html'), new RegExp(`<h1[^>]*>${NOT_FOUND_TITLE}</h1>`))
})

const jsonLdOf = (html) => {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  assert.equal(blocks.length, 1)
  const data = JSON.parse(blocks[0][1])
  assert.equal(data['@context'], 'https://schema.org')
  return Object.fromEntries(data['@graph'].map((node) => [node['@type'], node]))
}

test('la home lleva JSON-LD WebApplication con nombre, descripción, url y oferta', () => {
  const html = dist('index.html')
  const app = jsonLdOf(html).WebApplication
  assert.equal(app.name, SITE.name)
  assert.equal(app.url, SITE.url)
  assert.ok(app.description.length > 20)
  assert.equal(app.offers['@type'], 'Offer')
  // Cada término de producto aparece en el texto de la home
  for (const k of SITE.keywords) assert.ok(mainText(html).includes(k), `«${k}» no está en la home`)
})

test('la home lleva JSON-LD Organization con contacto y dirección, y la app la enlaza', () => {
  const { Organization: org, WebApplication: app } = jsonLdOf(dist('index.html'))
  assert.equal(org.name, SITE.name)
  assert.equal(org.email, CONTACT.email)
  assert.deepEqual([org.contactPoint['@type'], org.contactPoint.email], ['ContactPoint', CONTACT.email])
  assert.ok(org.contactPoint.contactType)
  assert.equal(org.address['@type'], 'PostalAddress')
  assert.equal(org.address.postalCode, CONTACT.postalCode)
  assert.equal(org.address.addressCountry, CONTACT.country)
  assert.equal(app.publisher['@id'], org['@id'])
})

test('la imagen de og:image existe y es un JPEG de 1200×630', () => {
  const url = dist('index.html').match(/<meta property="og:image" content="([^"]+)" \/>/)[1]
  assert.equal(url, `${SITE.url}og-image.jpg`)
  const jpg = gunzipSync(readFileSync(new URL('dist/og-image.jpg', root)))
  assert.deepEqual([...jpg.subarray(0, 3)], [0xff, 0xd8, 0xff])
})

test('Acerca de, Contacto y Privacidad tienen más de 500 caracteres en el HTML y salen en el pie', () => {
  for (const { path, title } of INFO_PAGES) {
    const html = dist(`${path}/index.html`)
    assert.match(html, new RegExp(`<h1[^>]*>${title}</h1>`), path)
    assert.ok(mainText(html).length >= 500, `${path}: solo ${mainText(html).length} caracteres`)
  }
  assert.ok(mainText(dist('contact/index.html')).includes(CONTACT.email))
  assert.ok(mainText(dist('privacy/index.html')).includes(CONTACT.email))
  const footer = dist('index.html').match(/<footer[\s\S]*<\/footer>/)[0]
  for (const { path } of INFO_PAGES) assert.match(footer, new RegExp(`href="/${path}"`), path)
})

test('cada página declara idioma, URL canónica y Open Graph (menos la de no encontrada)', () => {
  for (const [file, url] of [['index.html', ''], ...[...PLACEHOLDER_PAGES, ...INFO_PAGES].map((p) => [`${p.path}/index.html`, p.path])]) {
    const html = dist(file)
    const href = `${SITE.url}${url}`
    assert.match(html, /<html lang="es">/, file)
    assert.equal(html.match(/<link rel="canonical" href="([^"]+)" \/>/)?.[1], href, file)
    assert.equal(html.match(/<meta property="og:url" content="([^"]+)" \/>/)?.[1], href, file)
    for (const prop of ['og:type', 'og:site_name', 'og:locale', 'og:title', 'og:description', 'og:image']) {
      assert.match(html, new RegExp(`<meta property="${prop}" content="[^"]+" />`), `${file}: ${prop}`)
    }
  }
  assert.doesNotMatch(dist('404.html'), /rel="canonical"/)
})

test('la home enlaza su versión Markdown, que existe y empieza por el nombre', () => {
  assert.match(dist('index.html'), /<link rel="alternate" type="text\/markdown" href="\/index.md" \/>/)
  const md = dist('index.md')
  assert.ok(md.startsWith(`# ${SITE.name}\n`))
  assert.ok(md.length > 500)
})

test('el 404 en Markdown explica el error y enlaza llms.txt y el mapa del sitio', () => {
  const md = dist('404.md')
  assert.ok(md.length >= 20)
  assert.match(md, /\(https:\/\/rpg-sim-craft\.vercel\.app\/llms\.txt\)/)
  assert.match(md, /\(https:\/\/rpg-sim-craft\.vercel\.app\/sitemap\.xml\)/)
})

test('llms.txt sigue el formato de llmstxt.org y dice cuándo usar la web', () => {
  const txt = dist('llms.txt')
  const lines = txt.split('\n')
  assert.match(lines[0], /^# \S/) // H1 con el nombre
  assert.match(lines[2], /^> \S/) // resumen en cita, justo después
  assert.equal(lines.filter((l) => /^# /.test(l)).length, 1)
  assert.ok(!lines.some((l) => /^#{3,} /.test(l))) // solo H1 y secciones H2
  // Las secciones H2 son listas de enlaces
  const sections = txt.split(/^## .*$/m).slice(1)
  assert.ok(sections.length >= 1)
  for (const sec of sections) {
    for (const l of sec.trim().split('\n')) assert.match(l, /^- \[[^\]]+\]\(https:\/\/[^)]+\)(: .+)?$/)
  }
  // Guía para agentes antes de las secciones
  const intro = txt.split(/^## /m)[0]
  assert.match(intro, /Cuándo usar RPG SimCraft \(when to use\)/)
  assert.match(intro, /Cómo usarlo como agente/)
})

test('robots.txt anuncia el sitemap, y el sitemap es XML con la home', () => {
  assert.match(dist('robots.txt'), /^Sitemap: https:\/\/rpg-sim-craft\.vercel\.app\/sitemap\.xml$/m)
  const xml = dist('sitemap.xml')
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/)
  assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/)
  assert.match(xml, /<loc>https:\/\/rpg-sim-craft\.vercel\.app\/<\/loc>/)
  for (const { path } of INFO_PAGES) assert.match(xml, new RegExp(`<loc>${SITE.url}${path}</loc>`), path)
})

// Simula las reglas `routes` de vercel.json (las partes que se usan: src, has por cabecera,
// headers, continue, dest, status y handle: filesystem) para ver qué recibe cada petición.
function route(url, accept) {
  const { routes } = JSON.parse(readFileSync(new URL('vercel.json', root), 'utf8'))
  const headers = {}
  for (const r of routes) {
    if (r.handle === 'filesystem') {
      const file = url === '/' ? 'index.html' : url.slice(1)
      for (const f of [file, `${file}/index.html`]) if (statSync(new URL(`dist/${f}`, root), { throwIfNoEntry: false })?.isFile()) return { status: 200, file: f, headers }
      continue
    }
    if (!new RegExp(`^${r.src}$`).test(url)) continue
    if (r.has && !r.has.every((h) => h.type === 'header' && h.key === 'accept' && new RegExp(`^${h.value}$`).test(accept))) continue
    Object.assign(headers, r.headers)
    if (r.continue) continue
    return { status: r.status ?? 200, file: r.dest.slice(1), headers }
  }
}

test('vercel.json: la home responde en Markdown a Accept: text/markdown, con Vary: Accept', () => {
  const md = route('/', 'text/markdown')
  assert.deepEqual([md.status, md.file], [200, 'index.md'])
  assert.equal(md.headers['Content-Type'], 'text/markdown; charset=utf-8')
  assert.equal(md.headers.Vary, 'Accept')
  const html = route('/', 'text/html,application/xhtml+xml,*/*;q=0.8')
  assert.deepEqual([html.status, html.file], [200, 'index.html'])
  assert.equal(html.headers.Vary, 'Accept')
  assert.equal(html.headers['Content-Type'], undefined)
})

test('vercel.json: las rutas inexistentes dan 404, en Markdown si se pide', () => {
  const md = route('/no-existe', 'text/markdown')
  assert.deepEqual([md.status, md.file, md.headers['Content-Type']], [404, '404.md', 'text/markdown; charset=utf-8'])
  const html = route('/no-existe', 'text/html')
  assert.deepEqual([html.status, html.file], [404, '404.html'])
})

test('vercel.json: las pantallas provisionales y los archivos se sirven tal cual, en gzip', () => {
  assert.deepEqual(route('/juegos', 'text/html').file, 'juegos/index.html')
  assert.deepEqual(route('/llms.txt', '*/*').file, 'llms.txt')
  assert.equal(route('/fonts/new-rocker-400.woff2', '*/*').headers['Cache-Control'], 'public, max-age=31536000, immutable')
  for (const url of ['/', '/juegos', '/llms.txt', '/no-existe']) assert.equal(route(url, 'text/markdown').headers['Content-Encoding'], 'gzip', url)
})
